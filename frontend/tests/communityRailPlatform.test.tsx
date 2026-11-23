// @vitest-environment happy-dom
import {act, createElement, forwardRef, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

const fixture = vi.hoisted(() => ({
  animatedHandlers: null as any,
  cancel: vi.fn(),
  cardRenders: 0,
  nativeScrollProps: null as any,
  panResponderCreates: 0,
  progress: {value: 0},
  reaction: null as null | {prepare: () => number; react: (value: number) => void},
  recipe: null as any,
  scrollTo: vi.fn(),
  to: vi.fn(),
}));

vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {
    ...web,
    AccessibilityInfo: {isReduceMotionEnabled: async () => false, addEventListener: () => ({remove() {}})},
    AppState: {currentState: 'active', addEventListener: () => ({remove() {}})},
    Platform: {OS: 'ios', select: (values: Record<string, unknown>) => values.ios ?? values.native ?? values.default},
    PanResponder: {create: () => {fixture.panResponderCreates += 1; return {panHandlers: {}};}},
  };
});
vi.mock('react-native-reanimated', async () => {
  const react = await import('react');
  const web = await vi.importActual<any>('react-native-web');
  const ScrollView = forwardRef((props: any, _ref) => {
    fixture.nativeScrollProps = props;
    return createElement('div', {'data-testid': props.testID}, props.children);
  });
  return {
    default: {ScrollView, View: web.View},
    scrollTo: (...args: unknown[]) => fixture.scrollTo(...args),
    useAnimatedReaction: (prepare: () => number, reactToValue: (value: number) => void) => {
      fixture.reaction = {prepare, react: reactToValue};
    },
    useAnimatedRef: () => react.useRef(null),
    useAnimatedScrollHandler: (handlers: any) => {
      fixture.animatedHandlers = handlers;
      return vi.fn();
    },
    useAnimatedStyle: (factory: () => unknown) => factory(),
    useSharedValue: (value: unknown) => ({value}),
  };
});
vi.mock('../components/mobile/usePlatformMotion.native', () => ({
  usePlatformMotion: (recipe: unknown) => {
    fixture.recipe = recipe;
    return {progress: fixture.progress, to: fixture.to, cancel: fixture.cancel};
  },
}));
vi.mock('react-native-svg', () => ({
  default: () => null, Defs: () => null, FeDropShadow: () => null, Filter: () => null,
  G: () => null, Path: () => null, Rect: () => null, ClipPath: () => null,
  LinearGradient: () => null, RadialGradient: () => null, Stop: () => null,
}));
vi.mock('../design/generated/mobileAssetManifest', () => ({mobileAssets: {'845:3522:114': {source: 1}}}));
vi.mock('../components/mobile/SourceAvatarMotion', () => ({SourceAvatarMotion: () => null}));
vi.mock('../components/mobile/glass/SourceGlassSurface', () => ({
  SourceGlassSurface: () => null,
  sourceSurfacePaintStyle: () => ({}),
}));

import {CommunityRail} from '../features/community/CommunityRail.native';

const roots = new Set<Root>();
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.animatedHandlers = null;
  fixture.cancel.mockReset();
  fixture.cardRenders = 0;
  fixture.nativeScrollProps = null;
  fixture.panResponderCreates = 0;
  fixture.progress.value = 0;
  fixture.reaction = null;
  fixture.recipe = null;
  fixture.scrollTo.mockReset();
  fixture.to.mockReset();
});
afterEach(() => {
  act(() => roots.forEach((root) => root.unmount()));
  roots.clear();
  document.body.innerHTML = '';
});

function mount(node: ReactNode) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.add(root);
  act(() => root.render(node));
  return host;
}

function renderRail() {
  const cards = ['tall', 'standard', 'square'].map((id, index) => ({
    id,
    copy: {author: `author-${id}`, time: 'now', body: null},
    kind: (index === 0 ? 'tall' : index === 1 ? 'standard' : 'square') as 'tall' | 'standard' | 'square',
  }));
  return mount(createElement(CommunityRail, {
    cards,
    featured: createElement(RenderCount),
    onAvatarNavigateHome: vi.fn(),
    renderCard: () => createElement(RenderCount),
  }));
}

function RenderCount() {
  fixture.cardRenders += 1;
  return createElement('span', {'data-testid': 'featured'});
}

test('native rail delegates diagonal intent to nested scroll and follows drag on the UI value', () => {
  renderRail();
  expect(fixture.panResponderCreates).toBe(0);
  expect(fixture.nativeScrollProps).toMatchObject({
    directionalLockEnabled: true,
    horizontal: true,
    nestedScrollEnabled: true,
    scrollEventThrottle: 16,
    showsHorizontalScrollIndicator: false,
  });
  expect(fixture.nativeScrollProps.onMoveShouldSetResponder).toBeUndefined();

  const initialRenders = fixture.cardRenders;
  for (let index = 0; index < 100; index += 1) {
    fixture.animatedHandlers.onScroll({contentOffset: {x: index}});
  }
  expect(fixture.progress.value).toBeGreaterThan(0);
  expect(fixture.cardRenders).toBe(initialRenders);
});

test('release uses the 300ms source recipe in both directions without resetting reverse progress', () => {
  renderRail();
  expect(fixture.recipe.durationMs).toBeCloseTo(300.000012, 4);

  act(() => fixture.nativeScrollProps.onScrollEndDrag({nativeEvent: {contentOffset: {x: 80}, velocity: {x: 0.4}}}));
  fixture.progress.value = 0.4;
  act(() => fixture.nativeScrollProps.onScrollBeginDrag());
  act(() => fixture.nativeScrollProps.onScrollEndDrag({nativeEvent: {contentOffset: {x: 30}, velocity: {x: -0.4}}}));

  expect(fixture.to.mock.calls.map(([target]) => target)).toEqual([1, 0]);
  expect(fixture.progress.value).toBe(0.4);
  expect(fixture.cancel).toHaveBeenCalledTimes(1);
});

test('UI reaction scrolls the native rail and leaves React state out of frame updates', () => {
  renderRail();
  expect(fixture.reaction).not.toBeNull();
  fixture.progress.value = 0.5;
  const value = fixture.reaction!.prepare();
  fixture.reaction!.react(value);

  expect(fixture.scrollTo).toHaveBeenCalledTimes(1);
  expect(fixture.scrollTo.mock.calls[0][1]).toBeGreaterThan(0);
  expect(fixture.scrollTo.mock.calls[0][3]).toBe(false);
});
