export type MaterialRecipe = {
  id: string;
  sourceNodeIds: readonly string[];
  kind: 'decorative' | 'dynamic-focus';
  radius: number;
  tint: string;
  opacity: number;
  border: { width: number; color: string };
  staticAssetId?: string;
};

function recipe(value: MaterialRecipe): MaterialRecipe {
  return Object.freeze({
    ...value,
    sourceNodeIds: Object.freeze([...value.sourceNodeIds]),
    border: Object.freeze({ ...value.border }),
  });
}

export const circleActionMaterialRecipes = Object.freeze({
  glass: recipe({
    id: 'circle-action-glass',
    sourceNodeIds: ['845:3504'],
    kind: 'decorative',
    radius: 55.072464,
    tint: '#FFFFFF',
    opacity: 0.2,
    border: { width: 1.652174, color: '#FFFFFF' },
  }),
  primary: recipe({
    id: 'circle-action-primary',
    sourceNodeIds: ['845:3539'],
    kind: 'decorative',
    radius: 43.254723,
    tint: '#D9D9D9',
    opacity: 0.1,
    border: { width: 0, color: 'transparent' },
  }),
});

export const ordinaryShellMaterialRecipes = Object.freeze({
  glassCard: recipe({
    id: 'glass-card-shell',
    sourceNodeIds: ['825:6570'],
    kind: 'decorative',
    radius: 24,
    tint: '#FFFFFF',
    opacity: 0.65,
    border: { width: 1, color: 'rgba(255, 255, 255, 0.40)' },
  }),
  bottomNav: recipe({
    id: 'bottom-nav-shell',
    sourceNodeIds: ['270:26530'],
    kind: 'decorative',
    radius: 44.653347,
    tint: '#FFFFFF',
    opacity: 0.7,
    border: { width: 1.339601, color: '#FFFFFF' },
  }),
});

export const dynamicFocusMaterialRecipe = recipe({
  id: 'focus-material-representative',
  sourceNodeIds: ['270:26624'],
  kind: 'dynamic-focus',
  radius: 55.072464,
  tint: '#FFFFFF',
  opacity: 0.2,
  border: { width: 1.652174, color: '#FFFFFF' },
});
