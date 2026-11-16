import { Skia, type SkImage } from '@shopify/react-native-skia';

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
): SkImage {
  'worklet';
  return renderNativeGroupScene(Skia, program.node, {
    width: program.width,
    height: program.height,
    dpr: program.dpr,
    world: program.world,
    includeBackdrop: program.includeBackdrop,
    backdrops,
  });
}
