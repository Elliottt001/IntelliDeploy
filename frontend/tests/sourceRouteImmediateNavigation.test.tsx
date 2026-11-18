import { expect, test, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { createPresentationCache, navigateFromPresentationCache, type PresentationKey } from '../components/mobile/presentationCache';
import { getSourceMotion } from '../design/sourceMotionEvidence';

const key: PresentationKey = {
  route: '/', nodeKey: 'root', generation: 1,
  viewportWidth: 402, viewportHeight: 874, dpr: 3,
  layoutRevision: 1, contentRevision: 1,
};

test('steady-state source navigation calls the route callback in the same JS turn without capture', () => {
  const cache = createPresentationCache();
  cache.publish(key, { image: {}, dispose: vi.fn() } as any, { x: 0, y: 0, width: 402, height: 874 });
  const order: string[] = [];
  const transition = navigateFromPresentationCache({
    cache,
    rootKey: key,
    sharedKeys: [],
    motion: getSourceMotion('825:5828', 'ON_CLICK')!,
    install: () => order.push('install'),
    callback: () => order.push('route'),
  });
  order.push('after-call');
  expect(order).toEqual(['install', 'route', 'after-call']);
  transition.release();
  cache.dispose();
});

test('missing presentation fails explicitly instead of capturing after click', () => {
  const cache = createPresentationCache();
  expect(() => navigateFromPresentationCache({
    cache, rootKey: key, sharedKeys: [],
    motion: getSourceMotion('825:5828', 'ON_CLICK')!,
    install: vi.fn(), callback: vi.fn(),
  })).toThrow(/presentation/i);
});

test('native SMART_ANIMATE explicitly rejects a missing shared presentation', () => {
  const source = readFileSync(resolve(process.cwd(), 'components/mobile/SourceRouteTransition.tsx'), 'utf8');
  expect(source).toContain('Missing shared route presentation');
  expect(source).not.toContain(".filter((key):key is PresentationKey=>Boolean(key))");
});

test('the first interactive native route waits for the complete presentation set', () => {
  const source = readFileSync(resolve(process.cwd(), 'components/mobile/SourceRouteTransition.tsx'), 'utf8');
  expect(source).toContain("pointerEvents={Platform.OS!=='web'&&!auxiliaryPaths.has(currentPath??'/')&&!presentationReady?'none':'auto'}");
  expect(source).toContain('if(pending===0&&!failed&&alive)setPresentationReady(true)');
});
