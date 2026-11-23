// @vitest-environment happy-dom
import { act, createElement, useEffect, useState, type ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  rasterSchedules: 0,
}));

vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {
    ...web,
    Platform: { OS: 'ios', select: (values: Record<string, unknown>) => values.ios ?? values.default },
  };
});
vi.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, style }: any) => createElement('div', { 'data-gradient': 'true', style }, children),
}));
vi.mock('../components/mobile/FigmaText', () => ({
  FigmaText: ({ testID }: any) => createElement('span', { 'data-testid': testID }),
}));
vi.mock('../components/mobile/CircleAction', () => ({
  MobileIcon: ({ name }: any) => createElement('span', { 'data-icon': name }),
}));
vi.mock('../components/mobile/NativeFigmaScene.native', () => ({
  NativeFigmaScene: () => {
    fixture.rasterSchedules += 1;
    return createElement('span', { 'data-testid': 'raster-scene' });
  },
}));
vi.mock('../components/mobile/glass/SourceGlassSurface', async () => {
  const native = await import('../components/mobile/glass/SourceGlassSurface.native');
  return {
    ...native,
    SourceGlassSurface: (props: Record<string, unknown>) => createElement(native.SourceGlassSurface, props),
  };
});

import { BottomNav } from '../components/mobile/BottomNav';
import { GlassCard } from '../components/mobile/GlassCard';
import {
  SourceGlassSurface,
  sourceSurfacePaintStyle,
} from '../components/mobile/glass/SourceGlassSurface.native';

const roots = new Set<Root>();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.rasterSchedules = 0;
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
  return { host, root };
}

test('ordinary card and navigation shells use recipes without raster scheduling', () => {
  const { host } = mount(createElement(
    'div',
    null,
    createElement(GlassCard, { testID: 'card' }, createElement('span', null, 'card content')),
    createElement(BottomNav, { active: 'home', onNavigate: () => undefined, testID: 'nav' }),
  ));

  expect(fixture.rasterSchedules).toBe(0);
  expect(host.querySelectorAll('[data-testid="raster-scene"]')).toHaveLength(0);

  const card = host.querySelector('[data-testid="card"]') as HTMLElement;
  const nav = host.querySelector('[data-testid="nav"]') as HTMLElement;
  const navBorder = host.querySelector('[data-testid="bottom-nav-shell-border"]') as HTMLElement;
  expect(card.style.backgroundColor).toBe('rgba(255, 255, 255, 0.65)');
  expect(card.style.borderWidth).toBe('1px');
  expect(nav.style.backgroundColor).toBe('rgba(255, 255, 255, 0.70)');
  expect(nav.style.borderWidth).toBe('0px');
  expect(navBorder.style.borderWidth).toBe('1.339601px');
});

test('an unmigrated source id retains the authored source renderer and paint suppression', () => {
  mount(createElement(SourceGlassSurface, { sourceNodeId: '845:3504' }));

  expect(fixture.rasterSchedules).toBe(1);
  expect(sourceSurfacePaintStyle('845:3504')).toEqual({
    backgroundColor: 'transparent',
    borderWidth: 0,
    shadowOpacity: 0,
  });
});

test('navigation remains interactive and card content does not remount on updates', () => {
  const navigations: string[] = [];
  let childMounts = 0;

  function StableChild({ value }: { value: number }) {
    useEffect(() => {
      childMounts += 1;
    }, []);
    return createElement('span', { 'data-testid': 'card-value' }, value);
  }

  function Harness() {
    const [active, setActive] = useState<'home' | 'store'>('home');
    const [value, setValue] = useState(1);
    return createElement(
      'div',
      null,
      createElement('button', { onClick: () => setValue(2) }, 'update'),
      createElement(GlassCard, null, createElement(StableChild, { value })),
      createElement(BottomNav, {
        active,
        onNavigate: (href: string) => {
          navigations.push(href);
          setActive('store');
        },
      }),
    );
  }

  const { host } = mount(createElement(Harness));
  const child = host.querySelector('[data-testid="card-value"]');
  const store = host.querySelector('[data-testid="bottom-nav-store"]') as HTMLElement;

  act(() => store.click());
  act(() => (host.querySelector('button') as HTMLButtonElement).click());

  expect(navigations).toEqual(['/store']);
  expect(host.querySelector('[data-testid="bottom-nav-store"] [data-gradient="true"]')).not.toBeNull();
  expect(host.querySelector('[data-testid="bottom-nav-home"] [data-gradient="true"]')).toBeNull();
  expect(host.querySelector('[data-testid="card-value"]')).toBe(child);
  expect(host.querySelector('[data-testid="card-value"]')?.textContent).toBe('2');
  expect(childMounts).toBe(1);
});
