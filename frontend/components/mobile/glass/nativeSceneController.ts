export type MutableValue<T> = { value: T };

export type NativeSceneController<TImage,TProgram=unknown> = {
  image: MutableValue<TImage | null>;
  update(backdrops: readonly unknown[], generation: number, program?:TProgram): void;
  dispose(): void;
};

export function createNativeSceneController<TImage extends { dispose(): void }, TProgram>({
  image,
  program,
  schedule,
  compose,
  copyForPublish,
  onPublish,
  onSettled,
}: {
  image: MutableValue<TImage | null>;
  program: TProgram;
  schedule(job: () => void): void;
  compose(program: TProgram, backdrops: readonly any[]): TImage;
  copyForPublish?(image: TImage): TImage;
  onPublish?(image: TImage): void;
  onSettled?(event:{generation:number;outcome:'composed'|'discarded'}):void;
}): NativeSceneController<TImage,TProgram> {
  let requestedGeneration = 0;
  let disposed = false;
  return {
    image,
    update(backdrops, generation, nextProgram=program) {
      if (disposed) {onSettled?.({generation,outcome:'discarded'});return;}
      requestedGeneration = Math.max(requestedGeneration, generation);
      schedule(() => {
        let outcome:'composed'|'discarded'='discarded';
        try{
        if(disposed||generation<requestedGeneration)return;
        const next = compose(nextProgram, backdrops);
        if (disposed || generation < requestedGeneration) {
          next.dispose();
          return;
        }
        const previous = image.value;
        image.value = next;
        previous?.dispose();
        if (onPublish) onPublish(copyForPublish?.(next) ?? next);
        outcome='composed';
        }finally{onSettled?.({generation,outcome});}
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      requestedGeneration += 1;
      schedule(() => {
        const previous = image.value;
        image.value = null;
        previous?.dispose();
      });
    },
  };
}
