import { describe, expect, test } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { validateNativeRenderBaselineManifest } from '../scripts/native-render-baseline-contract.mjs';

describe('native render baseline manifest', () => {
  test('requires immutable device, source, frame and performance evidence', () => {
    expect(() => validateNativeRenderBaselineManifest({
      schema: 1,
      phase: 'before',
      gitCommit: 'a'.repeat(40),
      simulator: {
        udid: '5B9D3B60-8D3A-4A29-810A-445B00CBF19F',
        runtime: 'iOS 27.0',
        model: 'iPhone 18 Pro',
        viewport: { width: 402, height: 874 },
        dpr: 3,
      },
      sourceHashes: { figma: 'b'.repeat(64), evidence: 'c'.repeat(64) },
      frames: [{
        scenario: 'glass-nested',
        progress: 0.5,
        pngSha256: 'd'.repeat(64),
        rgbaSha256: 'e'.repeat(64),
      }],
      metrics: {
        idleSeconds: 10,
        captures: 300,
        compositions: 300,
        rafCallbacks: 600,
      },
    })).not.toThrow();
  });

  test('rejects a baseline without fixed simulator identity or frame hashes', () => {
    expect(() => validateNativeRenderBaselineManifest({
      schema: 1,
      phase: 'before',
    })).toThrow(/simulator/);
  });

  test('requires measured active cadence evidence for an after manifest', () => {
    expect(() => validateNativeRenderBaselineManifest({
      schema: 1,
      phase: 'after',
      gitCommit: 'a'.repeat(40),
      simulator: {
        udid: 'device', runtime: 'iOS 27.0', model: 'iPhone 18 Pro',
        viewport: { width: 402, height: 874 }, dpr: 3,
      },
      sourceHashes: { figma: 'b'.repeat(64), evidence: 'c'.repeat(64) },
      frames: [{ scenario: 'glass-nested', progress: 0, pngSha256: 'd'.repeat(64), rgbaSha256: 'e'.repeat(64) }],
      metrics: { idleSeconds: 10, captures: 0, compositions: 0, rafCallbacks: 0 },
    })).toThrow(/active cadence/i);
  });
});

test('native multiple-prefix fixture has exactly one diagnostic scene publisher', () => {
  const source = readFileSync(resolve(process.cwd(), 'e2e/component-fixture-app/native-render-baseline.native.tsx'), 'utf8');
  expect(source).not.toContain('underlay={scene}>{scene}');
  expect(source).toContain('underlay={underlayScene}>{visibleScene}');
  expect(source).toContain('</LiveGlassBackdrop>\n    <View style={styles.diagnostic}>{diagnosticScene}</View>');
});

test('native batch fixture waits for backdrop captures before replacing a frame', () => {
  const source = readFileSync(resolve(process.cwd(), 'e2e/component-fixture-app/native-render-baseline.native.tsx'), 'utf8');
  expect(source).toContain('await coordinator.whenIdle()');
});
