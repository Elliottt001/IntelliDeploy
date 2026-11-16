# Mobile Native Render Performance Acceptance

日期：2026-11-16

## Identity

- Before baseline commit: `46f1f0fa7f0af08e7c3b3db55cc2917815962211`.
- Implemented task commits through the final gate: `c26455d`, `309c9fd`, `11bd1c0`, `104b978`, `b4eadfe`, `ee13429`.
- Before manifest SHA-256: `fc61807a244277c6852b20c0ed6ae042e6fc8d03ca355896527b253e14dc1000`.
- After manifest SHA-256: `700ad762ca0e6d5cce64176f798b37452015a31572814253e961090dbffda846`.
- Comparison report SHA-256: `d96a83086069297f0f3200bdb5409aa03f645037237bad21eb424ce705772e16`.
- Original Figma source SHA-256: `378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e`.
- Render evidence source SHA-256: `170cc0abb0fa41a8af0e3195e4165f3114b9be533415f0fa10498d40e1950a98`.

The after manifest records `b4eadfe943079633537718d87ffb9a2fa8198f7f` because evidence was captured from the final uncommitted Task 6 working tree. The final delivery commit is recorded in Git history; the immutable source and evidence hashes above bind the captured visual inputs.

## Acceptance Results

- Static and temporal visual parity: `PASS`. The comparator covered 30 frames across six scenarios at `0/25/50/75/100%`. All ten pure Skia fixture RGBA hashes matched byte-for-byte. Remaining screenshots passed the pre-existing authorized masks and thresholds; no mask or threshold was added or relaxed.
- Animation sequence: `PASS`. Motion Playwright passed `8/8`, including start/middle/end, interruption, reversal, reduced motion, and canonical SMART behavior. Component Playwright passed `15/15`.
- Idle native work: `PASS`. On `iPhone 18 Pro / iOS 27.0`, the settled ten-second window recorded `captures=0`, `compositions=0`, and `rafCallbacks=0`.
- Active capture cadence: `PASS`. The final native run published 31 samples in `7772.6966ms`, or `3.8597 FPS`, above the immutable before publication baseline of `18/10s = 1.8 FPS`. A deterministic coordinator test separately locks the continuous lease scheduling timeline to `1000/30` after the initial invalidation.
- Same-turn navigation: `PASS`. `sourceRouteImmediateNavigation.test.tsx` proves the steady-state route callback executes in the same JS turn and does not invoke capture. Native pointer events remain disabled until the complete root/shared presentation set is published; presentation cache ownership, cancellation, and native boundary tests passed.
- Native composition boundary: `PASS`. React render/useMemo no longer performs scene composition. Composition runs through the UI worklet using the Raster Skia surface required for byte-identical legacy RGBA output.
- Resource ownership: `PASS`. Output `SkImage` and backing `SkSurface` are retained and released as a pair. Replacement, stale generation, diagnostic copy, unmount, and fixture frame-transition paths are covered by tests. The final native fixture completed without the former invalid-view-tag crash.
- iOS simulator: `PASS`. Fresh 30-frame capture, strict comparator, and Release `xcodebuild` all passed on UDID `5B9D3B60-8D3A-4A29-810A-445B00CBF19F`.
- Android static build: `PASS`. Local `assembleRelease` completed without installing, launching, publishing, uploading, or calling the embedded endpoint. APK SHA-256 is `b3c2747a8f85a6ab614513e5df4843742a27879e9f4f4126d1efefaceeb09877`, size `254959529` bytes, application ID `cn.elliotttzhang.intellideploy`, version `1 / 1.0.0`, `minSdk=24`, `targetSdk=36`, and ABIs `arm64-v8a`, `armeabi-v7a`, `x86`, `x86_64`.
- Android native visual/performance: `NOT_RUN`. No Android device was available. Static build success is not treated as native runtime evidence.

## Verification

- Vitest: `55/55` files passed; `318` tests passed and `2` skipped.
- TypeScript: `tsc --noEmit` passed.
- Expo export: web, iOS, and Android bundles exported successfully.
- Mobile E2E: `199 passed / 27 failed`. The 27 failures are unchanged unrelated repository prerequisites: 26 missing formal visual snapshots and one missing historical read-only file at `../.superpowers/sdd/2026-11-13-mobile-frontend-source-alignment/capability-final-readonly.json`.
- Known non-blocking tool warnings: Expo reports installed React Native package versions differ from its recommended versions; Gradle reports deprecated features for Gradle 10 compatibility.

## Residual Risk

Android device-only rendering, touch latency, and runtime resource behavior remain unverified and must stay `NOT_RUN` until a real Android device is available. No production deployment or remote service operation was performed.
