import type { SourceMotion } from '../../design/sourceMotionEvidence';
import type { RouteSnapshot } from './sourceRouteSnapshot';
import type { SharedBounds } from './sourceRouteShared';

export type PresentationKey = {
  route: string;
  nodeKey: string;
  generation: number;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
  layoutRevision: number;
  contentRevision: number;
};

export type RetainedPresentation = {
  snapshot: RouteSnapshot;
  bounds: SharedBounds;
  release(): void;
};

export type PresentationCache = {
  publish(key: PresentationKey, snapshot: RouteSnapshot, bounds: SharedBounds): void;
  retain(key: PresentationKey): RetainedPresentation;
  invalidateRoute(route: string, generation: number): void;
  dispose(): void;
};

type Entry = {
  key: PresentationKey;
  snapshot: RouteSnapshot;
  bounds: SharedBounds;
  cacheOwned: boolean;
  retainCount: number;
  disposed: boolean;
};

const identity = (key: PresentationKey) => `${key.route}\u0000${key.nodeKey}`;
const exact = (key: PresentationKey) => JSON.stringify([
  key.route, key.nodeKey, key.generation, key.viewportWidth, key.viewportHeight,
  key.dpr, key.layoutRevision, key.contentRevision,
]);

export class StalePresentationError extends Error {
  constructor(key: PresentationKey) {
    super(`Missing or stale route presentation for ${identity(key)}`);
    this.name = 'StalePresentationError';
  }
}

export function createPresentationCache(): PresentationCache {
  const entries = new Map<string, Entry>();
  const invalidated = new Map<string, number>();
  let disposed = false;
  const releaseEntry = (entry: Entry) => {
    if (entry.disposed || entry.cacheOwned || entry.retainCount > 0) return;
    entry.disposed = true;
    entry.snapshot.dispose();
  };
  const evict = (entry: Entry) => {
    entry.cacheOwned = false;
    releaseEntry(entry);
  };
  return {
    publish(key, snapshot, bounds) {
      if (disposed) {
        snapshot.dispose();
        throw new Error('Presentation cache is disposed');
      }
      const id = identity(key);
      const previous = entries.get(id);
      const older=previous&&(key.generation<previous.key.generation||(key.generation===previous.key.generation&&(key.layoutRevision<previous.key.layoutRevision||key.contentRevision<previous.key.contentRevision)));
      if(key.generation<=(invalidated.get(key.route)??-1)||older){snapshot.dispose();return;}
      const entry: Entry = { key: { ...key }, snapshot, bounds: { ...bounds }, cacheOwned: true, retainCount: 0, disposed: false };
      entries.set(id, entry);
      if (previous) evict(previous);
    },
    retain(key) {
      const entry = entries.get(identity(key));
      if (disposed || !entry || exact(entry.key) !== exact(key) || entry.disposed) throw new StalePresentationError(key);
      entry.retainCount += 1;
      let released = false;
      return {
        snapshot: entry.snapshot,
        bounds: entry.bounds,
        release() {
          if (released) return;
          released = true;
          entry.retainCount -= 1;
          releaseEntry(entry);
        },
      };
    },
    invalidateRoute(route, generation) {
      invalidated.set(route,Math.max(generation,invalidated.get(route)??-1));
      for (const [id, entry] of entries) {
        if (entry.key.route !== route || entry.key.generation > generation) continue;
        entries.delete(id);
        evict(entry);
      }
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      for (const entry of entries.values()) evict(entry);
      entries.clear();
    },
  };
}

export type CachedRouteTransition = {
  root: RetainedPresentation;
  shared: readonly RetainedPresentation[];
  release(): void;
};

export function navigateFromPresentationCache({
  cache,
  rootKey,
  sharedKeys,
  motion,
  install,
  callback,
}: {
  cache: PresentationCache;
  rootKey: PresentationKey;
  sharedKeys: readonly PresentationKey[];
  motion: SourceMotion;
  install(transition: CachedRouteTransition, motion: SourceMotion): void;
  callback(): void;
}): CachedRouteTransition {
  const root = cache.retain(rootKey);
  const shared: RetainedPresentation[] = [];
  try {
    for (const key of sharedKeys) shared.push(cache.retain(key));
  } catch (error) {
    root.release();
    shared.forEach(item => item.release());
    throw error;
  }
  let released = false;
  const transition: CachedRouteTransition = {
    root,
    shared,
    release() {
      if (released) return;
      released = true;
      root.release();
      shared.forEach(item => item.release());
    },
  };
  try{install(transition, motion);}catch(error){transition.release();throw error;}
  callback();
  return transition;
}
