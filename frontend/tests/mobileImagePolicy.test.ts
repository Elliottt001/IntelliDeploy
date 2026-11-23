// @vitest-environment happy-dom
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { act, createElement, useLayoutEffect } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const active = vi.hoisted(() => new Map<string, { onError: () => void; resizeMethod?: string }>());
vi.mock('react-native', async () => ({
  ...await vi.importActual<typeof import('react-native')>('react-native-web'),
  Platform: { OS: 'android', select: (values: Record<string, unknown>) => values.android ?? values.default },
  Image: ({ source, accessibilityLabel, onError, resizeMethod }: any) => {
    const uri = source.uri as string | undefined;
    useLayoutEffect(() => {
      if (!uri) return;
      active.set(uri, { onError, resizeMethod });
      return () => { active.delete(uri); };
    }, [uri, onError, resizeMethod]);
    return createElement('img', { alt: accessibilityLabel, 'data-uri': uri });
  },
}));
vi.mock('react-native-svg', () => ({ default: () => null }));
vi.mock('../components/mobile/FigmaGeometry', () => ({ FigmaGeometry: () => null }));
vi.mock('../components/mobile/FigmaTree', () => ({ FigmaTree: () => null }));
vi.mock('../components/mobile/SourceAvatarMotion', () => ({ SourceAvatarMotion: () => null }));
vi.mock('../components/mobile/glass/SourceGlassSurface', () => ({ SourceGlassSurface: () => null }));
import type { DiscoveryCardModel } from '../features/community/communityViewModel';
import type { StoreCard } from '../features/store/publicationViewModel';

const requireAsset = createRequire(import.meta.url);
const previousLoaders = ['.png', '.jpg'].map(ext => [ext, requireAsset.extensions[ext]] as const);
let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  for (const [ext] of previousLoaders) requireAsset.extensions[ext] = (module, file) => { module.exports = file; };
  host = document.createElement('div'); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  for (const [ext, old] of previousLoaders) {
    if (old) requireAsset.extensions[ext] = old;
    else delete requireAsset.extensions[ext];
  }
});
const a = 'https://fixture.invalid/full.png?sig=A%2F%3D';
const b = 'https://fixture.invalid/full.png?sig=B%2F%3D';
const noop = () => {};
async function consumer(kind: 'community' | 'store') {
  const { PublicationPreview } = await import('../features/community/DiscoveryCard');
  const { PublicationCard } = await import('../features/store/PublicationCard');
  return (id: string, previewUrl: string | null) => act(() => root.render(kind === 'community'
    ? createElement(PublicationPreview, {card: {id, previewUrl, title: 'Example', creator: 'Creator', summary: 'Summary', availability: '可使用'} satisfies DiscoveryCardModel, tall: true})
    : createElement(PublicationCard, {item: {id, previewUrl, name: 'Example', creator: 'Creator', summary: 'Summary', availability: '可使用', updatedAt: '', contentRevision: ''} satisfies StoreCard,
      favorite: false, favoriteBusy: false, selected: true, width: 271, onFavorite: noop, onOpen: noop, onSelect: noop})));
}

test.each(['community', 'store'] as const)('%s releases the previous image and ignores its late failure after recycling A → B → A', async kind => {
  const render = await consumer(kind);
  render('owner-1', a);
  const errorFromA = active.get(a)!.onError;
  act(errorFromA);
  expect(host.querySelector('[data-uri]')).toBeNull();
  render('owner-1', b);
  expect(host.querySelector('[data-uri]')?.getAttribute('data-uri')).toBe(b);
  expect(active.has(a)).toBe(false);
  render('owner-2', a);
  act(errorFromA);
  expect(host.querySelector('[data-uri]')?.getAttribute('data-uri')).toBe(a);
  expect([...active.keys()]).toEqual([a]);
  act(() => root.render(null));
  expect(active.size).toBe(0);
});

test.each(['community', 'store'] as const)('%s retries a URL for a new owner and asks Android to size decode to the native view', async kind => {
  const render = await consumer(kind);
  render('owner-1', a); act(active.get(a)!.onError);
  render('owner-2', a);
  expect(host.querySelector('[data-uri]')?.getAttribute('data-uri')).toBe(a);
  expect(active.get(a)?.resizeMethod).toBe('resize');
});

test('records actual pixels of the local illustration and never displays it as a live cover', async () => {
  const render = await consumer('store');
  const manifest = await import('../design/generated/mobileAssetManifest');
  const cover = manifest.storeDesignCover;
  expect(cover).toMatchObject({width: 214, height: 184});
  const png = readFileSync(String(cover.source));
  expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([cover.width, cover.height]);
  render('owner-1', null);
  expect(host.querySelector('img[alt="示意图，不代表当前应用预览"]')).not.toBeNull();
  render('owner-1', a);
  expect(host.querySelector('img[alt="示意图，不代表当前应用预览"]')).toBeNull();
  expect(host.querySelector('[data-uri]')?.getAttribute('data-uri')).toBe(a);
});


test('keeps fractional-DPR pixels and source aspect ratio, and never invents source detail', async () => {
  const { imagePolicy } = await import('../components/mobile/imagePolicy');
  const display = {width: 100.25, height: 50.25};
  const wide = {width: 4000, height: 1000};
  expect(imagePolicy(wide, display, 3, 'cover')).toEqual({displayPixels: {width: 301, height: 151}, decodePixels: {width: 604, height: 151}});
  expect(imagePolicy(wide, display, 3, 'contain')).toEqual({displayPixels: {width: 301, height: 151}, decodePixels: {width: 301, height: 76}});
  expect(imagePolicy({width: 214, height: 184}, {width: 214, height: 184}, 3, 'contain')).toEqual({displayPixels: {width: 642, height: 552}, decodePixels: {width: 214, height: 184}});
  expect(imagePolicy(null, display, 3, 'cover')).toEqual({displayPixels: {width: 301, height: 151}, decodePixels: null});
});
