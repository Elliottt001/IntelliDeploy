// @vitest-environment happy-dom
import { act, createElement, useRef } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { getSourceMotion } from '../design/sourceMotionEvidence';
import { motionRecipe } from '../design/runtime/motionRecipes';
import { preparePlatformCurve, sampleSourceEasing } from '../features/navigation/sourceMotionPolicy';

const ui = vi.hoisted(() => ({
  clock: 0, frames: new Set<(frame: any) => void>(), queue: [] as Array<() => void>,
  app: new Set<(state: string) => void>(), reduce: new Set<(enabled: boolean) => void>(),
  styles: new Map<string, () => any>(), handlers: new Map<string, any>(), trees: 0,
}));
vi.mock('react-native', async () => {
  const React = await import('react');
  const web = await vi.importActual<any>('react-native-web');
  return { ...web, Platform: { OS: 'ios' },
  Pressable: ({ testID, children, ...props }: any) => { ui.handlers.set(testID, props); return React.createElement('button', { 'data-testid': testID, disabled: props.disabled, onClick: props.onPress }, children); },
  AppState: { currentState: 'active', addEventListener: (_: string, fn: any) => { ui.app.add(fn); return { remove: () => ui.app.delete(fn) }; } },
  AccessibilityInfo: { isReduceMotionEnabled: async () => false, addEventListener: (_: string, fn: any) => { ui.reduce.add(fn); return { remove: () => ui.reduce.delete(fn) }; } },
}; });
// Only the native scheduler is substituted; the hook's frame math and event
// generation checks run unchanged. This is not a native-thread performance test.
vi.mock('react-native-reanimated', async () => {
  const React = await import('react');
  return {
    useSharedValue: (value: any) => React.useRef({ value }).current,
    default: { View: ({ testID, style, children }: any) => { if (testID) ui.styles.set(testID, style); return React.createElement('div', { 'data-testid': testID }, children); } },
    useAnimatedStyle: (fn: any) => fn,
    useFrameCallback: (fn: any) => {
      const ref = React.useRef(fn); ref.current = fn;
      React.useEffect(() => { const frame = (info: any) => ref.current(info); ui.frames.add(frame); return () => { ui.frames.delete(frame); }; }, []);
    },
  };
});
vi.mock('react-native-worklets', () => ({
  scheduleOnUI: (fn: Function, ...args: any[]) => fn(...args),
  scheduleOnRN: (fn: Function, ...args: any[]) => ui.queue.push(() => fn(...args)),
}));
import { usePlatformMotion } from '../components/mobile/usePlatformMotion.native';
vi.mock('../components/mobile/FigmaTree', async () => {
  const React = await import('react');
  return { FigmaTree: () => { ui.trees++; return React.createElement('span'); } };
});
vi.mock('../components/mobile/useSourceMotion', async () => {
  const React = await import('react');
  const web = await vi.importActual<any>('react-native-web');
  return { useSourceMotion: () => ({ progress: React.useRef(new web.Animated.Value(0)).current, cancel: () => {}, start: () => {} }) };
});
import { SourceAnimatedControl } from '../components/mobile/SourceAnimatedControl';

