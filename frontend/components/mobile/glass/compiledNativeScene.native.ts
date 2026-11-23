import { Skia, type SkImage, type SkSurface } from '@shopify/react-native-skia';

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

export type NativeSceneComposition = {
  image: SkImage;
  surface: SkSurface;
};

export function compileNativeGroupScene(
  _nativeApi: typeof Skia,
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
  return { program, dispose() {} };
}

export function composeCompiledNativeScene(
  program: CompiledNativeSceneProgram,
  backdrops: readonly NativeBackdrop[],
  surfaceBackend:NativeGroupSceneOptions['surfaceBackend']='raster',
): NativeSceneComposition {
  'worklet';
  const outputSurface = { value: null as SkSurface | null };
  const image = renderNativeGroupScene(Skia, program.node, {
    width: program.width,
    height: program.height,
    dpr: program.dpr,
    world: program.world,
    includeBackdrop: program.includeBackdrop,
    backdrops,
    outputSurface,
    surfaceBackend,
  });
  if (!outputSurface.value) {
    image.dispose();
    throw new Error('Native scene output surface was not retained');
  }
  return { image, surface: outputSurface.value };
}
