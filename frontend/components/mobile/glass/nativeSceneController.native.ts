import {Skia,type SkImage,type SkSurface,type SkPicture} from '@shopify/react-native-skia';
import { runOnJS, runOnUI, type SharedValue } from 'react-native-reanimated';
import {nativeImagePicture} from './nativeImagePicture';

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
  update(backdrops: readonly NativeBackdrop[], generation: number, program?:CompiledNativeSceneProgram): void;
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
  onTiming?: (durationMs:number)=>void,
  onSettled?: (event:{generation:number;outcome:'composed'|'discarded'})=>void,
  nativeViewId?:number,
  picture?:SharedValue<SkPicture|null>,
) => {
  'worklet';
  let outcome:'composed'|'discarded'='discarded';
  try{
  if(generation<requestedGeneration.value)return;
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
  if(nativeViewId!==undefined&&picture){
    const previousPicture=picture.value;
    const nextPicture=nativeImagePicture(Skia,next.image,program.width,program.height);
    SkiaViewApi.setJsiProperty(nativeViewId,'picture',nextPicture);
    picture.value=nextPicture;previousPicture?.dispose();
  }
  previous?.dispose();
  previousSurface?.dispose();
  if(onTiming)runOnJS(onTiming)(performance.now()-started);
  if (onPublish) {
    const publication = next.image.makeNonTextureImage();
    runOnJS(onPublish)(publication, {
      compositionMs: performance.now() - started,
      resources: { created: 0, released: 0, live: 0 },
    });
  }
  outcome='composed';
  }finally{if(onSettled)runOnJS(onSettled)({generation,outcome});}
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
  onTiming,
  onSettled,
  nativeViewId,
  picture,
}: {
  image: SharedValue<SkImage | null>;
  surface: SharedValue<SkSurface | null>;
  requestedGeneration: SharedValue<number>;
  publishedGeneration: SharedValue<number>;
  program: CompiledNativeSceneProgram;
  onPublish?: (image: SkImage, metrics: NativeSceneMetrics) => void;
  onTiming?: (durationMs:number)=>void;
  onSettled?: (event:{generation:number;outcome:'composed'|'discarded'})=>void;
  nativeViewId?:number;
  picture?:SharedValue<SkPicture|null>;
}): NativeSceneController {
  let latestGeneration = 0;
  let disposed = false;
  return {
    image,
    update(backdrops, generation, nextProgram=program) {
      if (disposed) {onSettled?.({generation,outcome:'discarded'});return;}
      latestGeneration = Math.max(latestGeneration, generation);
      requestedGeneration.value = latestGeneration;
      runOnUI(composeOnUI)(
        image,
        surface,
        requestedGeneration,
        publishedGeneration,
        nextProgram,
        backdrops,
        generation,
        onPublish,
        onTiming,
        onSettled,
        nativeViewId,
        picture,
      );
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      latestGeneration += 1;
      requestedGeneration.value = latestGeneration;
      runOnUI(disposeOnUI)(image, surface, requestedGeneration, latestGeneration);
      if(picture)runOnUI((value:SharedValue<SkPicture|null>)=>{'worklet';const current=value.value;value.value=null;current?.dispose();})(picture);
    },
  };
}
