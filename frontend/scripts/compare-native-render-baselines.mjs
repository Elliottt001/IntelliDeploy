#!/usr/bin/env node
import { createRequire } from 'node:module';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import { validateNativeRenderBaselineManifest } from './native-render-baseline-contract.mjs';

const require = createRequire(import.meta.url);
const { PNG } = require('pngjs');
const { comparePixels } = require('./mobile-visual-contract.cjs');

const stable = value => JSON.stringify(value);
const frameKey = frame => `${frame.scenario}:${frame.progress}`;

export function compareNativeRenderBaselines(beforeValue, afterValue, { pngComparisons } = {}) {
  const before = validateNativeRenderBaselineManifest(beforeValue);
  const after = validateNativeRenderBaselineManifest(afterValue);
  const errors = [];
  if (before.phase !== 'before') errors.push('baseline phase must be before');
  if (after.phase !== 'after') errors.push('candidate phase must be after');
  for (const field of ['simulator', 'sourceHashes']) {
    if (stable(before[field]) !== stable(after[field])) errors.push(`${field} changed`);
  }
  const beforeFrames = new Map(before.frames.map(frame => [frameKey(frame), frame]));
  const afterFrames = new Map(after.frames.map(frame => [frameKey(frame), frame]));
  if (stable([...beforeFrames.keys()].sort()) !== stable([...afterFrames.keys()].sort())) errors.push('scenario/progress frame samples changed or are incomplete');
  for (const [key, expected] of beforeFrames) {
    const actual = afterFrames.get(key);
    if (!actual) continue;
    const rgbaEvidence = expected.rgbaEvidence ?? (expected.scenario.startsWith('glass-') ? 'FIXTURE' : 'PNG_FALLBACK');
    if (rgbaEvidence === 'FIXTURE' && actual.rgbaSha256 !== expected.rgbaSha256) errors.push(`${key} RGBA pixels changed`);
    if (rgbaEvidence === 'FIXTURE' || expected.pngEvidence === 'INVALID_BOOT_SPLASH') continue;
    const png = pngComparisons?.get(key);
    if (png) {
      if (png.status !== 'PASS') errors.push(`${key} PNG pixels changed`);
    } else if (actual.pngSha256 !== expected.pngSha256) {
      errors.push(`${key} PNG pixels changed`);
    }
  }
  for (const field of ['captures', 'compositions', 'rafCallbacks']) {
    if (after.metrics[field] !== 0) errors.push(`idle ${field} must be zero, received ${after.metrics[field]}`);
  }
  const requiredActiveFps = before.activeCadence?.fps ?? (before.metrics.captures / before.metrics.idleSeconds);
  if (after.activeCadence.fps < requiredActiveFps) {
    errors.push(`active capture cadence fell below baseline: ${after.activeCadence.fps} < ${requiredActiveFps} FPS`);
  }
  const android = after.androidNative ?? { status: 'NOT_RUN', device: null };
  if (android.status === 'PASS' && !android.device) errors.push('Android PASS requires a real device record');
  if (!android.device && android.status !== 'NOT_RUN') errors.push('Android without a device must remain NOT_RUN');
  return {
    ok: errors.length === 0,
    errors,
    beforeCommit: before.gitCommit,
    afterCommit: after.gitCommit,
    comparedFrames: beforeFrames.size,
    activeCadence: { requiredFps: requiredActiveFps, measured: after.activeCadence },
  };
}

async function comparePngFiles(before, after, beforePath, afterPath) {
  const comparisons = new Map();
  const beforeDirectory = dirname(beforePath);
  const afterDirectory = dirname(afterPath);
  const afterFrames = new Map(after.frames.map(frame => [frameKey(frame), frame]));
  for (const expected of before.frames) {
    const rgbaEvidence = expected.rgbaEvidence ?? (expected.scenario.startsWith('glass-') ? 'FIXTURE' : 'PNG_FALLBACK');
    if (rgbaEvidence === 'FIXTURE' || expected.pngEvidence === 'INVALID_BOOT_SPLASH') continue;
    const actual = afterFrames.get(frameKey(expected));
    if (!actual) continue;
    const beforePng = PNG.sync.read(await readFile(join(beforeDirectory, expected.png)));
    const afterPng = PNG.sync.read(await readFile(join(afterDirectory, actual.png)));
    if (beforePng.width !== afterPng.width || beforePng.height !== afterPng.height) {
      comparisons.set(frameKey(expected), { status: 'FAIL', reason: 'dimensions changed' });
      continue;
    }
    comparisons.set(frameKey(expected), comparePixels(
      beforePng.data,
      afterPng.data,
      beforePng.width,
      beforePng.height,
      before.simulator.dpr,
    ));
  }
  return comparisons;
}

async function main() {
  const [beforePath, afterPath, reportPath] = process.argv.slice(2);
  if (!beforePath || !afterPath) throw new Error('Usage: compare-native-render-baselines.mjs <before> <after> [report]');
  const before = JSON.parse(await readFile(beforePath, 'utf8'));
  const after = JSON.parse(await readFile(afterPath, 'utf8'));
  const pngComparisons = await comparePngFiles(before, after, beforePath, afterPath);
  const report = {
    ...compareNativeRenderBaselines(before, after, { pngComparisons }),
    pngComparisons: Object.fromEntries(pngComparisons),
  };
  if (reportPath) await writeFile(reportPath, `${JSON.stringify(report, null, 2)}\n`);
  console.log(JSON.stringify(report, null, 2));
  if (!report.ok) process.exitCode = 1;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
