// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { compileScenarioInput, loadScenarioRegistry } from '../scripts/mobile-remediation-evidence.mjs';

test.each(['android', 'ios'])('native probe on %s cannot fall back to generic home actions', (platform) => {
  const scenario = loadScenarioRegistry().scenarios.find((row: {name: string}) => row.name === 'native-probe');
  const input = compileScenarioInput({scenario, appId: 'example.offline', platform});
  expect(input).toMatchObject({status: 'NOT_RUN', flow: null, commands: []});
});

const native = vi.hoisted(() => ({
  appState: 'active',
  appStateListeners: new Set<(state: string) => void>(),
  compileCount: 0,
  live: { appState: 'active', layers: [] as any[] },
  invalidation: {
    begin: vi.fn(() => vi.fn()),
    contentCommitted: vi.fn(),
  },
  reduceTransparency: false,
}));

vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {
    ...web,
    AccessibilityInfo: {
      addEventListener: () => ({ remove() {} }),
      isReduceTransparencyEnabled: async () => native.reduceTransparency,
    },
    AppState: {
      currentState: native.appState,
      addEventListener: (_event: string, listener: (state: string) => void) => {
        native.appStateListeners.add(listener);
        return { remove: () => native.appStateListeners.delete(listener) };
      },
    },
    Platform: { OS: 'ios', select: (values: Record<string, unknown>) => values.ios ?? values.default },
  };
});
vi.mock('@shopify/react-native-skia', () => ({
  Canvas: ({ children, style }: any) => createElement('div', { 'data-testid': 'focus-canvas', style }, children),
  ImageShader: ({ image }: any) => createElement('span', { 'data-image-id': image?.id }),
  RoundedRect: ({ children, height, r, width }: any) => createElement('div', {
    'data-height': height,
    'data-radius': r,
    'data-testid': 'focus-geometry',
    'data-width': width,
  }, children),
  Shader: ({ children, uniforms }: any) => createElement('span', {
    'data-revision': uniforms?.revision,
    'data-testid': 'focus-shader',
  }, children),
  Skia: {
    RuntimeEffect: {
      Make: () => {
        native.compileCount += 1;
        return { id: 'compiled-focus-effect' };
      },
    },
  },
}));
vi.mock('../components/mobile/glass/LiveGlassBackdrop.native', () => ({
  LiveGlassBackdrop: ({ children, underlay }: any) => createElement('div', null, underlay, children),
  useLiveGlassBackdrop: () => native.live,
}));
vi.mock('../components/mobile/glass/BackdropCaptureProvider.native', () => ({
  BackdropCaptureProvider: ({ children }: any) => children,
}));
vi.mock('../components/mobile/glass/useBackdropInvalidation.native', () => ({
  useBackdropInvalidation: () => native.invalidation,
}));

import { FocusMaterial } from '../components/mobile/materials/FocusMaterial.native';
import { resolveFocusMaterialPolicy } from '../components/mobile/materials/platformMaterialPolicy.native';
import { dynamicFocusMaterialRecipe } from '../design/runtime/materialRecipes';
import FocusMaterialFixture from '../e2e/component-fixture-app/focus-material.native';

const roots = new Set<Root>();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  native.appState = 'active';
  native.appStateListeners.clear();
  native.compileCount = 0;
  native.live = { appState: 'active', layers: [] };
  native.invalidation.begin.mockClear();
  native.invalidation.contentCommitted.mockClear();
  native.reduceTransparency = false;
});

