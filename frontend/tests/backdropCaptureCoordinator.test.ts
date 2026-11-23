import { describe, expect, test, vi } from 'vitest';

import { createBackdropCaptureCoordinator } from '../components/mobile/glass/backdropCaptureCoordinator';

type TestImage = { id: string; dispose(): void };

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<T>((accept, fail) => {
    resolve = accept;
    reject = fail;
  });
  return { promise, resolve, reject };
}

function createScheduler() {
  let nextId = 1;
  let now = 0;
  const frames = new Map<number, (time: number) => void>();
  return {
    requestFrame(callback: (time: number) => void) {
      const id = nextId++;
      frames.set(id, callback);
      return id;
    },
    cancelFrame(id: number) {
      frames.delete(id);
    },
    now: () => now,
    pending: () => frames.size,
    async runNext(elapsed = 34) {
      const entry = frames.entries().next().value as [number, (time: number) => void] | undefined;
      if (!entry) throw new Error('no scheduled frame');
      frames.delete(entry[0]);
      now += elapsed;
      entry[1](now);
      await Promise.resolve();
      await Promise.resolve();
      await Promise.resolve();
    },
  };
}

function createHarness() {
  const scheduler = createScheduler();
  const errors: unknown[] = [];
  const coordinator = createBackdropCaptureCoordinator<TestImage>({
    requestFrame: scheduler.requestFrame,
    cancelFrame: scheduler.cancelFrame,
    now: scheduler.now,
    onError: error => errors.push(error),
  });
  return { coordinator, scheduler, errors };
}

