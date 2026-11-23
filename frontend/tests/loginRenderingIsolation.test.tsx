// @vitest-environment happy-dom
import { act, createElement, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  exchange: vi.fn(),
  heroRenders: 0,
  push: vi.fn(),
  replace: vi.fn(),
  setToken: vi.fn(),
}));

vi.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, style }: any) => createElement('div', { style }, children),
}));
vi.mock('expo-router', () => {
  const Stack = () => null;
  Stack.Screen = () => null;
  return {
    Stack,
    useLocalSearchParams: () => ({}),
    useRouter: () => ({ push: fixture.push, replace: fixture.replace }),
  };
});
vi.mock('expo-status-bar', () => ({ StatusBar: () => null }));
vi.mock('nativewind', () => ({ cssInterop: () => undefined }));
vi.mock('react-native-safe-area-context', () => ({
  useSafeAreaInsets: () => ({ bottom: 12, left: 0, right: 0, top: 44 }),
}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  const clean = ({ children, className: _className, pointerEvents, testID, ...props }: any) =>
    createElement('div', { ...props, 'data-pointer-events': pointerEvents, 'data-testid': testID }, children);
  return {
    ...web,
    Alert: { alert: vi.fn() },
    Image: ({ testID }: any) => createElement('span', { 'data-testid': testID }),
    KeyboardAvoidingView: ({ behavior, children, testID, ...props }: any) =>
      createElement('div', { ...props, 'data-behavior': behavior, 'data-testid': testID ?? 'login-keyboard-boundary' }, children),
    Platform: {
      OS: 'ios',
      select: (values: Record<string, unknown>) => values.ios ?? values.default,
    },
    ScrollView: ({ bounces: _bounces, children, contentContainerStyle: _style, keyboardShouldPersistTaps, ...props }: any) =>
      createElement('div', { ...props, 'data-keyboard-taps': keyboardShouldPersistTaps }, children),
    TextInput: ({ onChangeText, testID, value, ...props }: any) => createElement('input', {
      ...props,
      'data-testid': testID,
      onInput: (event: InputEvent) => onChangeText((event.target as HTMLInputElement).value),
      value,
    }),
    useWindowDimensions: () => ({ fontScale: 1, height: 812, scale: 3, width: 375 }),
    View: clean,
  };
});
vi.mock('react-native-svg', () => ({
  Rect: () => null,
  SvgXml: ({ testID }: any) => createElement('span', { 'data-testid': testID }),
  default: ({ children, pointerEvents, testID, ...props }: any) => createElement('svg', {
    ...props,
    'data-pointer-events': pointerEvents,
    'data-testid': testID,
  }, children),
}));
vi.mock('../components/mobile/FigmaGeometry', () => ({ FigmaGeometry: () => null }));
vi.mock('../components/mobile/FigmaTree', () => ({
  FigmaTree: ({ testID }: any) => {
    if (testID === 'login-source-hero') fixture.heroRenders += 1;
    return createElement('span', { 'data-testid': testID });
  },
}));
vi.mock('../components/mobile/FigmaText', () => ({
  FigmaText: () => createElement('span'),
}));
vi.mock('../components/mobile/BrandHeader', () => ({
  BrandHeader: ({ action }: any) => createElement('div', null, action),
}));
vi.mock('../components/mobile/MobileBackdrop', () => ({ MobileBackdrop: () => null }));
vi.mock('../design/generated/mobileAssetManifest', () => ({
  mobileAssets: {
    '119:76721:0': { source: 1 },
    '119:76724:1': { source: 2 },
    '119:76727:2': { source: 3 },
  },
}));
vi.mock('../screens/login/generated/loginSvgAssets', () => ({
  atmosphereXml: '', catXml: '', layersXml: '', logoXml: '', purpleGlowXml: '', rippleXml: '',
  settingsXml: '', socialCircleXml: '', wordMarkXml: '',
}));
vi.mock('../services/api', () => ({
  authAPI: {
    exchange: (...args: unknown[]) => fixture.exchange(...args),
    setToken: (...args: unknown[]) => fixture.setToken(...args),
  },
}));

import LoginScreen from '../screens/login/LoginScreen';

const roots = new Set<Root>();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.exchange.mockReset();
  fixture.heroRenders = 0;
  fixture.push.mockReset();
  fixture.replace.mockReset();
  fixture.setToken.mockReset();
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

function input(element: HTMLInputElement, value: string) {
  element.value = value;
  element.dispatchEvent(new InputEvent('input', { bubbles: true }));
}

test('one hundred controlled characters do not recommit the static login hero', () => {
  const host = mount(createElement(LoginScreen));
  const account = host.querySelector('[data-testid="login-account"]') as HTMLInputElement;
  const staticLayer = host.querySelector('[data-testid="login-static-layer"]');

  for (let length = 1; length <= 100; length += 1) {
    act(() => input(account, '用'.repeat(length)));
  }

  expect(account.value).toHaveLength(100);
  expect(fixture.heroRenders).toBe(1);
  expect(host.querySelector('[data-testid="login-static-layer"]')).toBe(staticLayer);
});

test('privacy remains clickable and a rejected login exposes the server error', async () => {
  fixture.exchange.mockRejectedValue({ response: { data: { detail: '账号或密码错误' } } });
  const host = mount(createElement(LoginScreen));

  act(() => (host.querySelector('[data-testid="login-privacy-link"]') as HTMLElement).click());
  expect(fixture.push).toHaveBeenCalledWith('/privacy');

  act(() => input(host.querySelector('[data-testid="login-account"]') as HTMLInputElement, 'owner@example.com'));
  act(() => input(host.querySelector('[data-testid="login-password"]') as HTMLInputElement, 'invalid-password'));
  act(() => (host.querySelector('[data-testid="login-privacy"]') as HTMLElement).click());
  await act(async () => (host.querySelector('[data-testid="login-submit"]') as HTMLElement).click());

  expect(fixture.exchange).toHaveBeenCalledWith('owner@example.com', 'invalid-password');
  expect(host.querySelector('[data-testid="login-error"]')?.textContent).toBe('账号或密码错误');
});

test('keyboard boundary and static art remain touch-safe', () => {
  const host = mount(createElement(LoginScreen));
  expect(host.querySelector('[data-testid="login-keyboard-boundary"]')?.getAttribute('data-behavior')).toBe('padding');
  expect(host.querySelector('[data-keyboard-taps="handled"]')).not.toBeNull();
  for (const id of ['login-static-backdrop', 'login-static-hero', 'login-static-glow']) {
    expect(host.querySelector(`[data-testid="${id}"]`)?.getAttribute('data-pointer-events')).toBe('none');
  }
});
