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
