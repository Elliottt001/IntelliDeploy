// @vitest-environment happy-dom
import {act, createElement, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

const fixture = vi.hoisted(() => ({
  atmosphereRenders: 0,
  avatarRenders: 0,
  cardGlassRenders: 0,
}));

vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {
    ...web,
    Image: ({accessibilityLabel, onError, source, testID, ...props}: any) =>
      createElement('img', {...props, alt: accessibilityLabel, 'data-source': JSON.stringify(source), 'data-testid': testID, onError}),
    Platform: {OS: 'web', select: (values: Record<string, unknown>) => values.web ?? values.default},
    useWindowDimensions: () => ({fontScale: 1, height: 812, scale: 3, width: 375}),
  };
});
vi.mock('react-native-svg', () => {
  const element = (tag: string) => ({children, testID, ...props}: any) => {
    if (tag === 'svg' && testID === 'community-atmosphere') fixture.atmosphereRenders += 1;
    return createElement(tag, {...props, 'data-testid': testID}, children);
  };
  return {
    default: element('svg'), ClipPath: element('clipPath'), Defs: element('defs'),
    FeDropShadow: element('feDropShadow'), FeGaussianBlur: element('feGaussianBlur'),
    Filter: element('filter'), G: element('g'), Image: element('image'),
    LinearGradient: element('linearGradient'), Path: element('path'), Rect: element('rect'),
    Stop: element('stop'),
  };
});
vi.mock('../components/mobile/FigmaGeometry', () => ({FigmaGeometry: () => null}));
vi.mock('../components/mobile/FigmaTree', () => ({FigmaTree: () => null}));
vi.mock('../components/mobile/SourceAvatarMotion', () => ({
  SourceAvatarMotion: () => { fixture.avatarRenders += 1; return createElement('span', {'data-testid': 'avatar'}); },
}));
vi.mock('../components/mobile/glass/SourceGlassSurface', () => ({
  SourceGlassSurface: () => { fixture.cardGlassRenders += 1; return null; },
  sourceSurfacePaintStyle: () => undefined,
}));
vi.mock('../design/generated/mobileAssetManifest', () => ({mobileAssets: {'845:3522:114': {source: 1}}}));

import CommunityBackground from '../features/community/CommunityBackground';
import DiscoveryCard from '../features/community/DiscoveryCard';
import {PublicationCard} from '../features/store/PublicationCard';
import {getSourceMotion} from '../design/sourceMotionEvidence';
import {sourceControlStates} from '../design/sourceControlMotionEvidence';
import {interpolateSourceControl} from '../components/mobile/sourceControlInterpolation';
import type {DiscoveryCardModel} from '../features/community/communityViewModel';
import type {StoreCard} from '../features/store/publicationViewModel';

const roots = new Set<Root>();
const noop = () => undefined;
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.atmosphereRenders = 0;
  fixture.avatarRenders = 0;
  fixture.cardGlassRenders = 0;
});
afterEach(() => {
  act(() => roots.forEach(root => root.unmount()));
  roots.clear();
  document.body.innerHTML = '';
});
function mount(node: ReactNode) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.add(root);
  act(() => root.render(node));
  return {host, root};
}

const discovery: DiscoveryCardModel = {
  availability: '可使用', creator: 'creator', id: 'post-1',
  previewUrl: 'https://local.invalid/preview.png', summary: 'ordinary body', title: 'ordinary title',
};
const store = {
  availability: '可使用', contentRevision: 'revision-1', creator: 'creator', favoriteCount: 0,
  id: 'store-1', name: 'store title', previewUrl: 'https://local.invalid/store.png',
  summary: 'store body', updatedAt: '2026-11-20T00:00:00Z',
} as StoreCard;

test('reaction keeps all four source states and timeout while production selection stays API-owned', () => {
  const rest = sourceControlStates['228:19794'];
  const pressed = getSourceMotion('228:19794', 'ON_CLICK')!;
  const selected = getSourceMotion(pressed.targetNodeId!, 'AFTER_TIMEOUT')!;
  const deselect = getSourceMotion(selected.targetNodeId!, 'ON_CLICK')!;
  expect([rest.sourceNodeId, pressed.targetNodeId, selected.targetNodeId, deselect.targetNodeId]).toEqual([
    '228:19794', '228:19793', '228:19791', '228:19792',
  ]);
  expect(selected.prototypeDelayMs).toBeGreaterThan(0);
  expect(sourceControlStates[selected.targetNodeId!]).toBeDefined();
  expect(sourceControlStates[deselect.targetNodeId!]).toBeDefined();
});

test('avatar reversal starts from the sampled presentation instead of either endpoint', () => {
  const from = sourceControlStates['825:6080'];
  const to = sourceControlStates['188:16338'];
  const sampled = interpolateSourceControl(from, to, 0.37);
  const reverseFirstFrame = interpolateSourceControl(sampled, from, 0);
  expect(reverseFirstFrame).toEqual(sampled);
  expect(reverseFirstFrame.size).not.toEqual(from.size);
  expect(reverseFirstFrame.size).not.toEqual(to.size);
});

test('real store preview failure falls back without replacing ordinary text with glyph paths', () => {
  const {host} = mount(createElement(PublicationCard, {
    favorite: false, favoriteBusy: false, item: store, onFavorite: noop,
    onOpen: noop, onSelect: noop, selected: true, width: 343,
  }));
  expect(host.querySelectorAll('path')).toHaveLength(0);
  expect(host.textContent).toContain('store title');
  act(() => host.querySelector('img[alt="store title预览"]')!.dispatchEvent(new Event('error')));
  expect(host.querySelector('[data-testid="store-preview-placeholder-store-1"]')).not.toBeNull();
  expect(host.textContent).toContain('预览加载失败');
});

test('parent-only updates do not recommit a stable card shell or static atmosphere', () => {
  const open = noop;
  const insets = {bottom: 12, left: 0, right: 0, top: 44};
  const view = (label: string) => createElement(CommunityBackground, {insets},
    createElement('span', null, label),
    createElement(DiscoveryCard, {card: discovery, onOpen: open}),
  );
  const {host, root} = mount(view('first'));
  expect(host.querySelectorAll('path').length).toBeGreaterThan(0);
  expect(host.textContent).toContain('ordinary title');
  expect(fixture.cardGlassRenders).toBe(1);
  act(() => root.render(view('second')));
  expect(fixture.atmosphereRenders).toBe(1);
  expect(fixture.cardGlassRenders).toBe(1);
  expect(fixture.avatarRenders).toBe(1);
});
