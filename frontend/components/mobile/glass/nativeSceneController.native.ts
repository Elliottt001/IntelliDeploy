import {Skia,type SkImage,type SkSurface,type SkPicture} from '@shopify/react-native-skia';
import { makeMutable, runOnJS, runOnUI, type SharedValue } from 'react-native-reanimated';
import {nativeImagePicture} from './nativeImagePicture';

import {
  composeCompiledNativeScene,
  type CompiledNativeSceneProgram,
  type NativeBackdrop,
} from './compiledNativeScene';

type NativeSceneComposition = { image: SkImage; surface: SkSurface };

type OutputCounters = {created:number;released:number;owned:number};
export type NativeSceneMetrics = {
  compositionMs: number;
  resources: { created: number; released: number; live: number; knownBytes: number; totalBytes: number | null; unknown: number; byKind: { image: number; surface: number; picture: number } };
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
  counters: SharedValue<OutputCounters>,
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
  const totals = {...counters.value};
  totals.created += 2;
  if (generation < requestedGeneration.value) {
    next.image.dispose();
    next.surface.dispose();
    totals.released += 2;
    counters.value = totals;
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
    totals.created++;
    SkiaViewApi.setJsiProperty(nativeViewId,'picture',nextPicture);
    picture.value=nextPicture;previousPicture?.dispose();
  }
  previous?.dispose();
  previousSurface?.dispose();
  totals.released += totals.owned;
  const byKind={image:1,surface:1,picture:nativeViewId!==undefined&&picture?1:0};
  totals.owned=byKind.image+byKind.surface+byKind.picture;
  counters.value=totals;
  if(onTiming)runOnJS(onTiming)(performance.now()-started);
  if (onPublish) {
    const publication = next.image.makeNonTextureImage();
    runOnJS(onPublish)(publication, {
      compositionMs: performance.now() - started,
      // Only controller-owned outputs, not transient/cache internals or the
      // diagnostic copy transferred to JS. Skia does not expose backing bytes.
      resources: {created:totals.created,released:totals.released,live:totals.owned,knownBytes:0,totalBytes:null,unknown:totals.owned,byKind},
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
  const counters=makeMutable<OutputCounters>({created:0,released:0,owned:0});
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
        counters,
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