describe('backdrop capture coordinator', () => {
  test('waits for published native view commitment before capturing its consumer',async()=>{
    const {coordinator,scheduler}=createHarness();const committed=deferred<'committed'|'cancelled'>();const order:string[]=[];
    coordinator.register({id:'a',dependencies:[],capture:async()=>{order.push('a');return null;},publish:()=>committed.promise});
    coordinator.register({id:'b',dependencies:['a'],capture:async()=>{order.push('b');return null;},publish(){}});
    coordinator.invalidate('a','content');await scheduler.runNext();expect(order).toEqual(['a']);
    committed.resolve('committed');await coordinator.whenIdle();expect(order).toEqual(['a','b']);coordinator.dispose();
  });
  test('changes dependency direction atomically without clearing displayed images',async()=>{
    const {coordinator,scheduler}=createHarness();
    const a={id:'a',dispose:vi.fn()},b={id:'b',dispose:vi.fn()};const pa=vi.fn(),pb=vi.fn();
    coordinator.register({id:'a',dependencies:[],capture:async()=>a,publish:pa});
    coordinator.register({id:'b',dependencies:['a'],capture:async()=>b,publish:pb});
    coordinator.invalidate('a','content');await scheduler.runNext();await coordinator.whenIdle();
    expect(coordinator.updateDependencies([{id:'a',dependencies:['b']},{id:'b',dependencies:[]}])).toBe(1);
    expect(a.dispose).not.toHaveBeenCalled();expect(b.dispose).not.toHaveBeenCalled();
    expect(pa.mock.calls.some(([image])=>image===null)).toBe(false);
    expect(coordinator.updateDependencies([{id:'a',dependencies:['b']},{id:'b',dependencies:[]}])).toBe(1);
    coordinator.dispose();
  });
  test('rejects invalid graph transactions without mutating the old topology',async()=>{
    const {coordinator,scheduler}=createHarness();const order:string[]=[];
    coordinator.register({id:'a',dependencies:[],capture:async()=>{order.push('a');return null;},publish(){}});
    coordinator.register({id:'b',dependencies:['a'],capture:async()=>{order.push('b');return null;},publish(){}});
    expect(()=>coordinator.updateDependencies([{id:'a',dependencies:['b']}])).toThrow(/cycle/);
    expect(()=>coordinator.updateDependencies([{id:'a',dependencies:['missing']}])).toThrow(/unregistered|Unknown/);
    expect(()=>coordinator.updateDependencies([{id:'a',dependencies:[]},{id:'a',dependencies:[]}])).toThrow(/Duplicate/);
    coordinator.invalidate('a','content');await scheduler.runNext();await coordinator.whenIdle();
    expect(order).toEqual(['a','b']);coordinator.dispose();
  });
  test('discards in-flight old-topology capture after an atomic reorder',async()=>{
    const {coordinator,scheduler}=createHarness();const pending=deferred<TestImage|null>();
    const image={id:'old',dispose:vi.fn()},publish=vi.fn();
    coordinator.register({id:'a',dependencies:[],capture:()=>pending.promise,publish});
    coordinator.register({id:'b',dependencies:['a'],capture:async()=>null,publish(){}});
    coordinator.invalidate('a','content');await scheduler.runNext();
    coordinator.updateDependencies([{id:'a',dependencies:['b']},{id:'b',dependencies:[]}]);
    pending.resolve(image);await Promise.resolve();await Promise.resolve();
    coordinator.dispose();await coordinator.whenIdle();
    expect(publish.mock.calls.some(([value])=>value===image)).toBe(false);
    expect(image.dispose).toHaveBeenCalledTimes(1);
  });
  test('inactive retained pages release their image ownership before the next foreground capture',async()=>{
    const {coordinator,scheduler}=createHarness();const image={id:'owned',dispose:vi.fn()},publish=vi.fn();
    coordinator.register({id:'root',dependencies:[],capture:async()=>image,publish});coordinator.invalidate('root','content');await scheduler.runNext();await coordinator.whenIdle();
    coordinator.setActive(false);expect(image.dispose).toHaveBeenCalledTimes(1);expect(publish).toHaveBeenLastCalledWith(null,expect.any(Number));expect(scheduler.pending()).toBe(0);
    coordinator.dispose();expect(image.dispose).toHaveBeenCalledTimes(1);
  });
  test('inactive retained pages cancel frames, discard pending captures and resume with fresh work',async()=>{
    const {coordinator,scheduler}=createHarness();
    const capture=deferred<TestImage|null>();const image={id:'late',dispose:vi.fn()},publish=vi.fn();
    coordinator.register({id:'root',dependencies:[],capture:()=>capture.promise,publish});
    coordinator.acquireContinuous('root','motion');await scheduler.runNext();
    coordinator.setActive(false);capture.resolve(image);
    await coordinator.whenIdle();
    expect(publish).not.toHaveBeenCalled();expect(image.dispose).toHaveBeenCalledTimes(1);
    coordinator.invalidate('root','content');coordinator.acquireContinuous('root','motion');
    expect(scheduler.pending()).toBe(0);
    coordinator.setActive(true);expect(scheduler.pending()).toBe(1);
    coordinator.dispose();
  });
  test('waits for scheduled and in-flight captures before reporting idle', async () => {
    const { coordinator, scheduler } = createHarness();
    const capture = deferred<TestImage | null>();
    coordinator.register({ id: 'root', dependencies: [], capture: () => capture.promise, publish() {} });

    coordinator.invalidate('root', 'content');
    let idle = false;
    const waiting = coordinator.whenIdle().then(() => { idle = true; });
    await Promise.resolve();
    expect(idle).toBe(false);

    await scheduler.runNext();
    expect(idle).toBe(false);
    capture.resolve(null);
    await waiting;
    expect(idle).toBe(true);
    coordinator.dispose();
  });

  test('continuous capture keeps the existing 30 FPS scheduling timeline', async () => {
    const { coordinator, scheduler } = createHarness();
    const startedAt: number[] = [];
    coordinator.subscribe(event => {
      if (event.type === 'capture-started') startedAt.push(scheduler.now());
    });
    coordinator.register({ id: 'root', dependencies: [], capture: async () => null, publish() {} });
    const release = coordinator.acquireContinuous('root', 'motion');

    for (let frame = 0; frame < 61; frame += 1) await scheduler.runNext(1000 / 60);
    release();

    expect(startedAt).toHaveLength(31);
    expect(startedAt[1] - startedAt[0]).toBeCloseTo(1000 / 60, 6);
    expect(startedAt.slice(2).every((time, index) => Math.abs(time - startedAt[index + 1] - (1000 / 30)) < 0.001)).toBe(true);
    coordinator.dispose();
  });

  test('releasing the final clean lease resolves idle waiters without another frame', async () => {
    const { coordinator, scheduler } = createHarness();
    coordinator.register({ id: 'root', dependencies: [], capture: async () => null, publish() {} });
    const release = coordinator.acquireContinuous('root', 'motion');
    await scheduler.runNext();
    const waiting = coordinator.whenIdle();

    release();

    await expect(waiting).resolves.toBeUndefined();
    expect(scheduler.pending()).toBe(0);
    coordinator.dispose();
  });

  test('stops requesting frames when every node is clean and no lease remains', async () => {
    const { coordinator, scheduler } = createHarness();
    const metrics: Array<{ type: string }> = [];
    const publish = vi.fn();
    coordinator.subscribe(event => metrics.push(event));
    coordinator.register({
      id: 'root',
      dependencies: [],
      capture: async () => ({ id: 'root-1', dispose() {} }),
      publish,
    });

    coordinator.invalidate('root', 'content');
    expect(scheduler.pending()).toBe(1);
    await scheduler.runNext();

    expect(publish).toHaveBeenCalledTimes(1);
    expect(scheduler.pending()).toBe(0);
    expect(metrics.filter(event => event.type === 'raf-requested')).toHaveLength(1);
    coordinator.dispose();
  });

  test('captures dirty dependencies before their downstream nodes once per frame', async () => {
    const { coordinator, scheduler } = createHarness();
    const order: string[] = [];
    coordinator.register({
      id: 'child',
      dependencies: ['root'],
      capture: async () => {
        order.push('capture:child');
        return { id: 'child', dispose() {} };
      },
      publish: () => {order.push('publish:child');},
    });
    coordinator.register({
      id: 'root',
      dependencies: [],
      capture: async () => {
        order.push('capture:root');
        return { id: 'root', dispose() {} };
      },
      publish: () => {order.push('publish:root');},
    });

    coordinator.invalidate('root', 'layout');
    await scheduler.runNext();

    expect(order).toEqual(['capture:root', 'publish:root', 'capture:child', 'publish:child']);
    expect(scheduler.pending()).toBe(0);
    coordinator.dispose();
  });

  test('coalesces repeated invalidation while a capture is busy', async () => {
    const { coordinator, scheduler } = createHarness();
    const first = deferred<TestImage | null>();
    const second = deferred<TestImage | null>();
    const captures = vi.fn()
      .mockImplementationOnce(() => first.promise)
      .mockImplementationOnce(() => second.promise);
    coordinator.register({ id: 'root', dependencies: [], capture: captures, publish: vi.fn() });

    coordinator.invalidate('root', 'content');
    await scheduler.runNext();
    coordinator.invalidate('root', 'content');
    coordinator.invalidate('root', 'layout');
    expect(captures).toHaveBeenCalledTimes(1);

    const staleDispose = vi.fn();
    first.resolve({ id: 'stale', dispose: staleDispose });
    await Promise.resolve();
    await Promise.resolve();
    expect(staleDispose).toHaveBeenCalledTimes(1);
    expect(scheduler.pending()).toBe(1);

    await scheduler.runNext();
    second.resolve({ id: 'fresh', dispose() {} });
    await Promise.resolve();
    await Promise.resolve();
    expect(captures).toHaveBeenCalledTimes(2);
    coordinator.dispose();
  });

  test('rejects dependency cycles during registration', () => {
    const { coordinator } = createHarness();
    coordinator.register({ id: 'a', dependencies: ['b'], capture: async () => null, publish() {} });
    expect(() => coordinator.register({
      id: 'b',
      dependencies: ['a'],
      capture: async () => null,
      publish() {},
    })).toThrow(/cycle/i);
    coordinator.dispose();
  });

  test('blocks a dirty node until a dependency registered later becomes available', async () => {
    const { coordinator, scheduler, errors } = createHarness();
    const order: string[] = [];
    coordinator.register({
      id: 'child',
      dependencies: ['root'],
      capture: async () => {
        order.push('child');
        return null;
      },
      publish() {},
    });
    coordinator.invalidate('child', 'content');
    await scheduler.runNext();
    expect(order).toEqual([]);
    expect(String(errors[0])).toContain('root');
    expect(scheduler.pending()).toBe(0);

    coordinator.register({
      id: 'root',
      dependencies: [],
      capture: async () => {
        order.push('root');
        return null;
      },
      publish() {},
    });
    coordinator.invalidate('root', 'content');
    await scheduler.runNext();
    expect(order).toEqual(['root', 'child']);
    coordinator.dispose();
  });

  test('a local invalidation does not capture unrelated nodes', async () => {
    const { coordinator, scheduler } = createHarness();
    const left = vi.fn(async () => null);
    const right = vi.fn(async () => null);
    coordinator.register({ id: 'left', dependencies: [], capture: left, publish() {} });
    coordinator.register({ id: 'right', dependencies: [], capture: right, publish() {} });

    coordinator.invalidate('left', 'gesture');
    await scheduler.runNext();

    expect(left).toHaveBeenCalledTimes(1);
    expect(right).not.toHaveBeenCalled();
    coordinator.dispose();
  });

  test('nested continuous leases release exactly once across cancel and dispose', () => {
    const { coordinator, scheduler } = createHarness();
    const events: string[] = [];
    coordinator.subscribe(event => events.push(event.type));
    coordinator.register({ id: 'root', dependencies: [], capture: async () => null, publish() {} });

    const releaseFirst = coordinator.acquireContinuous('root', 'motion');
    const releaseSecond = coordinator.acquireContinuous('root', 'motion');
    releaseFirst();
    releaseFirst();
    releaseSecond();
    const releaseOnDispose = coordinator.acquireContinuous('root', 'gesture');
    coordinator.dispose();
    releaseOnDispose();

    expect(events.filter(type => type === 'lease-acquired')).toHaveLength(3);
    expect(events.filter(type => type === 'lease-released')).toHaveLength(3);
    expect(scheduler.pending()).toBe(0);
  });

  test('late success and late failure from an old generation never publish', async () => {
    const { coordinator, scheduler } = createHarness();
    const success = deferred<TestImage | null>();
    const failure = deferred<TestImage | null>();
    const publish = vi.fn();
    const capture = vi.fn()
      .mockImplementationOnce(() => success.promise)
      .mockImplementationOnce(() => failure.promise)
      .mockResolvedValue(null);
    coordinator.register({ id: 'root', dependencies: [], capture, publish });

    coordinator.invalidate('root', 'content');
    await scheduler.runNext();
    coordinator.updateGeneration('viewport');
    const lateDispose = vi.fn();
    success.resolve({ id: 'late', dispose: lateDispose });
    await Promise.resolve();
    await Promise.resolve();
    expect(lateDispose).toHaveBeenCalledTimes(1);
    expect(publish).not.toHaveBeenCalled();

    await scheduler.runNext();
    coordinator.updateGeneration('app-state');
    failure.reject(new Error('late failure'));
    await Promise.resolve();
    await Promise.resolve();
    expect(publish).not.toHaveBeenCalled();
    coordinator.dispose();
  });
});
