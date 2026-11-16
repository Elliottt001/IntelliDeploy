import { expect, test, vi } from 'vitest';

import {
  StalePresentationError,
  createPresentationCache,
  type PresentationKey,
} from '../components/mobile/presentationCache';

const baseKey: PresentationKey = {
  route: '/', nodeKey: 'root', generation: 1,
  viewportWidth: 402, viewportHeight: 874, dpr: 3,
  layoutRevision: 2, contentRevision: 4,
};

const snapshot = (dispose = vi.fn()) => ({ image: {}, dispose });
const bounds = { x: 0, y: 0, width: 402, height: 874 };

test.each(['generation', 'viewportWidth', 'viewportHeight', 'dpr', 'layoutRevision', 'contentRevision'] as const)(
  'rejects a presentation with mismatched %s',
  field => {
    const cache = createPresentationCache();
    cache.publish(baseKey, snapshot() as any, bounds);
    expect(() => cache.retain({ ...baseKey, [field]: baseKey[field] + 1 })).toThrow(StalePresentationError);
    cache.dispose();
  },
);

test('retained snapshots survive cache replacement until release then dispose exactly once', () => {
  const cache = createPresentationCache();
  const firstDispose = vi.fn(), secondDispose = vi.fn();
  cache.publish(baseKey, snapshot(firstDispose) as any, bounds);
  const retained = cache.retain(baseKey);
  cache.publish(baseKey, snapshot(secondDispose) as any, bounds);
  expect(firstDispose).not.toHaveBeenCalled();
  retained.release();
  retained.release();
  expect(firstDispose).toHaveBeenCalledTimes(1);
  cache.dispose();
  expect(secondDispose).toHaveBeenCalledTimes(1);
});
