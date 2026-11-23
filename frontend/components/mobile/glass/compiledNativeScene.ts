import type { Skia as SkiaApi, SkImage } from '@shopify/react-native-skia';

import type { FigmaTreeNode } from '../FigmaTree';
import { renderNativeGroupScene, type NativeGroupSceneOptions } from './nativeGroupScene';

export type NativeBackdrop = NativeGroupSceneOptions['backdrops'][number];

export type CompiledNativeSceneProgram = {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
  readonly node: FigmaTreeNode;
  readonly world?: NativeGroupSceneOptions['world'];
  readonly includeBackdrop?: boolean;
};

export type CompiledNativeGroupScene = {
  readonly program: CompiledNativeSceneProgram;
  dispose(): void;
};

const nativeApis = new WeakMap<CompiledNativeSceneProgram, typeof SkiaApi>();

export function compileNativeGroupScene(
  nativeApi: typeof SkiaApi,
  node: FigmaTreeNode,
  options: Omit<NativeGroupSceneOptions, 'backdrops'>,
): CompiledNativeGroupScene {
  const program: CompiledNativeSceneProgram = {
    width: options.width,
    height: options.height,
    dpr: options.dpr,
    node,
    world: options.world,
    includeBackdrop: options.includeBackdrop,
  };
  nativeApis.set(program, nativeApi);
  return { program, dispose: () => nativeApis.delete(program) };
}

export function composeCompiledNativeScene(
  program: CompiledNativeSceneProgram,
  backdrops: readonly NativeBackdrop[],
  surfaceBackend:NativeGroupSceneOptions['surfaceBackend']='raster',
): SkImage {
  const nativeApi = nativeApis.get(program);
  if (!nativeApi) throw new Error('Compiled native scene has been disposed');
  return renderNativeGroupScene(nativeApi, program.node, {
    width: program.width,
    height: program.height,
    dpr: program.dpr,
    world: program.world,
    includeBackdrop: program.includeBackdrop,
    backdrops,
    surfaceBackend,
  });
}
