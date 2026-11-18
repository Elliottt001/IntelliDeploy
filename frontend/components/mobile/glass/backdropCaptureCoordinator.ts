export type CaptureInvalidationReason =
  | 'content'
  | 'layout'
  | 'motion'
  | 'scroll'
  | 'gesture'
  | 'viewport'
  | 'app-state';

export type CaptureRegistration<TImage> = {
  id: string;
  dependencies: readonly string[];
  capture: () => Promise<TImage | null>;
  publish: (image: TImage | null, revision: number) => void;
};

export type CaptureMetricEvent = {
  type:
    | 'raf-requested'
    | 'capture-started'
    | 'capture-published'
    | 'capture-discarded'
    | 'capture-failed'
    | 'capture-released'
    | 'lease-acquired'
    | 'lease-released';
  id?: string;
  generation: number;
  revision?: number;
  reason?: CaptureInvalidationReason;
  durationMs?: number;
  liveResources?: number;
};

export type BackdropCaptureCoordinator<TImage extends { dispose(): void }> = {
  register(node: CaptureRegistration<TImage>): () => void;
  invalidate(id: string, reason: CaptureInvalidationReason): void;
  acquireContinuous(id: string, reason: 'motion' | 'scroll' | 'gesture'): () => void;
  updateGeneration(reason: 'viewport' | 'app-state'): void;
  setActive(active: boolean): void;
  subscribe(listener: (event: CaptureMetricEvent) => void): () => void;
  whenIdle(): Promise<void>;
  dispose(): void;
};

type CoordinatorOptions = {
  requestFrame(callback: (time: number) => void): number;
  cancelFrame(handle: number): void;
  now(): number;
  onError?(error: unknown): void;
};

type InternalNode<TImage> = {
  registration: CaptureRegistration<TImage>;
  dirty: boolean;
  busy: boolean;
  revision: number;
  reason?: CaptureInvalidationReason;
  current: TImage | null;
  blockedRevision: number;
};

type ContinuousLease = {
  id: string;
  reason: 'motion' | 'scroll' | 'gesture';
  released: boolean;
};

const continuousFrameMs = 1000 / 30;