const source = getSourceMotion('248:20538', 'ON_HOVER')!;
const recipe = motionRecipe(source);
let handle: ReturnType<typeof usePlatformMotion>;
let renders = 0;
let root: Root;
const events: string[] = [];
function Harness({ input = recipe }: { input?: typeof recipe }) {
  renders++;
  const lifecycle = useRef((event: { type: string; target: number }) => events.push(`${event.type}:${event.target}`)).current;
  handle = usePlatformMotion(input, { onEvent: lifecycle });
  return null;
}
beforeEach(async () => {
  (globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
  ui.clock = 0; ui.queue = []; ui.frames.clear(); ui.app.clear(); ui.reduce.clear(); events.length = 0; renders = 0;
  ui.styles.clear(); ui.handlers.clear(); ui.trees = 0;
  const container = document.createElement('div'); document.body.append(container); root = createRoot(container);
  await act(async () => root.render(createElement(Harness)));
});
afterEach(() => { act(() => root.unmount()); document.body.innerHTML = ''; });
function frame(time: number) {
  ui.clock = time;
  ui.frames.forEach(fn => fn({ timestamp: time, timeSincePreviousFrame: null, timeSinceFirstFrame: time }));
}
function flushJS() { while (ui.queue.length) ui.queue.shift()!(); }
function forward() { handle.to(1); frame(0); }

test('UI frames reproduce the full 1287ms source at 0/25/50/75/100% without clamping overshoot', () => {
  forward();
  for (const t of [0, .25, .5, .75, 1]) {
    frame(recipe.durationMs * t);
    expect(handle.progress.value).toBeCloseTo(sampleSourceEasing(source, t), 7);
  }
  expect(sampleSourceEasing(source, .25)).toBeCloseTo(1.1776099371172466, 10);
  flushJS(); expect(events).toEqual(['start:1', 'settled:1']);
});
test('midway reverse preserves displayed value and spring velocity, including a second reversal', () => {
  forward(); frame(recipe.durationMs * .5 - .001); const before = handle.progress.value;
  frame(recipe.durationMs * .5); const value = handle.progress.value;
  const velocity = (value - before) / .001;
  expect(Math.abs(velocity)).toBeGreaterThan(.00001);
  handle.to(0); frame(ui.clock);
  expect(handle.progress.value).toBeCloseTo(value, 10);
  frame(ui.clock + .001);
  expect((handle.progress.value - value) / .001).toBeCloseTo(velocity, 6);
  frame(ui.clock + 120); const reversed = handle.progress.value;
  handle.to(1); frame(ui.clock); expect(handle.progress.value).toBeCloseTo(reversed, 10);
});
test('queued old completion is discarded when reverse wins before JS can process it', () => {
  forward(); frame(recipe.durationMs);
  handle.to(0); frame(recipe.durationMs);
  flushJS(); expect(events).not.toContain('settled:1');
  frame(recipe.durationMs * 2); flushJS(); expect(events.at(-1)).toBe('settled:0');
});
test('cancel freezes presentation and resume keeps velocity rather than restarting from zero', () => {
  forward(); frame(200 - .001); const prior = handle.progress.value;
  frame(200); const value = handle.progress.value; const velocity = (value - prior) / .001;
  handle.cancel(); frame(500); expect(handle.progress.value).toBe(value);
  handle.to(0); frame(500); frame(500.001);
  expect((handle.progress.value - value) / .001).toBeCloseTo(velocity, 6);
  flushJS(); expect(events).toContain('cancel:1'); expect(events).not.toContain('settled:1');
});
test('UI numeric frames continue with JS event queue blocked and no per-frame React commits', () => {
  forward(); const initialRenders = renders; const samples: number[] = [];
  for (let i = 1; i <= 80; i++) { frame(recipe.durationMs * i / 80); samples.push(handle.progress.value); }
  expect(new Set(samples).size).toBeGreaterThan(70);
  expect(renders).toBe(initialRenders); expect(events).toEqual([]);
  expect(ui.queue.length).toBe(2); flushJS(); expect(events.at(-1)).toBe('settled:1');
});
test('background and unmount cancel pending completion; Reduce Motion is an explicit separate boundary', () => {
  forward(); frame(100); const value = handle.progress.value;
  act(() => ui.app.forEach(fn => fn('background')));
  frame(400); expect(handle.progress.value).toBe(value);
  act(() => ui.app.forEach(fn => fn('active')));
  handle.to(1); frame(400); act(() => ui.reduce.forEach(fn => fn(true)));
  expect(handle.progress.value).toBe(1);
  act(() => root.unmount()); flushJS(); expect(events).not.toContain('settled:1');
});

test('explicit settings diagnostic animates finite numeric properties without per-frame tree renders and retains press semantics', async () => {
  const press = vi.fn();
  await act(async () => root.render(createElement(SourceAnimatedControl, { kind: 'settings', visualOnly: true, accessibilityLabel: 'settings', onPress: press, testID: 'settings-probe' })));
  const handler = ui.handlers.get('settings-probe');
  act(() => handler.onPressIn()); frame(0); frame(recipe.durationMs * .25);
  const style = ui.styles.get('settings-probe-ui')?.();
  expect(style?.transform?.[0]?.scale).toBeCloseTo(1 + (44.999996185302734 / 38 - 1) * 1.1776099371172466, 7);
  expect(ui.styles.get('settings-probe-ui-active')?.()).toMatchObject({ position: 'absolute', top: 0, left: 0 });
  const treeRenders = ui.trees;
  for (let i = 26; i < 50; i++) frame(recipe.durationMs * i / 100);
  expect(ui.trees).toBe(treeRenders);
  const prior = ui.styles.get('settings-probe-ui')!().transform[0].scale;
  handler.onPressOut(); frame(ui.clock);
  expect(ui.styles.get('settings-probe-ui')!().transform[0].scale).toBeCloseTo(prior, 10);
  handler.onPress(); expect(press).toHaveBeenCalledTimes(1);
});
test('ordinary settings and reaction callers keep legacy rendering until native diagnostic review', async () => {
  await act(async () => root.render(createElement(SourceAnimatedControl, { kind: 'settings', accessibilityLabel: 'settings', testID: 'ordinary' })));
  expect(ui.styles.has('ordinary-ui')).toBe(false);
  expect(ui.frames.size).toBe(0);
  await act(async () => root.render(createElement(SourceAnimatedControl, { kind: 'reaction', visualOnly: true, accessibilityLabel: 'reaction', testID: 'reaction' })));
  expect(ui.styles.has('reaction-ui')).toBe(false); expect(ui.frames.size).toBe(0);
});

test('source delay is honored once and repeated same-target commands do not restart the stroke', async () => {
  const delayed = { ...recipe, key: 'delayed', delayMs: 100 };
  await act(async () => root.render(createElement(Harness, { input: delayed })));
  handle.to(1); frame(0); frame(99); expect(handle.progress.value).toBe(0);
  frame(100 + recipe.durationMs * .25); const value = handle.progress.value;
  expect(value).toBeCloseTo(1.1776099371172466, 7);
  handle.to(1); frame(100 + recipe.durationMs * .5);
  expect(handle.progress.value).toBeCloseTo(sampleSourceEasing(source, .5), 7);
});
test('linear and cubic recipes retain full duration and numeric source values', async () => {
  for (const input of [
    { ...recipe, key: 'linear', durationMs: 600, curve: { type: 'LINEAR', values: [] } },
    motionRecipe(getSourceMotion('188:16337', 'ON_CLICK')!),
  ]) {
    await act(async () => root.render(createElement(Harness, { input, key: input.key })));
    handle.to(1); frame(0); frame(input.durationMs * .25);
    expect(handle.progress.value).toBeCloseTo(input.key === 'linear' ? .25 : 0.09346464952183314, 6);
    frame(input.durationMs); expect(handle.progress.value).toBe(1);
  }
});
test('invalid duration, delay, spring and cubic input are rejected before scheduling UI work', () => {
  for (const input of [
    { ...recipe, durationMs: NaN }, { ...recipe, delayMs: -1 },
    { ...recipe, curve: { type: 'CUSTOM_SPRING', values: [0, 145, 11.4, 0] } },
    { ...recipe, curve: { type: 'IN_CUBIC', values: [2, 0, 1, 1] } },
    { ...recipe, curve: { type: 'CUSTOM_SPRING', values: [1, 1e-30, 0, 1] } },
  ]) expect(() => preparePlatformCurve(input)).toThrow();
});

test('zero-duration source recipes settle at an event boundary without frame scheduling', async () => {
  const input = { ...recipe, key: 'instant', durationMs: 0, curve: { type: 'NONE', values: [] } };
  await act(async () => root.render(createElement(Harness, { input, key: input.key })));
  handle.to(1); expect(handle.progress.value).toBe(1); flushJS();
  expect(events).toEqual(['start:1', 'settled:1']);
});
test('critical and overdamped source springs agree with the retained oracle rather than assuming an oscillation', async () => {
  for (const damping of [20, 30]) {
    const input = { ...recipe, key: `damping-${damping}`, durationMs: 1250, curve: { type: 'CUSTOM_SPRING', values: [1, 100, damping, 0] } };
    await act(async () => root.render(createElement(Harness, { input, key: input.key })));
    handle.to(1); frame(0);
    for (const t of [.25, .5, .75, 1]) {
      frame(input.durationMs * t);
      expect(handle.progress.value).toBeCloseTo(sampleSourceEasing({ durationMs: input.durationMs, easingType: 'CUSTOM_SPRING', easingFunction: input.curve.values }, t), 8);
    }
  }
});
