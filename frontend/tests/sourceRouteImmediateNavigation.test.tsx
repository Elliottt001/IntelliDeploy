// @vitest-environment happy-dom
import {act, createElement, forwardRef, useImperativeHandle, useState} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';

const fixture = vi.hoisted(() => ({
  platform: {OS: 'ios'}, capture: vi.fn(), pushes: [] as string[],
}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {...web, Platform: Object.assign(fixture.platform, {select: (options: any) => options[fixture.platform.OS] ?? options.default}),
    View: forwardRef(({children, testID, ...props}: any, ref: any) => {
      useImperativeHandle(ref, () => ({measureInWindow: (done: Function) => done(0, 0, 402, 874)}));
      return createElement(web.View, {...props, testID}, children);
    }),
    AppState: {currentState: 'active', addEventListener: () => ({remove() {}})},
    AccessibilityInfo: {isReduceMotionEnabled: async () => false, addEventListener: () => ({remove() {}})},
  };
});
vi.mock('../components/mobile/sourceRouteSnapshot', () => ({
  captureRoutePresentation: fixture.capture,
  measureRouteNode: async () => ({x: 0, y: 0, width: 402, height: 874}),
  RouteSnapshotView: () => null,
}));
vi.mock('../components/mobile/FigmaTree', () => ({FigmaTree: () => null}));
vi.mock('../components/mobile/FigmaGeometry', () => ({FigmaGeometry: () => null}));
vi.mock('../components/mobile/FigmaText', () => ({FigmaText: () => null}));
vi.mock('../components/mobile/glass/SourceGlassSurface', () => ({SourceGlassSurface: () => null, sourceSurfacePaintStyle: () => undefined}));
vi.mock('expo-linear-gradient', () => ({LinearGradient: ({children}: any) => children}));
vi.mock('react-native-svg', () => ({default: ({children}: any) => createElement('svg', null, children), Path: () => null}));
vi.mock('expo-router', () => ({Stack: {Screen: () => null}, useLocalSearchParams: () => ({}), useRouter: () => ({push: (path: string) => fixture.pushes.push(path), dismissTo: () => {}})}));
vi.mock('react-native-safe-area-context', () => ({useSafeAreaInsets: () => ({top: 0, bottom: 0, left: 0, right: 0})}));
vi.mock('../services/api', () => ({authAPI: {getMe: async () => ({data: {username: 'fixture'}})}}));
vi.mock('../features/community/useCommunityPosts', () => ({useCommunityPosts: () => ({data: {items: []}, loading: false, error: null, retry: () => {}})}));
vi.mock('../features/home/HomeArtwork', () => ({HomeAvatar: () => null, HomeCardArtwork: () => null, matrix: () => []}));
vi.mock('../features/home/OrderedHomeCards', () => ({OrderedHomeCards: () => null}));
vi.mock('../features/home/HomeMotionBackdrop', () => ({HomeFooterBackdrop: ({children, scrollContent}: any) => createElement('div', null, scrollContent, children), HomeControlBackdrop: ({children}: any) => children}));
vi.mock('../components/mobile/glass/LiveGlassBackdrop', () => ({LiveGlassBackdrop: ({children, underlay}: any) => createElement('div', null, underlay, children)}));
vi.mock('../components/mobile/glass/useBackdropInvalidation', () => ({useBackdropInvalidation: () => ({contentCommitted() {}, begin: () => () => {}})}));
vi.mock('../components/mobile', async () => {
  const {CircleAction} = await import('../components/mobile/CircleAction');
  return {CircleAction, AppBackground: ({children}: any) => children, BottomNav: () => null, BrandHeader: ({action}: any) => action, MobileIcon: () => null};
});

import { createPresentationCache, navigateFromPresentationCache, type PresentationKey } from '../components/mobile/presentationCache';
import { getSourceMotion } from '../design/sourceMotionEvidence';
import {SourceRouteAction, SourceRouteTransition, useSourceRouteReady, useSourceRouteTransition} from '../components/mobile/SourceRouteTransition';
import {CircleAction} from '../components/mobile/CircleAction';
import {SourceAvatarMotion} from '../components/mobile/SourceAvatarMotion';
import {MobileHome} from '../features/home/MobileHome';
import {SourceRouteNode} from '../components/mobile/sourceRouteShared';
import {compileScenarioInput, loadScenarioRegistry} from '../scripts/mobile-remediation-evidence.mjs';

const roots = new Set<Root>();
beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.platform.OS = 'ios'; fixture.capture.mockReset(); fixture.pushes.length = 0;
  fixture.capture.mockImplementation(() => new Promise(() => {}));
});
afterEach(() => {act(() => roots.forEach(root => root.unmount())); roots.clear(); document.body.innerHTML = ''; vi.restoreAllMocks();});
async function mount(children: React.ReactNode) {
  const host = document.createElement('div'); document.body.append(host);
  const root = createRoot(host); roots.add(root);
  await act(async () => root.render(createElement(SourceRouteTransition, {currentPath: '/'}, children)));
  return host;
}
const motion = () => getSourceMotion('825:5828', 'ON_CLICK')!;
function Action({onPress}: {onPress: () => void}) {
  return createElement(SourceRouteAction, {motion: motion(), onPress, canonicalTarget: '/', children: (press: () => void, ready: boolean) => createElement('button', {onClick: press, 'data-ready': String(ready)}, 'route')});
}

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

