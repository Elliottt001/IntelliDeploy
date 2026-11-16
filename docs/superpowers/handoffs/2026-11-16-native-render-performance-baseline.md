# Native Render Performance Baseline

Date: 2026-11-16

## Identity

- Source commit: `46f1f0fa7f0af08e7c3b3db55cc2917815962211`
- Simulator: `iPhone 18 Pro`, iOS `27.0`
- Simulator UDID: `5B9D3B60-8D3A-4A29-810A-445B00CBF19F`
- Viewport: `402 x 874`
- DPR: `3`
- Figma source SHA-256: `378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e`
- Evidence SHA-256: `170cc0abb0fa41a8af0e3195e4165f3114b9be533415f0fa10498d40e1950a98`
- Manifest SHA-256: `fc61807a244277c6852b20c0ed6ae042e6fc8d03ca355896527b253e14dc1000`

## Evidence

The ignored evidence directory is `frontend/artifacts/native-render-performance/before/`. Its validated `manifest.json` contains 30 frames: six deterministic scenarios sampled at progress `0`, `0.25`, `0.5`, `0.75`, and `1`.

The ten-second pre-change profile records:

- captures: `18`
- synchronous compositions: `38`
- RAF callbacks: `18`

These nonzero values are the immutable before baseline, not target values.

## Commands

```bash
INTELLIDEPLOY_FIGMA_SOURCE=/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221 npm --workspace frontend test -- --run tests/nativeRenderBaselineManifest.test.ts tests/nativeGroupScene.test.ts tests/sourceMotionCurve.test.ts
INTELLIDEPLOY_FIGMA_SOURCE=/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221 node frontend/scripts/capture-native-render-baseline.mjs --phase before --output frontend/artifacts/native-render-performance/before
```

Both commands passed. The fixture Release build succeeded, installed on the fixed simulator, emitted all 30 frame records, and produced a manifest accepted by `validateNativeRenderBaselineManifest`.

## iOS 27 Harness Compatibility

The generated Expo iOS shell used an AppDelegate-only lifecycle and iOS 27 terminated it before React Native started. The baseline harness now applies a tested, idempotent UIScene compatibility patch to the ignored generated shell before fixture builds. This changes neither production React components nor visual/motion inputs; it only lets the mandated simulator run the fixture.

Android native visual and performance evidence remains `NOT_RUN` because no Android device is available.
