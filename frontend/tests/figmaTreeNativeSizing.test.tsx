/** @vitest-environment happy-dom */
import {act, createElement} from 'react';
import {createRoot} from 'react-dom/client';
import {expect, test, vi} from 'vitest';
import type {FigmaTreeNode} from '../components/mobile/FigmaTree';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
import {renderNativeGroupScene} from '../components/mobile/glass/nativeGroupScene';

(globalThis as typeof globalThis & {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

// Skia requires a native runtime. Expose only the scene's received viewport;
// the FigmaTree adapter and its sizing calculation are rendered unchanged.
vi.mock('react-native', async () => vi.importActual('react-native-web'));
vi.mock('../components/mobile/NativeFigmaScene.native', () => ({
  NativeFigmaScene: ({width, height, sourceHeight, testID}: {width: number; height: number; sourceHeight?: number; testID?: string}) =>
    createElement('div', {'data-testid': testID, 'data-width': width, 'data-height': height, 'data-source-height': sourceHeight}),
}));
import {FigmaTree} from '../components/mobile/FigmaTree.native';

// Original login hero 119:76623; a half-width viewport must halve its height.
const node: FigmaTreeNode = {
  sourceNodeId: '119:76623', size: {x: 339, y: 189.740463},
  transform: {m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0},
  opacity: 1, visible: true, clipsContent: false, mask: false, booleanOperation: false,
  maskPaths: [], effects: [], geometry: [], children: [],
};

test.each([
  {label: 'default source viewport', width: undefined, expectedWidth: 339, expectedHeight: 189.740463},
  {label: 'narrow viewport preserving aspect ratio', width: 169.5, expectedWidth: 169.5, expectedHeight: 94.8702315},
])('native FigmaTree renders $label', ({width, expectedWidth, expectedHeight}) => {
  const container = document.createElement('div');
  const root = createRoot(container);
  try {
    act(() => root.render(createElement(FigmaTree, {node, prefix: 'login-hero', testID: 'login-hero', width})));
    const viewport = container.querySelector('[data-testid="login-hero"]')!;
    expect((viewport.parentElement as HTMLElement).style.width).toBe(`${expectedWidth}px`);
    // RN Web serializes CSS lengths to six fractional digits.
    expect(parseFloat((viewport.parentElement as HTMLElement).style.height)).toBeCloseTo(expectedHeight, 5);
    expect(Number(viewport.getAttribute('data-width'))).toBe(339);
    expect(Number(viewport.getAttribute('data-height'))).toBeCloseTo(expectedHeight, 7);
    expect(Number(viewport.getAttribute('data-source-height'))).toBe(189.740463);
  } finally {
    act(() => root.unmount());
  }
});

test('native source viewport scales authored geometry on both axes in the CPU compositor', async () => {
  const require = createRequire(import.meta.url);
  const init = require('canvaskit-wasm/bin/full/canvaskit.js');
  const ck = await init({wasmBinary: readFileSync(require.resolve('canvaskit-wasm/bin/full/canvaskit.wasm'))});
  const {JsiSkApi} = require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia');
  const container = document.createElement('div'), root = createRoot(container);
  const artwork: FigmaTreeNode = {...node, geometry: [{sourceNodeId: '119:76623', path: 'M80 40 H120 V80 H80 Z', fill: '#00ff00', opacity: 1}]};
  try {
    act(() => root.render(createElement(FigmaTree, {node: artwork, prefix: 'login-hero', testID: 'login-hero', width: 169.5})));
    const viewport = container.querySelector('[data-testid="login-hero"]')!;
    const width = parseFloat((viewport.parentElement as HTMLElement).style.width);
    const height = Number(viewport.getAttribute('data-height'));
    expect(width).toBe(169.5);
    // Use the NativeFigmaScene source-coordinate contract with its measured
    // outer layout, then run the real CPU compositor on authored geometry.
    const image = renderNativeGroupScene(JsiSkApi(ck), artwork, {
      width, height, dpr: 1, backdrops: [],
      world: [width / Number(viewport.getAttribute('data-width')), 0, 0,
        height / Number(viewport.getAttribute('data-source-height')), 0, 0],
    });
    try {
      const rasterWidth = image.width(), rasterHeight = image.height();
      const pixels = image.readPixels(0, 0, {width: rasterWidth, height: rasterHeight, colorType: 4, alphaType: 3})!;
      const at = (x: number, y: number) => Array.from(pixels.slice((y * rasterWidth + x) * 4, (y * rasterWidth + x) * 4 + 4));
      expect(at(50, 30)).toEqual([0, 255, 0, 255]);
      expect(at(70, 30)).toEqual([0, 0, 0, 0]);
      expect(at(50, 50)).toEqual([0, 0, 0, 0]);
    } finally {
      image.dispose();
    }
  } finally {
    act(() => root.unmount());
  }
});
