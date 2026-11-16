import { expect, test } from 'vitest';

import { compareNativeRenderBaselines } from '../scripts/compare-native-render-baselines.mjs';

const hash = (character: string) => character.repeat(64);
const manifest = (overrides: Record<string, unknown> = {}) => ({
  schema: 1, phase: 'before', gitCommit: 'a'.repeat(40),
  simulator: { udid: 'device', runtime: 'iOS 27.0', model: 'iPhone 18 Pro', viewport: { width: 402, height: 874 }, dpr: 3 },
  sourceHashes: { figma: hash('b'), evidence: hash('c') },
  frames: [0, .25, .5, .75, 1].map(progress => ({ scenario: 'route-slide', progress, pngSha256: hash('d'), rgbaSha256: hash('e') })),
  metrics: { idleSeconds: 10, captures: 18, compositions: 38, rafCallbacks: 18 },
  activeCadence: { fps: 30, samples: 31, durationMs: 1000 },
  androidNative: { status: 'NOT_RUN', device: null },
  ...overrides,
});

test('accepts identical pixels and complete animation samples with zero idle work', () => {
  const before = manifest();
  const after = manifest({ phase: 'after', gitCommit: 'f'.repeat(40), metrics: { idleSeconds: 10, captures: 0, compositions: 0, rafCallbacks: 0 } });
  expect(compareNativeRenderBaselines(before, after).ok).toBe(true);
});

test('rejects one changed unmasked pixel', () => {
  const before = manifest();
  const after = manifest({ phase: 'after', metrics: { idleSeconds: 10, captures: 0, compositions: 0, rafCallbacks: 0 } });
  const pngComparisons = new Map([
    ['route-slide:0', { status: 'FAIL', meanAbsoluteError: 1 / 1000, changedPixelRatio: 1 / 1000 }],
  ]);
  expect(compareNativeRenderBaselines(before, after, { pngComparisons }).errors.join('\n')).toMatch(/PNG/i);
});

test('rejects missing 25/50/75 percent animation frames', () => {
  const before = manifest();
  const after = manifest({ phase: 'after', frames: (before.frames as any[]).filter(frame => frame.progress === 0 || frame.progress === 1), metrics: { idleSeconds: 10, captures: 0, compositions: 0, rafCallbacks: 0 } });
  expect(compareNativeRenderBaselines(before, after).errors.join('\n')).toMatch(/sample|frame/i);
});

test('rejects any idle capture, composition or RAF after settle', () => {
  const before = manifest();
  const after = manifest({ phase: 'after', metrics: { idleSeconds: 10, captures: 1, compositions: 1, rafCallbacks: 1 } });
  expect(compareNativeRenderBaselines(before, after).errors.join('\n')).toMatch(/idle/i);
});

test('rejects active capture cadence below the before baseline', () => {
  const before = manifest({ activeCadence: undefined });
  const after = manifest({
    phase: 'after',
    metrics: { idleSeconds: 10, captures: 0, compositions: 0, rafCallbacks: 0 },
    activeCadence: { fps: 1.7, samples: 18, durationMs: 10_000 },
  });
  expect(compareNativeRenderBaselines(before, after).errors.join('\n')).toMatch(/active.*cadence/i);
});

test('rejects Android evidence falsely marked PASS without a device record', () => {
  const before = manifest();
  const after = manifest({ phase: 'after', metrics: { idleSeconds: 10, captures: 0, compositions: 0, rafCallbacks: 0 }, androidNative: { status: 'PASS', device: null } });
  expect(compareNativeRenderBaselines(before, after).errors.join('\n')).toMatch(/Android/i);
});

test('uses the authorized PNG comparison for screenshot frames instead of raw file hashes', () => {
  const before = manifest({
    frames: [{ scenario: 'home-closed', progress: 0, pngSha256: hash('d'), rgbaSha256: hash('d'), rgbaEvidence: 'PNG_FALLBACK' }],
  });
  const after = manifest({
    phase: 'after',
    frames: [{ scenario: 'home-closed', progress: 0, pngSha256: hash('f'), rgbaSha256: hash('f'), rgbaEvidence: 'PNG_FALLBACK' }],
    metrics: { idleSeconds: 10, captures: 0, compositions: 0, rafCallbacks: 0 },
  });
  const pngComparisons = new Map([['home-closed:0', { status: 'PASS', meanAbsoluteError: 0, changedPixelRatio: 0 }]]);
  expect(compareNativeRenderBaselines(before, after, { pngComparisons }).ok).toBe(true);
});
