// @vitest-environment happy-dom
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const fixture = vi.hoisted(() => ({
  nativeLayerRenders: 0,
  sourceCompositions: 0,
}));

vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {
    ...web,
    Platform: {
      OS: 'ios',
      select: (options: Record<string, unknown>) => options.ios ?? options.default,
    },
  };
});
vi.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, colors, style, testID }: any) => {
    fixture.nativeLayerRenders += 1;
    const flattenedStyle = Array.isArray(style)
      ? Object.assign({}, ...style.filter(Boolean))
      : style;
    return createElement(
      'div',
      {
        'data-colors': JSON.stringify(colors),
        'data-testid': testID ?? 'material-layer',
        style: flattenedStyle,
      },
      children,
    );
  },
}));
vi.mock('react-native-svg', () => ({
  default: ({ children }: any) => createElement('svg', null, children),
  Path: () => null,
}));
vi.mock('../components/mobile/glass/SourceGlassSurface', () => ({
  SourceGlassSurface: () => {
    fixture.sourceCompositions += 1;
    return null;
  },
  sourceSurfacePaintStyle: () => undefined,
}));
vi.mock('../components/mobile/SourceAnimatedControl', () => ({
  SourceAnimatedControl: () => null,
}));
vi.mock('../components/mobile/SourceRouteTransition', () => ({
  SourceRouteAction: ({ children, onPress }: any) => children(onPress),
}));

import { CircleAction } from '../components/mobile/CircleAction';
import { glassEvidence } from '../design/glassEvidence';
import { sourceShellNode } from '../components/mobile/glass/sourceShellNode';

const roots = new Set<Root>();

beforeEach(() => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  fixture.nativeLayerRenders = 0;
  fixture.sourceCompositions = 0;
});

afterEach(() => {
  act(() => roots.forEach((root) => root.unmount()));
  roots.clear();
  document.body.innerHTML = '';
});

function mount(node: React.ReactNode) {
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  roots.add(root);
  act(() => root.render(node));
  return host;
}

test('an unrelated parent update does not recompose the ordinary circle material', () => {
  function Harness() {
    const [background, setBackground] = useState('#112233');
    return createElement(
      'div',
      { style: { backgroundColor: background } },
      createElement('button', { onClick: () => setBackground('#AA3366') }, 'move background'),
      createElement(CircleAction, {
        accessibilityLabel: 'settings',
        icon: 'settings',
        onPress: () => undefined,
        testID: 'material-action',
      }),
    );
  }

  const host = mount(createElement(Harness));
  const initialCompositions = fixture.sourceCompositions;
  const initialLayer = host.querySelector('[data-testid="material-layer"]');
  act(() => (host.querySelector('button') as HTMLButtonElement).click());

  expect(initialCompositions).toBe(0);
  expect(fixture.sourceCompositions).toBe(0);
  expect(fixture.nativeLayerRenders).toBe(2);
  expect(host.querySelector('[data-testid="material-layer"]')).toBe(initialLayer);
  expect((host.firstElementChild as HTMLElement).style.backgroundColor).toBe('#AA3366');
});

test('disabled primary material remains visibly disabled and cannot submit', () => {
  const onPress = vi.fn();
  const host = mount(createElement(CircleAction, {
    accessibilityLabel: 'send',
    disabled: true,
    icon: 'send',
    onPress,
    testID: 'disabled-primary',
    variant: 'primary',
  }));
  const action = host.querySelector('[data-testid="disabled-primary"]') as HTMLElement;

  act(() => action.click());

  expect(action.getAttribute('aria-disabled')).toBe('true');
  expect(getComputedStyle(action).opacity).toBe('0.45');
  expect(onPress).not.toHaveBeenCalled();
});

test('glass and primary circles keep independent alpha, radius, and dp geometry', () => {
  const host = mount(createElement(
    'div',
    null,
    createElement(CircleAction, {
      accessibilityLabel: 'back', icon: 'back', onPress: () => undefined, testID: 'glass-action',
    }),
    createElement(CircleAction, {
      accessibilityLabel: 'send', icon: 'send', onPress: () => undefined, testID: 'primary-action', variant: 'primary',
    }),
  ));
  const layers = Array.from(host.querySelectorAll('[data-testid="material-layer"]')) as HTMLElement[];

  expect(layers).toHaveLength(2);
  expect(layers[0].style.backgroundColor).toBe('rgba(255, 255, 255, 0.20)');
  expect(layers[0].style.borderRadius).toBe('55.072464px');
  expect(layers[0].style.width).toBe('33.04348px');
  expect(layers[1].style.borderRadius).toBe('43.254723px');
  expect(layers[1].style.width).toBe('40px');
  expect(layers[0].dataset.colors).not.toBe(layers[1].dataset.colors);
});

test('the retained source glass oracle still builds authored shell geometry', () => {
  const sourceNodeId = '119:76672';
  const source = glassEvidence[sourceNodeId];
  expect(source).toBeDefined();

  const oracle = sourceShellNode(source!, sourceNodeId);

  expect(oracle.children[0]?.sourceNodeId).toBe(sourceNodeId);
  expect(oracle.children[0]?.geometry.length).toBeGreaterThan(0);
});
