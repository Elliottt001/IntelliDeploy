import type { SkImage } from '@shopify/react-native-skia';
import { runOnJS, runOnUI, type SharedValue } from 'react-native-reanimated';

import {
  composeCompiledNativeScene,
  type CompiledNativeSceneProgram,
  type NativeBackdrop,
} from './compiledNativeScene';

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
  requestedGeneration: SharedValue<number>,
  publishedGeneration: SharedValue<number>,
  program: CompiledNativeSceneProgram,
  backdrops: readonly NativeBackdrop[],
  generation: number,
  onPublish?: (image: SkImage, metrics: NativeSceneMetrics) => void,
) => {
  'worklet';
  const started = performance.now();
  const next = composeCompiledNativeScene(program, backdrops);
  if (generation < requestedGeneration.value) {
    next.dispose();
    return;
  }
  const previous = output.value;
  output.value = next;
  publishedGeneration.value = generation;
  previous?.dispose();
  if (onPublish) {
    runOnJS(onPublish)(next, {
      compositionMs: performance.now() - started,
      resources: { created: 0, released: 0, live: 0 },
    });
  }
};

const disposeOnUI = (
  output: SharedValue<SkImage | null>,
  requestedGeneration: SharedValue<number>,
  generation: number,
) => {
  'worklet';
  requestedGeneration.value = generation;
  const previous = output.value;
  output.value = null;
  previous?.dispose();
};

export function createNativeSceneController({
  image,
  requestedGeneration,
  publishedGeneration,
  program,
  onPublish,
}: {
  image: SharedValue<SkImage | null>;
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
      runOnUI(disposeOnUI)(image, requestedGeneration, latestGeneration);
    },
  };
}
