import type {SourceMotion} from '../sourceMotionEvidence';
export type MotionRecipe = {key: string; sourceKeys: readonly string[]; durationMs: number; delayMs: number; curve: {type: string; values: readonly number[]}};
export function motionSourceKey(motion: SourceMotion): string {
  return JSON.stringify([motion.nodeId, motion.interactionId, motion.event, motion.navigation, motion.targetNodeId]);
}
export function motionRecipe(motion: SourceMotion): MotionRecipe {
  if (![motion.durationMs, motion.prototypeDelayMs, ...motion.easingFunction].every(Number.isFinite) || motion.durationMs < 0 || motion.prototypeDelayMs < 0) throw new Error('Invalid source recipe values');
  const sourceKey = motionSourceKey(motion);
  return Object.freeze({key: `source:${sourceKey}`, sourceKeys: Object.freeze([sourceKey]), durationMs: motion.durationMs,
    delayMs: motion.prototypeDelayMs, curve: Object.freeze({type: motion.easingType ?? 'NONE', values: Object.freeze([...motion.easingFunction])})});
}
export function productMotionRecipe(motion: SourceMotion, reason: 'interaction' | 'snapshot' | 'prototype-timer', previous: string, next: string): MotionRecipe | null {
  // Same admission contract as sourceMotionPolicy; this returns visual values, never a Job state.
  if (reason === 'prototype-timer' || (reason === 'snapshot' ? previous === next : motion.event === 'AFTER_TIMEOUT')) return null;
  return motionRecipe(motion);
}
