// @vitest-environment happy-dom
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import path from 'node:path';
import { act, createElement, type PropsWithChildren } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const { state, useFonts } = vi.hoisted(() => {
  const state = { critical: [true] as [boolean, Error?], page: [false] as [boolean, Error?], route: 'index' };
  return { state, useFonts: vi.fn((assets: Record<string, unknown>) =>
    'AlibabaPuHuiTiMedium' in assets && Object.keys(assets).length === 1 ? state.page : state.critical) };
});
const nodeRequire = createRequire(path.resolve('tests/mobileFonts.test.ts'));
const previousTtfLoader = nodeRequire.extensions['.ttf'];
vi.mock('expo-font', () => ({ useFonts }));
vi.mock('expo-linking', () => ({ useLinkingURL: () => null }));
vi.mock('expo-router', () => {
  const Stack = ({ screenLayout }: { screenLayout: (args: { route: {name: string}; children: React.ReactNode }) => React.ReactNode }) =>
    screenLayout({ route: { name: state.route }, children: createElement('p', null, '准备就绪 · 𠮷🙂') });
  return { Stack: Object.assign(Stack, { Screen: () => null, Protected: () => null }), usePathname: () => '/', useRouter: () => ({replace: vi.fn()}) };
});
vi.mock('react-native', () => ({ ActivityIndicator: () => createElement('span', null, 'loading'), Platform: { OS: 'web', select: (values: Record<string, string>) => values.web ?? values.default }, View: ({children}: PropsWithChildren) => createElement('div', null, children) }));
vi.mock('../components/mobile/SourceRouteTransition', () => ({ SourceRouteTransition: ({children}: PropsWithChildren) => children }));
vi.mock('../services/api', () => ({ authAPI: { getToken: async () => 'test-session', subscribe: () => () => {} } }));

let host: HTMLDivElement;
let root: ReturnType<typeof createRoot>;
beforeEach(() => {
  Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
  state.critical = [true]; state.page = [false]; state.route = 'index';
  useFonts.mockClear();
  nodeRequire.extensions['.ttf'] = (module, filename) => { module.exports = `../assets/fonts/${path.basename(filename)}`; };
  host = document.createElement('div'); root = createRoot(host);
});
afterEach(() => {
  act(() => root.unmount());
  if (previousTtfLoader) nodeRequire.extensions['.ttf'] = previousTtfLoader;
  else delete nodeRequire.extensions['.ttf'];
});
async function render() {
  const {default: RootLayout} = await import('../app/_layout');
  await act(async () => root.render(createElement(RootLayout)));
}

test('home starts with the exact previously tracked login and shared faces, without loading the Mibo face', async () => {
  state.critical = [false];
  await render();
  expect(host.textContent).toBe('loading');
  state.critical = [true];
  await render();
  expect(host.textContent).toBe('准备就绪 · 𠮷🙂');
  const expected = {
    ZiTiQuanWeiJunHei: 'ZiTiQuanWeiJunHei-W3.ttf',
    AlibabaPuHuiTiLight: 'AlibabaPuHuiTi-3-45-Light.ttf',
    AlibabaPuHuiTiRegular: 'AlibabaPuHuiTi-3-55-Regular.ttf',
    AlibabaPuHuiTiRegularL3: 'AlibabaPuHuiTi-3-55-RegularL3.ttf',
    AlibabaPuHuiTiSemiBold: 'AlibabaPuHuiTi-3-75-SemiBold.ttf',
    AlibabaPuHuiTiBold: 'AlibabaPuHuiTi-3-85-Bold.ttf',
  };
  for (const [assets] of useFonts.mock.calls) expect(assets).toEqual(Object.fromEntries(Object.entries(expected).map(([family,file]) => [family, `../assets/fonts/${file}`])));
  for (const file of [...Object.values(expected), 'Alibaba_PuHuiTi_2.0_65_Medium_65_Medium.ttf']) {
    expect(() => execFileSync('git', ['ls-files', '--error-unmatch', `frontend/assets/fonts/${file}`], {cwd: path.resolve('..'), stdio: 'pipe'})).not.toThrow();
  }
  expect(execFileSync('git', ['ls-files', 'assets/fonts/PingFang*'], {cwd: path.resolve('.'), encoding: 'utf8'})).toBe('');
});

test.each(['chatbot', 'app-detail/[id]'])('%s waits for its private face before revealing text', async (route) => {
  state.route = route;
  await render();
  expect(host.textContent).toBe('loading');
  expect(useFonts).toHaveBeenCalledWith({AlibabaPuHuiTiMedium: '../assets/fonts/Alibaba_PuHuiTi_2.0_65_Medium_65_Medium.ttf'});
  state.page = [true];
  await render();
  expect(host.textContent).toBe('准备就绪 · 𠮷🙂');
});

test.each(['critical', 'page'] as const)('%s font failure does not trap text behind the loading gate', async (group) => {
  if (group === 'page') state.route = 'chatbot';
  state[group] = [false, new Error('fixture decode failure')];
  await render();
  expect(host.textContent).toBe('准备就绪 · 𠮷🙂');
});
