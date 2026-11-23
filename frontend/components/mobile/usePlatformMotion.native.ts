import { createElement, useEffect, useRef } from 'react';
import { AccessibilityInfo, AppState, Pressable, View } from 'react-native';
import AnimatedUI, { useAnimatedStyle, useFrameCallback, useSharedValue, type SharedValue } from 'react-native-reanimated';
import { scheduleOnRN, scheduleOnUI } from 'react-native-worklets';
import { motionRecipe, type MotionRecipe } from '../../design/runtime/motionRecipes';
import { platformSpringBasis, preparePlatformCurve, sampleSourceEasing, type PlatformCurve } from '../../features/navigation/sourceMotionPolicy';
import { sourceControlStates } from '../../design/sourceControlMotionEvidence';
import { getSourceMotion } from '../../design/sourceMotionEvidence';
import { FigmaTree } from './FigmaTree';
import type { SourceAnimatedControlProps } from './SourceAnimatedControl';

export type MotionEvent = { type: 'start' | 'settled' | 'cancel'; target: 0 | 1; generation: number };
export type MotionHandle = { progress: SharedValue<number>; to(target: 0 | 1): void; cancel(): void };
type Running = { target: 0 | 1; from: number; velocity: number; equilibrium: number;
  startedAt: number; generation: number; curve: PlatformCurve; correction: number };

export function usePlatformMotion(recipe: MotionRecipe, options?: { onEvent?: (event: MotionEvent) => void; disabled?: boolean }): MotionHandle {
  const prepared = useRef<{ recipe: MotionRecipe; curve: PlatformCurve } | null>(null);
  if (prepared.current?.recipe !== recipe) prepared.current = { recipe, curve: preparePlatformCurve(recipe) };
  const curve = prepared.current.curve;
  const isDisabled = options?.disabled ?? false;
  const progress = useSharedValue(0);
  const velocity = useSharedValue(0);
  const generation = useSharedValue(0);
  const running = useSharedValue<Running | null>(null);
  const reduced = useSharedValue(false);
  const foreground = useSharedValue(AppState.currentState === 'active');
  const disabled = useSharedValue(options?.disabled ?? false);
  const mounted = useRef(true), eventRef = useRef(options?.onEvent);
  eventRef.current = options?.onEvent;
  const publish = (event: MotionEvent) => {
    if (!mounted.current || (event.type === 'settled' && generation.value !== event.generation)) return;
    eventRef.current?.(event);
  };
  const cancel = () => scheduleOnUI(() => {
    'worklet';
    const old = running.value;
    generation.value++;
    running.value = null;
    if (old) scheduleOnRN(publish, { type: 'cancel', target: old.target, generation: old.generation });
  });
  const to = (target: 0 | 1) => scheduleOnUI(() => {
    'worklet';
    if (!foreground.value || disabled.value) return;
    const old = running.value;
    if (old?.target === target) return;
    const id = ++generation.value;
    if (old) scheduleOnRN(publish, { type: 'cancel', target: old.target, generation: old.generation });
    scheduleOnRN(publish, { type: 'start', target, generation: id });
    const from = progress.value;
    if (reduced.value || curve.durationMs === 0 || (from === target && velocity.value === 0)) {
      running.value = null; progress.value = target; velocity.value = 0;
      scheduleOnRN(publish, { type: 'settled', target, generation: id });
      return;
    }
    let speed = velocity.value * 1000, equilibrium = target, correction = 0;
    if (curve.spring) {
      const end = platformSpringBasis(curve, curve.durationMs / 1000);
      if (!old && speed === 0) speed = (target - from) * curve.initialVelocity /
        (1 - end.a + curve.initialVelocity * end.b);
      // Choose the equilibrium to hit the exact source endpoint at its full
      // duration, without changing the current displayed value or velocity.
      equilibrium = (target - from * end.a - speed * end.b) / (1 - end.a);
    } else {
      const slope = (sampleSourceEasing(curve.source, .0001) - sampleSourceEasing(curve.source, 0)) / .0001;
      correction = old || speed !== 0 ? velocity.value * curve.durationMs - (target - from) * slope : 0;
    }
    running.value = { target, from, velocity: speed, equilibrium, startedAt: -1, generation: id, curve, correction };
  });
  useFrameCallback(frame => {
    'worklet';
    const state = running.value;
    if (!state || !foreground.value) return;
    if (state.startedAt < 0) {
      state.startedAt = frame.timestamp + state.curve.delayMs;
      running.value = state;
    }
    const elapsed = frame.timestamp - state.startedAt;
    if (elapsed < 0) return;
    if (elapsed >= state.curve.durationMs) {
      progress.value = state.target; velocity.value = 0; running.value = null;
      scheduleOnRN(publish, { type: 'settled', target: state.target, generation: state.generation });
      return;
    }
    if (state.curve.spring) {
      const basis = platformSpringBasis(state.curve, elapsed / 1000);
      progress.value = state.equilibrium + (state.from - state.equilibrium) * basis.a + state.velocity * basis.b;
      velocity.value = ((state.from - state.equilibrium) * basis.da + state.velocity * basis.db) / 1000;
    } else {
      const t = elapsed / state.curve.durationMs;
      const at = (u: number) => {
        'worklet';
        return state.from + (state.target - state.from) * sampleSourceEasing(state.curve.source, u) + state.correction * u * (1 - u) * (1 - u);
      };
      progress.value = at(t);
      const lo = Math.max(0, t - .0001), hi = Math.min(1, t + .0001);
      velocity.value = (at(hi) - at(lo)) / (hi - lo) / state.curve.durationMs;
    }
  });
  useEffect(() => {
    mounted.current = true;
    const reduce = (enabled: boolean) => scheduleOnUI(() => {
      'worklet';
      reduced.value = enabled;
      if (enabled && running.value) {
        const state = running.value; progress.value = state.target; velocity.value = 0; running.value = null;
        scheduleOnRN(publish, { type: 'settled', target: state.target, generation: state.generation });
      }
    });
    void AccessibilityInfo.isReduceMotionEnabled().then(enabled => { if (mounted.current) reduce(enabled); });
    const accessibility = AccessibilityInfo.addEventListener('reduceMotionChanged', reduce);
    const app = AppState.addEventListener('change', state => {
      scheduleOnUI(() => { 'worklet'; foreground.value = state === 'active'; });
      if (state !== 'active') cancel();
    });
    return () => { mounted.current = false; accessibility.remove(); app.remove(); cancel(); };
  }, []);
  useEffect(() => { cancel(); }, [recipe.key]);
  useEffect(() => {
    scheduleOnUI(() => {
      'worklet';
      disabled.value = isDisabled;
      if (disabled.value) { generation.value++; running.value = null; progress.value = 0; velocity.value = 0; }
    });
  }, [isDisabled]);
  return { progress, to, cancel };
}

