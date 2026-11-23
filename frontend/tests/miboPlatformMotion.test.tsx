// @vitest-environment happy-dom
import Module from 'node:module';
import * as reanimated from 'react-native-reanimated';
import * as worklets from 'react-native-worklets';
import * as platformMotion from '../components/mobile/usePlatformMotion.native';
import {act, createElement} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, expect, test, vi} from 'vitest';
const ui = vi.hoisted(() => ({frames: new Set<(f: any) => void>(), queue: [] as (() => void)[], styles: new Map<string, any>(), boxes: new Map<string, any>(), renders: 0}));
vi.mock('react-native', async () => {
  const web = await vi.importActual<any>('react-native-web');
  return {...web, Platform: {OS: 'ios', select: (v: any) => v.ios ?? v.default}, useWindowDimensions: () => ({width: 375, height: 812, scale: 3, fontScale: 1}),
    AppState: {currentState: 'active', addEventListener: () => ({remove: () => {}})},
    AccessibilityInfo: {isReduceMotionEnabled: async () => false, addEventListener: () => ({remove: () => {}})},
    Image: ({testID, style}: any) => {ui.boxes.set(testID, style); return createElement('span', {'data-testid': testID});},
  };
});
vi.mock('react-native-reanimated', async () => {
  const React = await import('react');
  const Component = ({testID, style, children}: any) => {ui.renders++; if (testID) ui.styles.set(testID, style); return createElement('div', {'data-testid': testID}, children);};
  return {default: {View: Component, Text: Component}, useSharedValue: (v: any) => React.useRef({value: v}).current,
    useAnimatedStyle: (fn: any) => fn,
    useFrameCallback: (fn: any) => {const ref = React.useRef(fn); ref.current = fn; React.useEffect(() => {const f = (v: any) => ref.current(v); ui.frames.add(f); return () => {ui.frames.delete(f);};}, []);},
  };
});
vi.mock('react-native-svg', () => ({default: ({children}: any) => createElement('div', null, children), G: ({children}: any) => createElement('div', null, children)}));
vi.mock('react-native-worklets', () => ({scheduleOnUI: (fn: any, ...args: any[]) => fn(...args), scheduleOnRN: (fn: any, ...args: any[]) => ui.queue.push(() => fn(...args))}));
vi.mock('../components/mobile/FigmaTree', () => ({FigmaTree: () => null}));
vi.mock('../components/mobile/FigmaText', () => ({FigmaText: () => null}));
vi.mock('../components/mobile/MobileBackdrop', () => ({MobileBackdrop: () => null}));
vi.mock('../components/mobile/sourceRouteShared', () => ({SourceRouteNode: ({testID, children}: any) => createElement('div', {'data-testid': testID}, children)}));
import {MiboStage, getMiboStageLayout, miboStageFigmaEvidence} from '../components/mobile/MiboStage';
import {getJobVisualState, getSubmittingVisualState} from '../features/chatbot/jobVisualState';
import {formalJobStates, jobSourceFrame} from '../features/chatbot/jobSourceFrames';
import {getSourceMotion} from '../design/sourceMotionEvidence';
import {sampleSourceEasing} from '../features/navigation/sourceMotionPolicy';
import {subscribeJob} from '../services/jobPolling';
vi.mock('../services/api', () => ({phase1Api: {}}));
const art = {rippleLarge: {uri: 'fixture:large'}, ripple: {uri: 'fixture:ripple'}, greetingCat: {uri: 'fixture:greeting'}, workingCat: {uri: 'fixture:working'}, successCat: {uri: 'fixture:success'}};
let root: Root;
const nativeRequire = Module.prototype.require;
beforeEach(() => {vi.spyOn(Module.prototype, 'require').mockImplementation(function(this: NodeModule, id: string) {
  if (id === 'react-native-reanimated') return reanimated;
  if (id === 'react-native-worklets') return worklets;
  if (id === './usePlatformMotion.native') return platformMotion;
  return nativeRequire.call(this, id);
});});
afterEach(() => vi.restoreAllMocks());
const frame = (timestamp: number) => ui.frames.forEach(fn => fn({timestamp}));
const flush = () => {while (ui.queue.length) ui.queue.shift()!();};
const job = (status: string, phase: string) => ({id: 'j', status, phase, updated_at: '2026-11-23'} as any);
const render = async (state: any, sourceFrameHint: any, snapshotKey: string, transitionReason: any = 'snapshot') => {await act(async () => root.render(createElement(MiboStage, {state, sourceFrameHint, snapshotKey, art, transitionReason})));};
beforeEach(() => {(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true; ui.frames.clear(); ui.queue = []; ui.styles.clear(); ui.boxes.clear(); ui.renders = 0; const host = document.createElement('div'); document.body.append(host); root = createRoot(host);});
afterEach(() => {act(() => root.unmount()); document.body.innerHTML = '';});
const style = (id: string) => {
  const values = ui.styles.get(id); expect(values).toBeDefined();
  return Object.assign({}, ...[values].flat(Infinity).map((v: any) => typeof v === 'function' ? v() : v));
};
test('11 source endpoints remain separate from legal Job phases and timer hints cannot create success', async () => {
  expect(miboStageFigmaEvidence.frameIds).toHaveLength(11);
  for (const id of miboStageFigmaEvidence.frameIds) expect(getMiboStageLayout(getJobVisualState(null), false, 375, id).sourceFrame).toBe(id);
  for (const [, status, phase, id] of formalJobStates) expect(jobSourceFrame(getJobVisualState(job(status, phase)).kind, id === '852:4242')).toBe(id);
  await render(getJobVisualState(job('CANCELLED', 'building')), undefined, 'cancel');
  expect(document.body.textContent).toContain('任务已取消');
  await render(getJobVisualState(job('CANCELLED', 'building')), '852:4391', 'cancel', 'prototype-timer');
  expect(document.body.textContent).not.toContain('应用已交付'); expect(ui.frames.size).toBeGreaterThan(0);
});
test('native image geometry stays fixed through the full source spring and frames do not recommit composition', async () => {
  await render(getJobVisualState(null), '845:3479', 'idle');
  await render(getSubmittingVisualState(), '846:3544', 'submitting', 'interaction');
  expect(ui.frames.size).toBeGreaterThan(0); frame(0);
  const motion = getSourceMotion('845:3539', 'ON_CLICK', '846:3544')!;
  const target = getMiboStageLayout(getSubmittingVisualState(), false, 375, '846:3544').primaryCharacter;
  const start = getMiboStageLayout(getJobVisualState(null), false, 375, '845:3479').primaryCharacter;
  const images = JSON.stringify([...ui.boxes]); const renders = ui.renders;
  for (const t of [0, .25, .5, .75, 1]) {
    frame(motion.durationMs * t);
    const cat = style('mibo-cat'); expect(cat.width).toBe(target.size.x); expect(cat.height).toBe(target.size.y);
    expect(cat.transform).toBeDefined(); expect(cat.overflow).toBe('hidden'); expect(cat.mixBlendMode).toBe(target.blendMode === 'DARKEN' ? 'darken' : 'normal');
    // Differently named characters keep the source endpoint; matched transitions
    // below verify numeric travel. No frame may resize decoded image geometry.
    if (start.name === target.name) expect(cat.transform.find((x: any) => x.scaleX)?.scaleX).toBeCloseTo((start.size.x + (target.size.x - start.size.x) * sampleSourceEasing(motion, t)) / target.size.x, 7);
  }
  expect(JSON.stringify([...ui.boxes])).toBe(images); expect(ui.renders).toBe(renders);
  await act(async () => flush());
});
test('slide holds at most one inert old composition and releases it at source delay plus duration', async () => {
  await render(getJobVisualState(job('RUNNING', 'validating')), '852:4061', 'validating');
  await render(getJobVisualState(job('RUNNING', 'deploying')), '852:4150', 'deploying');
  const motion = getSourceMotion('852:4061', 'AFTER_TIMEOUT', '852:4150')!;
  expect(document.querySelectorAll('[data-testid="mibo-composition-previous"]')).toHaveLength(1);
  frame(0); frame(motion.prototypeDelayMs + motion.durationMs * .5);
  expect(style('mibo-composition-current').transform[0].translateY).toBeCloseTo(812 * (1 - sampleSourceEasing(motion, .5)), 7);
  await render(getJobVisualState(job('CANCELLED', 'deploying')), undefined, 'cancel');
  await act(async () => flush());
  expect(document.querySelectorAll('[data-testid="mibo-composition-previous"]')).toHaveLength(0);
  expect(document.body.textContent).toContain('任务已取消');
  await render(getJobVisualState(job('RUNNING', 'validating')), '852:4061', 'validating-2');
  await render(getJobVisualState(job('RUNNING', 'deploying')), '852:4150', 'deploying-2');
  frame(2000); frame(2000 + motion.prototypeDelayMs + motion.durationMs);
  await act(async () => flush()); expect(document.querySelectorAll('[data-testid="mibo-composition-previous"]')).toHaveLength(0);
});
test('stopped real Job subscription rejects a late RUNNING read after cancellation', async () => {
  let resolve!: (value: any) => void; const updates: any[] = [];
  const stop = subscribeJob('j', (v: any) => {updates.push(v);}, {readJob: () => new Promise<any>(r => {resolve = r;}), appState: {currentState: 'active', addEventListener: () => ({remove: () => {}})}});
  stop(); resolve(job('RUNNING', 'building')); await Promise.resolve(); await Promise.resolve(); expect(updates).toEqual([]);
});

test('matched source spring reverses twice without resetting its presented pose or velocity', async () => {
  const before = getMiboStageLayout(getJobVisualState(job('RUNNING', 'building')), false, 375, '849:3972').primaryCharacter;
  const after = getMiboStageLayout(getJobVisualState(job('RUNNING', 'validating')), false, 375, '852:4061').primaryCharacter;
  expect(before.name).toBe(after.name);
  await render(getJobVisualState(job('RUNNING', 'building')), '849:3972', 'building');
  await render(getJobVisualState(job('RUNNING', 'validating')), '852:4061', 'validating');
  const motion = getSourceMotion('849:3972', 'AFTER_TIMEOUT', '852:4061')!;
  const pose = (base: typeof before) => {
    const s = style('mibo-cat'); return {x: base.transform.m02 + s.transform.find((v: any) => 'translateX' in v).translateX,
      width: base.size.x * s.transform.find((v: any) => 'scaleX' in v).scaleX};
  };
  frame(0); const now = motion.prototypeDelayMs + motion.durationMs * .25;
  frame(now - .001); const prior = pose(after); frame(now); const value = pose(after);
  await render(getJobVisualState(job('RUNNING', 'building')), '849:3972', 'building-reverse');
  frame(now); expect(pose(before).x).toBeCloseTo(value.x, 7); expect(pose(before).width).toBeCloseTo(value.width, 7);
  frame(now + motion.prototypeDelayMs + .001);
  expect((pose(before).x - value.x) / .001).toBeCloseTo((value.x - prior.x) / .001, 4);
  const reversed = pose(before);
  await render(getJobVisualState(job('RUNNING', 'validating')), '852:4061', 'validating-reverse');
  frame(now + motion.prototypeDelayMs + .001); expect(pose(after).x).toBeCloseTo(reversed.x, 7);
  await act(async () => flush());
});
