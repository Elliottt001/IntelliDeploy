import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test } from 'vitest';

import type { FigmaTreeNode } from '../components/mobile/FigmaTree';
import { compileNativeGroupScene, composeCompiledNativeScene } from '../components/mobile/glass/compiledNativeScene';
import { renderNativeGroupScene } from '../components/mobile/glass/nativeGroupScene';

const require = createRequire(import.meta.url);

test('compiled scene matches the legacy oracle byte for byte with two ordered backdrops', async () => {
  const init = require('canvaskit-wasm/bin/full/canvaskit.js');
  const ck = await init({ locateFile: (file: string) => require.resolve(`canvaskit-wasm/bin/full/${file}`) });
  const { JsiSkApi } = require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia');
  const sk = JsiSkApi(ck);
  const width = 36, height = 24;
  const makeInput = (color: string) => {
    const surface = sk.Surface.Make(width, height)!;
    surface.getCanvas().clear(sk.Color(color));
    surface.flush();
    const image = surface.makeImageSnapshot();
    surface.dispose();
    return image;
  };
  const first = makeInput('#ff0000'), second = makeInput('#0000ff');
  const node: FigmaTreeNode = {
    sourceNodeId: 'compiled:root', size: { x: width, y: height },
    transform: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0 },
    opacity: 1, visible: true, clipsContent: true, cornerRadius: 3,
    mask: false, booleanOperation: false, maskPaths: [],
    effects: [{ type: 'DROP_SHADOW', radius: 2, offset: { x: 1, y: 1 }, color: '#000000', opacity: .3 }],
    geometry: [{ sourceNodeId: '900:2', path: 'M4 4 H32 V20 H4 Z', fill: '#00ff00', opacity: .8, stroke: '#ffffff', strokeWidth: 1 }],
    children: [],
  };
  const backdrops = [
    { image: first, x: 0, y: 0, width, height },
    { image: second, x: 18, y: 0, width: 18, height },
  ];
  const legacy = renderNativeGroupScene(sk, node, { width, height, dpr: 2, backdrops });
  const compiled = compileNativeGroupScene(sk, node, { width, height, dpr: 2 });
  const next = composeCompiledNativeScene(compiled.program, backdrops);
  const info = { width: legacy.width(), height: legacy.height(), colorType: 4, alphaType: 3 };
  expect(Array.from(next.readPixels(0, 0, info)!)).toEqual(Array.from(legacy.readPixels(0, 0, info)!));
  next.dispose(); legacy.dispose(); compiled.dispose(); first.dispose(); second.dispose();
});

test('compiled program is method-free and contains no React values or mutable wrapper classes', async () => {
  const init = require('canvaskit-wasm/bin/full/canvaskit.js');
  const ck = await init({ locateFile: (file: string) => require.resolve(`canvaskit-wasm/bin/full/${file}`) });
  const { JsiSkApi } = require('@shopify/react-native-skia/lib/commonjs/skia/web/JsiSkia');
  const sk = JsiSkApi(ck);
  const node: FigmaTreeNode = { sourceNodeId: 'empty', size: { x: 1, y: 1 }, transform: { m00: 1, m01: 0, m02: 0, m10: 0, m11: 1, m12: 0 }, opacity: 1, visible: true, clipsContent: false, mask: false, booleanOperation: false, maskPaths: [], effects: [], geometry: [], children: [] };
  const compiled = compileNativeGroupScene(sk, node, { width: 1, height: 1, dpr: 1 });
  expect(Object.values(compiled.program).some(value => typeof value === 'function')).toBe(false);
  expect(JSON.stringify(compiled.program)).toContain('"sourceNodeId":"empty"');
  compiled.dispose();
});

test('NativeFigmaScene render delegates composition to the native scene controller', () => {
  const source = readFileSync(resolve(process.cwd(), 'components/mobile/NativeFigmaScene.native.tsx'), 'utf8');
  expect(source).not.toContain('renderNativeGroupScene');
  expect(source).not.toMatch(/useMemo\(\(\)\s*=>\s*\{[^}]*Surface\.Make/s);
  expect(source).toContain('createNativeSceneController');
  expect(source).toContain('controller.update');
});

test('UI composition does not write JS-only module metric bindings', () => {
  const source = readFileSync(resolve(process.cwd(), 'components/mobile/glass/nativeGroupScene.ts'), 'utf8');
  expect(source).toContain("typeof _WORKLET==='undefined'||!_WORKLET");
  expect(source).toContain('const surface=()=>{const s=sk.Surface.Make(W,H)');
  expect(source).not.toContain('sk.Surface.MakeOffscreen(W,H)');
  expect(source).not.toContain('some(containsGlass)');
});

test('native glass field helpers are serializable into the UI worklet', () => {
  const source = readFileSync(resolve(process.cwd(), 'components/mobile/glass/sourceGlassModel.ts'), 'utf8');
  expect(source).toContain("const clamp=(v:number)=>{'worklet';");
});

test('native GPU composition retains its output surface until the controller releases the image', () => {
  const compiled = readFileSync(resolve(process.cwd(), 'components/mobile/glass/compiledNativeScene.native.ts'), 'utf8');
  const controller = readFileSync(resolve(process.cwd(), 'components/mobile/glass/nativeSceneController.native.ts'), 'utf8');
  expect(compiled).toContain('NativeSceneComposition');
  expect(compiled).toContain('outputSurface');
  expect(controller).toContain('surface: SharedValue<SkSurface | null>');
  expect(controller).toContain('surface.value = next.surface');
  expect(controller).toContain('previousSurface?.dispose()');
});
