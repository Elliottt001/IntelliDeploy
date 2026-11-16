import type { SkImage, SkSurface } from '@shopify/react-native-skia';
import { runOnJS, runOnUI, type SharedValue } from 'react-native-reanimated';

import {
  composeCompiledNativeScene,
  type CompiledNativeSceneProgram,
  type NativeBackdrop,
} from './compiledNativeScene';

type NativeSceneComposition = { image: SkImage; surface: SkSurface };

export type NativeSceneMetrics = {
  compositionMs: number;
  resources: { created: number; released: number; live: number };
};

export type NativeSceneController = {
  image: SharedValue<SkImage | null>;
  update(backdrops: readonly NativeBackdrop[], generation: number): void;
  dispose(): void;
};

const composeOnUI = (
  output: SharedValue<SkImage | null>,
  surface: SharedValue<SkSurface | null>,
  requestedGeneration: SharedValue<number>,
  publishedGeneration: SharedValue<number>,
  program: CompiledNativeSceneProgram,
  backdrops: readonly NativeBackdrop[],
  generation: number,
  onPublish?: (image: SkImage, metrics: NativeSceneMetrics) => void,
) => {
  'worklet';
  const started = performance.now();
  const next = composeCompiledNativeScene(program, backdrops) as unknown as NativeSceneComposition;
  if (generation < requestedGeneration.value) {
    next.image.dispose();
    next.surface.dispose();
    return;
  }
  const previous = output.value;
  const previousSurface = surface.value;
  output.value = next.image;
  surface.value = next.surface;
  publishedGeneration.value = generation;
  previous?.dispose();
  previousSurface?.dispose();
  if (onPublish) {
    const publication = next.image.makeNonTextureImage();
    runOnJS(onPublish)(publication, {
      compositionMs: performance.now() - started,
      resources: { created: 0, released: 0, live: 0 },
    });
  }
};

const disposeOnUI = (
  output: SharedValue<SkImage | null>,
  surface: SharedValue<SkSurface | null>,
  requestedGeneration: SharedValue<number>,
  generation: number,
) => {
  'worklet';
  requestedGeneration.value = generation;
  const previous = output.value;
  const previousSurface = surface.value;
  output.value = null;
  surface.value = null;
  previous?.dispose();
  previousSurface?.dispose();
};

export function createNativeSceneController({
  image,
  surface,
  requestedGeneration,
  publishedGeneration,
  program,
  onPublish,
}: {
  image: SharedValue<SkImage | null>;
  surface: SharedValue<SkSurface | null>;
  requestedGeneration: SharedValue<number>;
  publishedGeneration: SharedValue<number>;
  program: CompiledNativeSceneProgram;
  onPublish?: (image: SkImage, metrics: NativeSceneMetrics) => void;
}): NativeSceneController {
  let latestGeneration = 0;
  let disposed = false;
  return {
    image,
    update(backdrops, generation) {
      if (disposed) return;
      latestGeneration = Math.max(latestGeneration, generation);
      requestedGeneration.value = latestGeneration;
      runOnUI(composeOnUI)(
        image,
        surface,
        requestedGeneration,
        publishedGeneration,
        program,
        backdrops,
        generation,
        onPublish,
      );
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      latestGeneration += 1;
      requestedGeneration.value = latestGeneration;
      runOnUI(disposeOnUI)(image, surface, requestedGeneration, latestGeneration);
    },
  };
}