const settingsRest = sourceControlStates['248:20538'];
const settingsActive = sourceControlStates['248:20537'];
const settingsRecipe = motionRecipe(getSourceMotion('248:20538', 'ON_HOVER')!);

export function PlatformSettingsControl({ accessibilityLabel, onPress, disabled = false, style, testID }: Omit<SourceAnimatedControlProps, 'kind'>) {
  const { progress, to } = usePlatformMotion(settingsRecipe, { disabled });
  const ratio = settingsActive.size.x / settingsRest.size.x;
  const restWidth = settingsRest.size.x, restHeight = settingsRest.size.y;
  const geometry = useAnimatedStyle(() => ({ transform: [{ scale: 1 + (ratio - 1) * progress.value }] }));
  // Alpha is bounded, but source geometry progress deliberately retains overshoot.
  // Two fixed decorative endpoint layers are not hidden business views. Their
  // crossfade/optical differences still require independent native visual review.
  const rest = useAnimatedStyle(() => ({ opacity: 1 - Math.max(0, Math.min(1, progress.value)) }));
  const active = useAnimatedStyle(() => ({ position: 'absolute', top: 0, left: 0, width: restWidth, height: restHeight,
    opacity: Math.max(0, Math.min(1, progress.value)) }));
  return createElement(Pressable, {
    accessibilityRole: 'button', accessibilityLabel, accessibilityState: { disabled }, disabled,
    onHoverIn: () => to(1), onHoverOut: () => to(0), onPressIn: () => to(1), onPressOut: () => to(0),
    onPress: () => { if (!disabled) onPress?.(); }, testID,
    style: [{ minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center' }, style],
  }, createElement(AnimatedUI.View, { pointerEvents: 'none', accessibilityElementsHidden: true, testID: `${testID ?? 'settings'}-ui`, style: geometry },
    createElement(View, { style: { width: settingsRest.size.x, height: settingsRest.size.y } },
      createElement(AnimatedUI.View, { style: rest }, createElement(FigmaTree, { node: settingsRest, prefix: `${testID ?? 'settings'}-ui-rest` })),
      createElement(AnimatedUI.View, { testID: `${testID ?? 'settings'}-ui-active`, style: active }, createElement(View, {
        style: { position: 'absolute', top: 0, left: 0, transformOrigin: 'top left', transform: [{ scale: 1 / ratio }] },
      }, createElement(FigmaTree, { node: settingsActive, prefix: `${testID ?? 'settings'}-ui-active` }))))));
}