test('cold layout readiness=false does not postpone the business callback', async () => {
  const order: string[] = [];
  const host = await mount(createElement(Action, {onPress: () => order.push('route')}));
  expect(host.querySelector('button')!.dataset.ready).toBe('false');
  act(() => {host.querySelector('button')!.click(); order.push('after-click');});
  expect(order).toEqual(['route', 'after-click']);
});

test('capture reject still navigates exactly once without retrying at click', async () => {
  fixture.capture.mockRejectedValue(new Error('controlled capture failure'));
  const onPress = vi.fn(); const host = await mount(createElement(Action, {onPress}));
  const captures = fixture.capture.mock.calls.length;
  await act(async () => host.querySelector('button')!.click());
  expect(onPress).toHaveBeenCalledTimes(1);
  expect(fixture.capture).toHaveBeenCalledTimes(captures);
});

test('the native transition hook falls back when the root has no presentation', async () => {
  const onPress = vi.fn();
  function Direct() {const navigate = useSourceRouteTransition(); return createElement('button', {onClick: () => navigate(motion(), onPress, '/')}, 'direct');}
  const host = await mount(createElement(Direct));
  act(() => host.querySelector('button')!.click());
  expect(onPress).toHaveBeenCalledTimes(1);
});

test('a cached root with missing shared layout falls back without delaying SMART navigation', async () => {
  fixture.capture.mockResolvedValueOnce({image: {}, dispose: vi.fn()}).mockResolvedValue(null);
  const order: string[] = [];
  function Direct() {const navigate = useSourceRouteTransition(); return createElement(SourceRouteNode, {sourceNodeId: '270:26290'}, createElement('button', {onClick: () => navigate(getSourceMotion('188:16337', 'ON_CLICK')!, () => order.push('route'), '/chatbot')}, 'direct'));}
  const host = await mount(createElement(Direct));
  act(() => {host.querySelector('button')!.click(); order.push('after-click');});
  expect(order).toEqual(['route', 'after-click']);
});

test('business exceptions escape once instead of being retried as decoration failures', async () => {
  fixture.capture.mockResolvedValue({image: {}, dispose: vi.fn()});
  let navigate!: ReturnType<typeof useSourceRouteTransition>;
  const business = vi.fn(() => {throw new Error('business failure');});
  function Probe() {navigate = useSourceRouteTransition(); return null;}
  await mount(createElement(Probe));
  act(() => expect(() => navigate(motion(), business, '/')).toThrow('business failure'));
  expect(business).toHaveBeenCalledTimes(1);
});

test.each([false, true])('business disabled=%s remains independent of decoration readiness', async disabled => {
  const onPress = vi.fn();
  const host = await mount(createElement(CircleAction, {accessibilityLabel: 'route', icon: 'settings', sourceMotion: motion(), onPress, disabled}));
  act(() => (host.querySelector('[role="button"]') as HTMLElement).click());
  expect(onPress).toHaveBeenCalledTimes(disabled ? 0 : 1);
});

test('a busy business control cannot submit again on a second click', async () => {
  const request = vi.fn();
  function Busy() {const [busy, setBusy] = useState(false); return createElement(CircleAction, {accessibilityLabel: 'submit', icon: 'settings', sourceMotion: motion(), disabled: busy, onPress: () => {setBusy(true); request();}});}
  const host = await mount(createElement(Busy));
  act(() => (host.querySelector('[role="button"]') as HTMLElement).click());
  act(() => (host.querySelector('[role="button"]') as HTMLElement).click());
  expect(request).toHaveBeenCalledTimes(1);
});

test('avatar navigation is not disabled by missing decoration', async () => {
  const onNavigateHome = vi.fn();
  const host = await mount(createElement(SourceAvatarMotion, {sourceNodeId: '825:6080', interactive: true, onNavigateHome}));
  const button = host.querySelector('[role="button"]')!;
  expect(button.getAttribute('aria-disabled')).not.toBe('true');
  act(() => button.dispatchEvent(new PointerEvent('pointerenter', {pointerType: 'mouse'})));
  expect(onNavigateHome).toHaveBeenCalledTimes(1);
});

test.each(['home-mibo-avatar', 'home-mibo-open'])('real Home %s navigates while decoration is unready', async testID => {
  function ColdHome() {const ready = useSourceRouteReady(); return createElement('div', {'data-ready': String(ready)}, createElement(MobileHome));}
  const host = await mount(createElement(ColdHome));
  expect(host.querySelector('[data-ready]')!.getAttribute('data-ready')).toBe('false');
  act(() => (host.querySelector(`[data-testid="${testID}"]`) as HTMLElement).click());
  expect(fixture.pushes).toEqual(['/chatbot']);
});

test('atomic navigation actions cannot certify the complete cold/failure/busy scenario', () => {
  const scenario = loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'navigation-click');
  expect(compileScenarioInput({scenario, appId: 'cn.elliotttzhang.intellideploy', platform: 'ios'})).toMatchObject({status: 'NOT_RUN', commands: [], flow: null});
});
