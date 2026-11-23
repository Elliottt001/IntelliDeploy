import type { SourceMotion } from '../../design/sourceMotionEvidence';
import type { MotionRecipe } from '../../design/runtime/motionRecipes';

export type SourceTransitionReason =
  | 'interaction'
  | 'snapshot'
  | 'prototype-timer';

export function shouldStartSourceTransition(
  motion: SourceMotion,
  reason: SourceTransitionReason,
  previousState: string,
  nextState: string,
): boolean {
  if (reason === 'prototype-timer') {
    return false;
  }
  if (reason === 'snapshot') {
    return previousState !== nextState;
  }
  return motion.event !== 'AFTER_TIMEOUT';
}

type SourceCurve = Pick<SourceMotion, 'durationMs' | 'easingType' | 'easingFunction'>;
function assertDuration(motion: Pick<SourceMotion, 'durationMs'>) {
  'worklet';
  if (!Number.isFinite(motion.durationMs) || motion.durationMs < 0) {
    throw new Error('Invalid source duration');
  }
}

export function sampleSourceEasing(motion: SourceCurve, input: number): number {
  'worklet';
  assertDuration(motion);
  const t = Math.max(0, Math.min(1, input));
  if (t === 0 || t === 1 || motion.durationMs === 0) {
    return t;
  }

  const parameters = motion.easingFunction;
  if (motion.easingType?.includes('SPRING')) {
    const [mass, stiffness, damping, velocity] = parameters;
    if (
      parameters.length !== 4 ||
      !parameters.every(Number.isFinite) ||
      mass <= 0 ||
      stiffness <= 0 ||
      damping < 0
    ) {
      throw new Error('Unsupported source spring');
    }

    const alpha = damping / (2 * mass);
    const omega2 = stiffness / mass;
    const response = (seconds: number) => {
      'worklet';
      const delta = omega2 - alpha * alpha;
      let displacement: number;

      if (Math.abs(delta) < 1e-8) {
        displacement =
          Math.exp(-alpha * seconds) * (1 + (alpha - velocity) * seconds);
      } else if (delta > 0) {
        const omega = Math.sqrt(delta);
        displacement =
          Math.exp(-alpha * seconds) *
          (Math.cos(omega * seconds) +
            ((alpha - velocity) / omega) * Math.sin(omega * seconds));
      } else {
        const root = Math.sqrt(-delta);
        const a = -alpha + root;
        const b = -alpha - root;
        const ca = (-velocity - b) / (a - b);
        const cb = 1 - ca;
        displacement = ca * Math.exp(a * seconds) + cb * Math.exp(b * seconds);
      }

      return 1 - displacement;
    };

    const seconds = motion.durationMs / 1000;
    const end = response(seconds);
    if (!Number.isFinite(end) || Math.abs(end) < 1e-8) {
      throw new Error('Unresolvable source spring duration');
    }
    return response(t * seconds) / end;
  }

  if (motion.easingType === 'LINEAR') {
    return t;
  }

  if (
    parameters.length !== 4 ||
    !parameters.every(Number.isFinite) ||
    !motion.easingType?.includes('CUBIC')
  ) {
    throw new Error('Unsupported source easing');
  }

  const [x1, y1, x2, y2] = parameters;
  if (x1 < 0 || x1 > 1 || x2 < 0 || x2 > 1) {
    throw new Error('Invalid source bezier');
  }

  const value = (u: number, a: number, b: number) => {
    'worklet';
    return 3 * (1 - u) * (1 - u) * u * a +
      3 * (1 - u) * u * u * b + u * u * u;
  };
  let low = 0;
  let high = 1;
  for (let i = 0; i < 24; i += 1) {
    const mid = (low + high) / 2;
    if (value(mid, x1, x2) < t) {
      low = mid;
    } else {
      high = mid;
    }
  }
  return value((low + high) / 2, y1, y2);
}

export type PlatformCurve = {
  durationMs: number; delayMs: number; spring: boolean;
  alpha: number; delta: number; initialVelocity: number;
  source: SourceCurve;
};

export function preparePlatformCurve(recipe: MotionRecipe): PlatformCurve {
  if (!Number.isFinite(recipe.delayMs) || recipe.delayMs < 0) throw new Error('Invalid source delay');
  const source = { durationMs: recipe.durationMs, easingType: recipe.curve.type as SourceMotion['easingType'],
    easingFunction: [...recipe.curve.values] };
  assertDuration(source);
  // Validate on JS once, before a worklet is scheduled.
  if (source.durationMs > 0) sampleSourceEasing(source, .5);
  const spring = source.durationMs > 0 && recipe.curve.type.includes('SPRING');
  const [mass, stiffness, damping, velocity] = recipe.curve.values;
  const alpha = spring ? damping / (2 * mass) : 0;
  const curve = { durationMs: recipe.durationMs, delayMs: recipe.delayMs, spring,
    alpha, delta: spring ? stiffness / mass - alpha * alpha : 0,
    initialVelocity: spring ? velocity : 0, source };
  if (spring && recipe.durationMs > 0) {
    const end = platformSpringBasis(curve, recipe.durationMs / 1000);
    if (!Object.values(end).every(Number.isFinite) || Math.abs(1 - end.a) < 1e-8) throw new Error('Unresolvable platform spring duration');
  }
  return curve;
}

// Fundamental solutions of x'' + 2 alpha x' + omega^2 x = 0.
// Value and velocity share the same analytic solution at interruption boundaries.
export function platformSpringBasis(curve: PlatformCurve, seconds: number) {
  'worklet';
  const { alpha, delta } = curve;
  let a: number, b: number, da: number, db: number;
  if (Math.abs(delta) < 1e-8) {
    const decay = Math.exp(-alpha * seconds);
    a = decay * (1 + alpha * seconds); b = decay * seconds;
    da = -alpha * alpha * seconds * decay; db = decay * (1 - alpha * seconds);
  } else if (delta > 0) {
    const omega = Math.sqrt(delta), decay = Math.exp(-alpha * seconds);
    const sin = Math.sin(omega * seconds), cos = Math.cos(omega * seconds);
    a = decay * (cos + alpha / omega * sin); b = decay * sin / omega;
    da = -(alpha * alpha + delta) * b; db = decay * cos - alpha * b;
  } else {
    const root = Math.sqrt(-delta), r1 = -alpha + root, r2 = -alpha - root;
    const e1 = Math.exp(r1 * seconds), e2 = Math.exp(r2 * seconds);
    a = (-r2 * e1 + r1 * e2) / (r1 - r2); b = (e1 - e2) / (r1 - r2);
    da = r1 * r2 * (-e1 + e2) / (r1 - r2); db = (r1 * e1 - r2 * e2) / (r1 - r2);
  }
  return { a, b, da, db };
}
