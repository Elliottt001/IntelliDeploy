export type MutableValue<T> = { value: T };

export type NativeSceneController<TImage> = {
  image: MutableValue<TImage | null>;
  update(backdrops: readonly unknown[], generation: number): void;
  dispose(): void;
};

export function createNativeSceneController<TImage extends { dispose(): void }, TProgram>({
  image,
  program,
  schedule,
  compose,
  copyForPublish,
  onPublish,
}: {
  image: MutableValue<TImage | null>;
  program: TProgram;
  schedule(job: () => void): void;
  compose(program: TProgram, backdrops: readonly any[]): TImage;
  copyForPublish?(image: TImage): TImage;
  onPublish?(image: TImage): void;
}): NativeSceneController<TImage> {
  let requestedGeneration = 0;
  let disposed = false;
  return {
    image,
    update(backdrops, generation) {
      if (disposed) return;
      requestedGeneration = Math.max(requestedGeneration, generation);
      schedule(() => {
        const next = compose(program, backdrops);
        if (disposed || generation < requestedGeneration) {
          next.dispose();
          return;
        }
        const previous = image.value;
        image.value = next;
        previous?.dispose();
        if (onPublish) onPublish(copyForPublish?.(next) ?? next);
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
