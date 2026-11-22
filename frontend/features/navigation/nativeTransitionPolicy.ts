import {getSourceMotion} from '../../design/sourceMotionEvidence';
import {motionRecipe} from '../../design/runtime/motionRecipes';

export type NativeTransitionPolicy = {
  animation: 'default' | 'slide_from_right' | 'slide_from_left' | 'slide_from_bottom';
  needsLiveAdapter: boolean;
  recipeKey: string | null;
};

// Only confirmed business route pairs belong here. Same-page source states do not.
const sourcePairs: Record<string, string> = {
  '/\u0000/chatbot': '188:16337', // 164:6118 -> /chatbot explicitly approved.
  '/chatbot\u0000/': '845:3503',
  '/app-gallery\u0000/': '825:5828',
  '/community\u0000/': '825:5869',
};

export function nativeTransitionPolicy(from: string | undefined, to: string): NativeTransitionPolicy {
  const source = sourcePairs[`${from?.split('?')[0]}\u0000${to.split('?')[0]}`];
  const motion = source ? getSourceMotion(source, 'ON_CLICK') : null;
  if (!motion) return {animation: 'default', needsLiveAdapter: false, recipeKey: null};
  const animation = motion.transition === 'SLIDE_FROM_RIGHT' ? 'slide_from_right'
    : motion.transition === 'SLIDE_FROM_LEFT' ? 'slide_from_left'
    : motion.transition === 'SLIDE_FROM_BOTTOM' ? 'slide_from_bottom' : 'default';
  // This installed native-stack API cannot reproduce source SMART/custom easing.
  // A direction match is not a timing/curve acceptance result.
  return {animation, needsLiveAdapter: true, recipeKey: motionRecipe(motion).key};
}