export function createBackdropCaptureCoordinator<TImage extends { dispose(): void }>(
  options: CoordinatorOptions,
): BackdropCaptureCoordinator<TImage> {
  const nodes = new Map<string, InternalNode<TImage>>();
  const listeners = new Set<(event: CaptureMetricEvent) => void>();
  const idleWaiters = new Set<() => void>();
  const leases = new Map<symbol, ContinuousLease>();
  let topologicalOrder: string[] = [];
  let generation = 0;
  let revision = 0;
  let frameHandle: number | null = null;
  let processing = false;
  let disposed = false;
  let active = true;
  let lastContinuousFrame = options.now();

  const liveResources = () => {
    let count = 0;
    for (const node of nodes.values()) if (node.current) count += 1;
    return count;
  };

  const emit = (event: Omit<CaptureMetricEvent, 'generation'>) => {
    const complete = { ...event, generation } as CaptureMetricEvent;
    for (const listener of listeners) listener(complete);
  };

  const report = (error: unknown) => options.onError?.(error);

  const rebuildTopology = () => {
    const visiting = new Set<string>();
    const visited = new Set<string>();
    const order: string[] = [];
    const visit = (id: string, path: readonly string[]) => {
      if (visiting.has(id)) throw new Error(`Backdrop capture dependency cycle: ${[...path, id].join(' -> ')}`);
      if (visited.has(id)) return;
      visiting.add(id);
      const node = nodes.get(id);
      for (const dependency of node?.registration.dependencies ?? []) {
        if (nodes.has(dependency)) visit(dependency, [...path, id]);
      }
      visiting.delete(id);
      visited.add(id);
      order.push(id);
    };
    for (const id of nodes.keys()) visit(id, []);
    topologicalOrder = order;
  };

  const markDirty = (id: string, reason: CaptureInvalidationReason, nextRevision: number) => {
    const queue = [id];
    const visited = new Set<string>();
    while (queue.length) {
      const currentId = queue.shift()!;
      if (visited.has(currentId)) continue;
      visited.add(currentId);
      const node = nodes.get(currentId);
      if (node) {
        node.dirty = true;
        node.revision = nextRevision;
        node.reason = reason;
      }
      for (const [candidateId, candidate] of nodes) {
        if (candidate.registration.dependencies.includes(currentId)) queue.push(candidateId);
      }
    }
  };

  const hasDirtyNode = () => [...nodes.values()].some(node => node.dirty);

  const isIdle = () => disposed || (!active && !processing) || (
    !processing
    && frameHandle === null
    && leases.size === 0
    && [...nodes.values()].every(node => !node.dirty && !node.busy)
  );

  const flushIdleWaiters = () => {
    if (!isIdle()) return;
    for (const resolve of idleWaiters) resolve();
    idleWaiters.clear();
  };

  const requestNextFrame = () => {
    if (disposed || !active || processing || frameHandle !== null) return;
    if (!hasDirtyNode() && leases.size === 0) return;
    frameHandle = options.requestFrame(time => {
      frameHandle = null;
      void processFrame(time);
    });
    emit({ type: 'raf-requested', liveResources: liveResources() });
  };

  const unresolvedDependencies = (node: InternalNode<TImage>) =>
    node.registration.dependencies.filter(dependency => !nodes.has(dependency));

  const dependenciesReady = (node: InternalNode<TImage>) => node.registration.dependencies.every(dependency => {
    const upstream = nodes.get(dependency);
    return upstream && !upstream.dirty && !upstream.busy;
  });

  const captureNode = async (node: InternalNode<TImage>) => {
    const { registration } = node;
    const startedGeneration = generation;
    const startedRevision = node.revision;
    const startedAt = options.now();
    node.dirty = false;
    node.busy = true;
    emit({
      type: 'capture-started',
      id: registration.id,
      revision: startedRevision,
      reason: node.reason,
      liveResources: liveResources(),
    });
    try {
      const image = await registration.capture();
      const currentNode = nodes.get(registration.id);
      const stale = disposed
        || currentNode !== node
        || generation !== startedGeneration
        || node.dirty
        || node.revision !== startedRevision;
      if (stale) {
        image?.dispose();
        emit({
          type: 'capture-discarded',
          id: registration.id,
          revision: startedRevision,
          reason: node.reason,
          durationMs: options.now() - startedAt,
          liveResources: liveResources(),
        });
        return;
      }
      const previous = node.current;
      node.current = image;
      registration.publish(image, startedRevision);
      previous?.dispose();
      emit({
        type: 'capture-published',
        id: registration.id,
        revision: startedRevision,
        reason: node.reason,
        durationMs: options.now() - startedAt,
        liveResources: liveResources(),
      });
    } catch (error) {
      const currentNode = nodes.get(registration.id);
      const stale = disposed
        || currentNode !== node
        || generation !== startedGeneration
        || node.dirty
        || node.revision !== startedRevision;
      if (stale) {
        emit({
          type: 'capture-discarded',
          id: registration.id,
          revision: startedRevision,
          reason: node.reason,
          durationMs: options.now() - startedAt,
          liveResources: liveResources(),
        });
        return;
      }
      const previous = node.current;
      node.current = null;
      registration.publish(null, startedRevision);
      previous?.dispose();
      report(error);
      emit({
        type: 'capture-failed',
        id: registration.id,
        revision: startedRevision,
        reason: node.reason,
        durationMs: options.now() - startedAt,
        liveResources: liveResources(),
      });
    } finally {
      node.busy = false;
    }
  };

  const processFrame = async (time: number) => {
    if (disposed || !active || processing) return;
    processing = true;
    if (leases.size && time - lastContinuousFrame + 0.001 >= continuousFrameMs) {
      lastContinuousFrame += continuousFrameMs;
      for (const lease of leases.values()) {
        revision += 1;
        markDirty(lease.id, lease.reason, revision);
      }
    }
    try {
      for (const id of topologicalOrder) {
        const node = nodes.get(id);
        if (!node?.dirty || node.busy) continue;
        const missing = unresolvedDependencies(node);
        if (missing.length) {
          if (node.blockedRevision !== node.revision) {
            node.blockedRevision = node.revision;
            report(new Error(`Backdrop capture ${id} is blocked by unregistered dependencies: ${missing.join(', ')}`));
          }
          continue;
        }
        if (!dependenciesReady(node)) continue;
        await captureNode(node);
      }
    } finally {
      processing = false;
      const runnableDirty = [...nodes.values()].some(node =>
        node.dirty && unresolvedDependencies(node).length === 0 && dependenciesReady(node));
      if (runnableDirty || leases.size) requestNextFrame();
      flushIdleWaiters();
    }
  };

  const releaseLease = (token: symbol) => {
    const lease = leases.get(token);
    if (!lease || lease.released) return;
    lease.released = true;
    leases.delete(token);
    emit({ type: 'lease-released', id: lease.id, reason: lease.reason, liveResources: liveResources() });
    if (!leases.size && frameHandle !== null && !hasDirtyNode()) {
      options.cancelFrame(frameHandle);
      frameHandle = null;
    }
    flushIdleWaiters();
  };

  return {
    register(registration) {
      if (disposed) throw new Error('Backdrop capture coordinator is disposed');
      if (!registration.id) throw new Error('Backdrop capture id is required');
      if (nodes.has(registration.id)) throw new Error(`Duplicate backdrop capture id: ${registration.id}`);
      if (registration.dependencies.includes(registration.id)) {
        throw new Error(`Backdrop capture dependency cycle: ${registration.id} -> ${registration.id}`);
      }
      const node: InternalNode<TImage> = {
        registration,
        dirty: false,
        busy: false,
        revision,
        current: null,
        blockedRevision: -1,
      };
      nodes.set(registration.id, node);
      try {
        rebuildTopology();
      } catch (error) {
        nodes.delete(registration.id);
        rebuildTopology();
        throw error;
      }
      if (hasDirtyNode()) requestNextFrame();
      let active = true;
      return () => {
        if (!active) return;
        active = false;
        const current = nodes.get(registration.id);
        if (current !== node) return;
        nodes.delete(registration.id);
        rebuildTopology();
        for (const [token, lease] of leases) if (lease.id === registration.id) releaseLease(token);
        if (node.current) {
          registration.publish(null, node.revision);
          node.current.dispose();
          node.current = null;
        }
        for (const candidate of nodes.values()) {
          if (candidate.registration.dependencies.includes(registration.id)) {
            revision += 1;
            markDirty(candidate.registration.id, 'content', revision);
          }
        }
        requestNextFrame();
      };
    },
    invalidate(id, reason) {
      if (disposed) return;
      if (!nodes.has(id)) throw new Error(`Unknown backdrop capture id: ${id}`);
      revision += 1;
      markDirty(id, reason, revision);
      requestNextFrame();
      flushIdleWaiters();
    },
    acquireContinuous(id, reason) {
      if (disposed || !active) return () => {};
      if (!nodes.has(id)) throw new Error(`Unknown backdrop capture id: ${id}`);
      const token = Symbol(id);
      leases.set(token, { id, reason, released: false });
      emit({ type: 'lease-acquired', id, reason, liveResources: liveResources() });
      revision += 1;
      markDirty(id, reason, revision);
      requestNextFrame();
      return () => releaseLease(token);
    },
    updateGeneration(reason) {
      if (disposed) return;
      generation += 1;
      revision += 1;
      for (const [id, node] of nodes) {
        if (node.current) {
          node.registration.publish(null, node.revision);
          node.current.dispose();
          node.current = null;
        }
        markDirty(id, reason, revision);
      }
      requestNextFrame();
    },
    setActive(value) {
      if (disposed || active === value) return;
      active = value;
      generation += 1;
      revision += 1;
      if (!active) {
        if (frameHandle !== null) options.cancelFrame(frameHandle);
        frameHandle = null;
        for (const token of [...leases.keys()]) releaseLease(token);
        for (const [id,node] of nodes) {
          if(!node.current)continue;
          const image=node.current;node.current=null;
          node.registration.publish(null,node.revision);image.dispose();
          emit({type:'capture-released',id,revision:node.revision,liveResources:liveResources()});
        }
      } else {
        for (const id of nodes.keys()) markDirty(id, 'app-state', revision);
        requestNextFrame();
      }
      flushIdleWaiters();
    },
    subscribe(listener) {
      if (disposed) return () => {};
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    whenIdle() {
      if (isIdle()) return Promise.resolve();
      return new Promise(resolve => idleWaiters.add(resolve));
    },
    dispose() {
      if (disposed) return;
      if (frameHandle !== null) options.cancelFrame(frameHandle);
      frameHandle = null;
      for (const token of [...leases.keys()]) releaseLease(token);
      disposed = true;
      generation += 1;
      for (const node of nodes.values()) {
        if (!node.current) continue;
        node.registration.publish(null, node.revision);
        node.current.dispose();
        node.current = null;
      }
      nodes.clear();
      topologicalOrder = [];
      listeners.clear();
      flushIdleWaiters();
    },
  };
}