afterEach(() => {
  vi.useRealTimers();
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
  return { host, root };
}

function layer(id: string, imageId: string) {
  const loan = { release: vi.fn(), borrow: vi.fn() };
  loan.borrow.mockReturnValue(loan);
  return {
    id,
    image: { id: imageId, height: () => 96, width: () => 240 },
    root: {},
    borrow: vi.fn(() => loan),
    loan,
  };
}

test('moving local input updates uniforms without recompiling or sampling the owner', async () => {
  const owner = layer('focus-owner', 'self-image');
  const first = layer('focus-target', 'moving-text-1');
  native.live = { appState: 'active', layers: [owner, first] };
  const diagnostics = vi.fn();
  const { host, root } = mount(createElement(FocusMaterial, {
    height: 96,
    onDiagnostic: diagnostics,
    ownerId: 'focus-owner',
    recipe: dynamicFocusMaterialRecipe,
    targetId: 'focus-target',
    width: 240,
  }));
  await act(async () => undefined);

  expect(host.querySelector('[data-image-id="moving-text-1"]')).not.toBeNull();
  expect(host.querySelector('[data-image-id="self-image"]')).toBeNull();
  expect(host.querySelector('[data-testid="focus-geometry"]')).toMatchObject({
    dataset: expect.objectContaining({ height: '96', radius: '55.072464', width: '240' }),
  });
  expect(native.compileCount).toBe(1);

  const second = layer('focus-target', 'moving-text-2');
  native.live = { appState: 'active', layers: [owner, second] };
  act(() => root.render(createElement(FocusMaterial, {
    height: 96,
    onDiagnostic: diagnostics,
    ownerId: 'focus-owner',
    recipe: dynamicFocusMaterialRecipe,
    targetId: 'focus-target',
    width: 240,
  })));
  await act(async () => undefined);

  expect(host.querySelector('[data-image-id="moving-text-2"]')).not.toBeNull();
  expect(host.querySelector('[data-image-id="moving-text-1"]')).toBeNull();
  expect(native.compileCount).toBe(1);
  expect(first.loan.release).toHaveBeenCalledTimes(1);
  expect(diagnostics).toHaveBeenCalledTimes(1);
});

test('backgrounding releases the input loan and renders a bounded fallback', async () => {
  const target = layer('focus-target', 'active-image');
  native.live = { appState: 'active', layers: [target] };
  const { host } = mount(createElement(FocusMaterial, {
    height: 96,
    ownerId: 'focus-owner',
    recipe: dynamicFocusMaterialRecipe,
    targetId: 'focus-target',
    width: 240,
  }));
  await act(async () => undefined);

  act(() => native.appStateListeners.forEach((listener) => listener('background')));

  expect(target.loan.release).toHaveBeenCalledTimes(1);
  expect(host.querySelector('[data-testid="focus-canvas"]')).toBeNull();
  expect(host.querySelector('[data-testid="focus-material-fallback"]')).not.toBeNull();
});

test('capture layers without a safe image loan render fallback instead of sampling', async () => {
  native.live = {
    appState: 'active',
    layers: [{
      id: 'focus-target',
      image: { id: 'unleased-image', height: () => 96, width: () => 240 },
      root: {},
    }],
  };
  const diagnostics = vi.fn();
  const { host } = mount(createElement(FocusMaterial, {
    height: 96,
    onDiagnostic: diagnostics,
    ownerId: 'focus-owner',
    recipe: dynamicFocusMaterialRecipe,
    targetId: 'focus-target',
    width: 240,
  }));
  await act(async () => undefined);

  expect(host.querySelector('[data-image-id="unleased-image"]')).toBeNull();
  expect(host.querySelector('[data-testid="focus-material-fallback"]')).not.toBeNull();
  expect(native.compileCount).toBe(0);
  expect(diagnostics).toHaveBeenCalledWith(expect.objectContaining({
    mode: 'fallback',
    reason: 'safe-input-lease-unavailable',
    targetAvailable: true,
  }));
});

test('fixture invalidates content revisions and releases continuous capture when frozen', async () => {
  vi.useFakeTimers();
  const releaseMotion = vi.fn();
  native.invalidation.begin.mockReturnValue(releaseMotion);
  const { host } = mount(createElement(FocusMaterialFixture));
  await act(async () => undefined);

  expect(native.invalidation.contentCommitted).toHaveBeenCalledTimes(1);
  expect(native.invalidation.begin).toHaveBeenCalledWith('motion');

  await act(async () => vi.advanceTimersByTime(900));
  expect(native.invalidation.contentCommitted).toHaveBeenCalledTimes(2);

  act(() => {
    host.querySelector('[data-testid="focus-material-motion"]')?.dispatchEvent(
      new MouseEvent('click', { bubbles: true }),
    );
  });
  expect(releaseMotion).toHaveBeenCalledTimes(1);
});

test('platform policy distinguishes iOS, Android, reduced transparency, and missing input', () => {
  expect(resolveFocusMaterialPolicy({
    inputAvailable: true, leaseAvailable: true, platform: 'ios', reduceTransparency: false, skiaAvailable: true,
  })).toMatchObject({ mode: 'dynamic', platform: 'ios', dispersion: 0.31, refraction: 0.74 });
  expect(resolveFocusMaterialPolicy({
    inputAvailable: true, leaseAvailable: true, platform: 'android', reduceTransparency: false, skiaAvailable: true,
  })).toMatchObject({ mode: 'dynamic', platform: 'android', dispersion: 0.18, refraction: 0.62 });
  expect(resolveFocusMaterialPolicy({
    inputAvailable: true, leaseAvailable: true, platform: 'ios', reduceTransparency: true, skiaAvailable: true,
  })).toMatchObject({ mode: 'fallback', reason: 'reduced-transparency' });
  expect(resolveFocusMaterialPolicy({
    inputAvailable: false, leaseAvailable: false, platform: 'android', reduceTransparency: false, skiaAvailable: true,
  })).toMatchObject({ mode: 'fallback', reason: 'input-unavailable' });
  expect(resolveFocusMaterialPolicy({
    inputAvailable: true, leaseAvailable: false, platform: 'ios', reduceTransparency: false, skiaAvailable: true,
  })).toMatchObject({ mode: 'fallback', reason: 'safe-input-lease-unavailable' });
});

test('a target retired before loan acquisition is never submitted to the canvas', async () => {
  const target = layer('focus-target', 'retired-image');
  target.borrow.mockImplementation(() => { throw new Error('Capture image loan is released'); });
  native.live = { appState: 'active', layers: [target] };
  const { host } = mount(createElement(FocusMaterial, {
    height: 96,
    ownerId: 'focus-owner',
    recipe: dynamicFocusMaterialRecipe,
    targetId: 'focus-target',
    width: 240,
  }));
  await act(async () => undefined);
  expect(target.borrow).toHaveBeenCalledTimes(1);
  expect(host.querySelector('[data-testid="focus-canvas"]')).toBeNull();
  expect(host.querySelector('[data-testid="focus-material-fallback"]')).not.toBeNull();
});
