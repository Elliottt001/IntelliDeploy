import type { ImageSourcePropType } from 'react-native';

// Metro and Vite both transform static asset imports; this project has no PNG module declaration.
// @ts-expect-error The bundlers provide the platform-specific image source at build time.
import atmosphereSource from '../../assets/mobile/performance/atmosphere.png';

export type DecorativeAsset = {
  source: ImageSourcePropType;
  size: { width: number; height: number };
  scale: 1 | 2 | 3;
  sourceNodeIds: readonly string[];
  sourceHash: string;
  visibleBounds: { x: number; y: number; width: number; height: number };
};

export const decorativeAssets = Object.freeze({
  atmosphere: Object.freeze({
    source: atmosphereSource,
    size: Object.freeze({ width: 363.3333333333333, height: 563.6666666666666 }),
    scale: 3,
    sourceNodeIds: Object.freeze(['270:26264', '270:26265', '270:26266']),
    sourceHash: '3ad78d99653e8e208a979f3a9d6ec18b55e59a5b2cef7c4091703d18f6021b83',
    visibleBounds: Object.freeze({
      x: 2,
      y: 126.66666666666666,
      width: 363.3333333333333,
      height: 563.6666666666666,
    }),
  }) satisfies DecorativeAsset,
});
