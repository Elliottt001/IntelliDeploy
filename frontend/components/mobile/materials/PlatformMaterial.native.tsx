import type { ReactNode } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, type ViewStyle } from 'react-native';

import type { MaterialRecipe } from '../../../design/runtime/materialRecipes';

type MaterialPresentation = {
  colors: readonly [string, string, ...string[]];
  end?: { x: number; y: number };
  locations?: readonly [number, number, ...number[]];
  shadow?: Pick<ViewStyle, 'shadowColor' | 'shadowOffset' | 'shadowOpacity' | 'shadowRadius'>;
  size: number;
  start?: { x: number; y: number };
};

const presentations: Record<string, MaterialPresentation> = Object.freeze({
  'circle-action-glass': Object.freeze({
    colors: Object.freeze(['transparent', 'transparent']) as MaterialPresentation['colors'],
    size: 33.04348,
    shadow: Object.freeze({
      shadowColor: '#BABABA',
      shadowOffset: { height: 2.202899, width: 0 },
      shadowOpacity: 0.25,
      shadowRadius: 3.304348,
    }),
  }),
  'circle-action-primary': Object.freeze({
    colors: Object.freeze([
      'rgba(192, 92, 246, 1.00)',
      'rgba(124, 98, 255, 1.00)',
    ]) as MaterialPresentation['colors'],
    end: Object.freeze({ x: 0.800570445, y: 0.856424483 }),
    locations: Object.freeze([0, 1]) as MaterialPresentation['locations'],
    size: 40,
    start: Object.freeze({ x: 0.149912818, y: 0.160371906 }),
    shadow: Object.freeze({
      shadowColor: '#939393',
      shadowOffset: { height: 4, width: 0 },
      shadowOpacity: 0.25,
      shadowRadius: 10,
    }),
  }),
});

export type PlatformMaterialProps = {
  children?: ReactNode;
  offset?: { x: number; y: number };
  recipe: MaterialRecipe;
};

function rgba(color: string, opacity: number) {
  const normalized = color.replace('#', '');
  if (normalized.length !== 6) {
    return color;
  }
  return `rgba(${Number.parseInt(normalized.slice(0, 2), 16)}, ${Number.parseInt(normalized.slice(2, 4), 16)}, ${Number.parseInt(normalized.slice(4, 6), 16)}, ${opacity.toFixed(2)})`;
}

export function PlatformMaterial({ children, offset, recipe }: PlatformMaterialProps) {
  const presentation = presentations[recipe.id];
  if (!presentation) {
    throw new Error(`Unknown material recipe: ${recipe.id}`);
  }

  return (
    <LinearGradient
      colors={presentation.colors as [string, string, ...string[]]}
      end={presentation.end}
      locations={presentation.locations as [number, number, ...number[]] | undefined}
      start={presentation.start}
      style={[
        styles.layer,
        {
          backgroundColor: rgba(recipe.tint, recipe.opacity),
          borderColor: recipe.border.color,
          borderRadius: recipe.radius,
          borderWidth: recipe.border.width,
          height: presentation.size,
          width: presentation.size,
          ...presentation.shadow,
          transform: offset
            ? [{ translateX: offset.x }, { translateY: offset.y }]
            : undefined,
        },
      ]}
      testID="material-layer"
    >
      {children}
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  layer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
