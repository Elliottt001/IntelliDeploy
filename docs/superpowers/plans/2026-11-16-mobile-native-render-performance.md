# Mobile Native Render Performance Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Remove idle multi-capture polling, synchronous React-render Skia composition, and route-click snapshot waits without changing current native pixels or source-motion time sequences.

**Architecture:** A single `BackdropCaptureCoordinator` owns capture invalidation and continuous leases for the native view tree. Native Figma scenes compile immutable geometry/effects once and update dynamic backdrop images through Skia/Reanimated shared values outside React render. `PresentationCache` proactively stores committed page and shared-node snapshots so `SourceRouteTransition` can navigate in the same JS turn while reusing the existing motion model.

**Tech Stack:** Expo 55, React Native 0.83, React 19, React Native Skia 2.4.18, Reanimated 4.2.1, Vitest 5, Playwright, Xcode/iOS 27 simulator, Android Gradle release build.

**Spec:** `docs/superpowers/specs/2026-11-16-mobile-native-render-performance-design.md`

## Global Constraints

- Preserve the current visual output; do not repair or relabel the historical `10 PASS / 16 FAIL` Figma pixel report.
- Preserve every source animation's complete time sequence, duration, easing, direction, z-order, glass input, cancellation, reversal, rapid replacement, AppState, and reduced-motion behavior.
- Do not change Figma source data, source evidence hashes, the 26-state manifest, existing pixel masks, or comparator thresholds.
- Do not disable or simplify GLASS, NOISE, blur, shadows, gradients, masks, clipping, or blending.
- Do not reduce capture resolution, DPR, or active source-animation capture cadence below the existing 30 FPS timeline.
- Do not add backend, database, API, shared DTO, billing, auth, deployment, production, or release changes.
- Use `iPhone 18 Pro` simulator UDID `5B9D3B60-8D3A-4A29-810A-445B00CBF19F` on iOS 27.0 for before/after native evidence.
- Android native frame-time and pixel evidence remains `NOT_RUN` without an Android device; never present iOS simulator evidence as Android evidence.
- Preserve unrelated workspace changes, especially existing icon files and `frontend/assets/icon-backup/`.

## Review Focus

- A content update that does not trigger `onLayout` must still invalidate exactly its capture node and downstream dependents; Task 3 adds a committed-content revision test.
- An animation cancelled, reversed, backgrounded, or replaced in the same frame must release its continuous lease exactly once; Task 3 adds lifecycle tests.
- A stale route presentation with matching route but wrong DPR, viewport, layout revision, or content revision must be rejected; Task 5 tests every key field.
- A capture or UI-thread composition that completes after generation replacement must dispose its image and never publish it; Tasks 2 and 4 test late success and late failure.
- A native scene containing nested GLASS, NOISE, mask, group blur, and multiple prior backdrops must remain byte-identical to the legacy oracle; Task 4 adds a combined fixture, not only isolated effects.

---

### Task 1: Freeze the Current Native Visual and Performance Baseline

**Files:**
- Create: `frontend/e2e/component-fixture-app/native-render-baseline.native.tsx`
- Create: `frontend/e2e/component-fixture-app/native-render-baseline.tsx`
- Create: `frontend/scripts/capture-native-render-baseline.mjs`
- Create: `frontend/scripts/native-render-baseline-contract.mjs`
- Create: `frontend/tests/nativeRenderBaselineManifest.test.ts`
- Create generated evidence directory at execution time: `frontend/artifacts/native-render-performance/before/`
- Create execution record at execution time: `docs/superpowers/handoffs/2026-11-16-native-render-performance-baseline.md`
- Read: `frontend/e2e/component-fixture-app/glass-native.native.tsx`
- Read: `frontend/e2e/component-fixture-app/motion.tsx`
- Read: `frontend/e2e/mobile-source-acceptance.spec.ts`

**Interfaces:**
- Produces: immutable `NativeRenderBaselineManifest` consumed by Task 6.
- Produces: before-change PNG hashes, RGBA fixture hashes, motion sample records, and idle/active capture metrics.
- Does not modify production component imports or behavior.

- [ ] **Step 1: Write the failing manifest-contract test**

```ts
import { describe, expect, test } from 'vitest';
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
      frames: [{ scenario: 'glass-nested', progress: 0.5, pngSha256: 'd'.repeat(64), rgbaSha256: 'e'.repeat(64) }],
      metrics: { idleSeconds: 10, captures: 300, compositions: 300, rafCallbacks: 600 },
    })).not.toThrow();
  });

  test('rejects a baseline without fixed simulator identity or frame hashes', () => {
    expect(() => validateNativeRenderBaselineManifest({ schema: 1, phase: 'before' })).toThrow(/simulator/);
  });
});
```

- [ ] **Step 2: Run the test and verify RED**

Run:

```bash
npm --workspace frontend test -- --run tests/nativeRenderBaselineManifest.test.ts
```

Expected: FAIL because `native-render-baseline-contract.mjs` and the validator do not exist.

- [ ] **Step 3: Add the baseline contract and deterministic native fixture**

Create `frontend/scripts/native-render-baseline-contract.mjs` with:

```js
export function validateNativeRenderBaselineManifest(value) {
  if (value?.schema !== 1 || !['before', 'after'].includes(value.phase)) throw new Error('invalid schema or phase');
  if (!/^[a-f0-9]{40}$/.test(value.gitCommit ?? '')) throw new Error('gitCommit is required');
  if (!value.simulator?.udid || !value.simulator?.runtime || !value.simulator?.model) throw new Error('simulator identity is required');
  if (!(value.simulator.viewport?.width > 0) || !(value.simulator.viewport?.height > 0) || !(value.simulator.dpr > 0)) throw new Error('simulator viewport and DPR are required');
  if (!value.frames?.length || value.frames.some((frame) => !/^[a-f0-9]{64}$/.test(frame.pngSha256 ?? '') || !/^[a-f0-9]{64}$/.test(frame.rgbaSha256 ?? ''))) throw new Error('frame hashes are required');
  if (!(value.metrics?.idleSeconds >= 10)) throw new Error('ten-second idle metrics are required');
  return value;
}
```

The native fixture must expose fixed scenarios through route params rather than wall-clock interaction:

```ts
type BaselineScenario =
  | 'glass-nested'
  | 'glass-multiple-prefixes'
  | 'home-closed'
  | 'home-card-expanded'
  | 'route-slide'
  | 'route-smart';

type BaselineQuery = {
  scenario: BaselineScenario;
  progress: '0' | '0.25' | '0.5' | '0.75' | '1';
};
```

It must render existing production components with deterministic fixture data, report RGBA hashes and metrics through visible selectable text plus `console.log('NATIVE_RENDER_BASELINE', json)`, and never add a production route.

- [ ] **Step 4: Implement the capture script**

`capture-native-render-baseline.mjs` must:

1. Refuse to run if tracked changes exist in `frontend/components/mobile/`, `frontend/features/home/`, or `frontend/app/_layout.tsx` beyond the known baseline-harness files.
2. Boot the fixed simulator.
3. build/install the component fixture in Release configuration.
4. Open every scenario/progress deep link.
5. Capture `xcrun simctl io <udid> screenshot` PNGs.
6. Collect `NATIVE_RENDER_BASELINE` and `NATIVE_GLASS_PROFILE` log records.
7. Hash every PNG/RGBA payload and write `manifest.json` only after `validateNativeRenderBaselineManifest` succeeds.

Use these commands inside the script, with `spawnSync` argument arrays rather than shell interpolation:

```bash
xcrun simctl boot 5B9D3B60-8D3A-4A29-810A-445B00CBF19F
xcodebuild -workspace frontend/ios/IntelliDeploy.xcworkspace -scheme IntelliDeploy -configuration Release -sdk iphonesimulator -destination id=5B9D3B60-8D3A-4A29-810A-445B00CBF19F -derivedDataPath frontend/.native-baseline-derived build
xcrun simctl install 5B9D3B60-8D3A-4A29-810A-445B00CBF19F frontend/.native-baseline-derived/Build/Products/Release-iphonesimulator/IntelliDeploy.app
```

Build environment:

```text
INTELLIDEPLOY_COMPONENT_FIXTURE=1
INTELLIDEPLOY_BUILD_PROFILE=internal
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:9199
```

Pass these values through the `env` option of the `xcodebuild` `spawnSync` call together with `...process.env`; do not rely on the caller's shell having exported them. The fixture URL is loopback-only and the script must not contact an external or production service.

- [ ] **Step 5: Run the focused tests and collect the immutable before baseline**

Run:

```bash
npm --workspace frontend test -- --run tests/nativeRenderBaselineManifest.test.ts tests/nativeGroupScene.test.ts tests/sourceMotionCurve.test.ts
node frontend/scripts/capture-native-render-baseline.mjs --phase before --output frontend/artifacts/native-render-performance/before
```

Expected:
- Tests PASS.
- Manifest validates.
- Each scenario has all five progress samples where applicable.
- Baseline records nonzero idle captures/compositions from the current implementation; do not reinterpret those as desired values.

- [ ] **Step 6: Record the baseline evidence and commit only the harness/record**

Write the manifest hash, simulator identity, commands, outcomes, and generated artifact paths to `docs/superpowers/handoffs/2026-11-16-native-render-performance-baseline.md`. Generated PNGs remain ignored; the handoff stores their SHA-256 values.

```bash
git add -f frontend/e2e/component-fixture-app/native-render-baseline.native.tsx frontend/e2e/component-fixture-app/native-render-baseline.tsx frontend/scripts/capture-native-render-baseline.mjs frontend/scripts/native-render-baseline-contract.mjs frontend/tests/nativeRenderBaselineManifest.test.ts docs/superpowers/handoffs/2026-11-16-native-render-performance-baseline.md
git commit -m "test: freeze native render performance baseline"
```

---

### Task 2: Add the Dependency-Aware Capture Coordinator

**Files:**
- Create: `frontend/components/mobile/glass/backdropCaptureCoordinator.ts`
- Create: `frontend/tests/backdropCaptureCoordinator.test.ts`
- Modify: `frontend/components/mobile/glass/liveBackdropCapture.ts`
- Modify: `frontend/tests/liveGlassBackdrop.test.tsx`

**Interfaces:**
- Produces `createBackdropCaptureCoordinator<TImage>()`.
- Consumes injected `requestFrame`, `cancelFrame`, `now`, and image disposal functions so scheduling is deterministic in tests.
- Task 3 consumes `register`, `invalidate`, `acquireContinuous`, `updateGeneration`, `subscribe`, and `dispose`.

Define the public interface exactly:

```ts
export type CaptureInvalidationReason =
  | 'content' | 'layout' | 'motion' | 'scroll' | 'gesture' | 'viewport' | 'app-state';

export type CaptureRegistration<TImage> = {
  id: string;
  dependencies: readonly string[];
  capture: () => Promise<TImage | null>;
  publish: (image: TImage | null, revision: number) => void;
};

export type CaptureMetricEvent = {
  type: 'raf-requested' | 'capture-started' | 'capture-published' | 'capture-discarded' | 'capture-failed' | 'lease-acquired' | 'lease-released';
  id?: string;
  generation: number;
  revision?: number;
  reason?: CaptureInvalidationReason;
  durationMs?: number;
  liveResources?: number;
};

export type BackdropCaptureCoordinator<TImage extends { dispose(): void }> = {
  register(node: CaptureRegistration<TImage>): () => void;
  invalidate(id: string, reason: CaptureInvalidationReason): void;
  acquireContinuous(id: string, reason: 'motion' | 'scroll' | 'gesture'): () => void;
  updateGeneration(reason: 'viewport' | 'app-state'): void;
  subscribe(listener: (event: CaptureMetricEvent) => void): () => void;
  dispose(): void;
};
```

- [ ] **Step 1: Write RED tests for idle shutdown, topology, coalescing, leases, and stale results**

Use a fake frame scheduler and deferred capture promises. Required tests:

```ts
test('stops requesting frames when every node is clean and no lease remains', async () => {});
test('captures dirty dependencies before their downstream nodes once per frame', async () => {});
test('coalesces repeated invalidation while a capture is busy', async () => {});
test('rejects dependency cycles during registration', () => {});
test('blocks a dirty node until a dependency registered later becomes available', async () => {});
test('a local invalidation does not capture unrelated nodes', async () => {});
test('nested continuous leases release exactly once across cancel and dispose', async () => {});
test('late success and late failure from an old generation never publish', async () => {});
```

The first test must assert the exact frame count:

```ts
expect(scheduler.pending()).toBe(0);
expect(metrics.filter((event) => event.type === 'raf-requested')).toHaveLength(1);
```

- [ ] **Step 2: Run RED**

```bash
npm --workspace frontend test -- --run tests/backdropCaptureCoordinator.test.ts tests/liveGlassBackdrop.test.tsx
```

Expected: FAIL because the coordinator does not exist.

- [ ] **Step 3: Implement the minimal coordinator**

Implementation rules:

- Store nodes in a `Map<string, InternalNode<TImage>>`.
- Recompute a stable topological order on registration/unregistration; reject duplicate IDs, self-dependencies, and cycles.
- Permit dependencies to register in either React effect order. A node with an unresolved dependency remains blocked and cannot capture; registering the dependency unblocks it, while a frame that still contains an unresolved dirty node emits a deterministic error instead of publishing an incomplete prefix.
- `invalidate` increments one logical revision, marks the node dirty, propagates only to reverse dependents, and requests one frame.
- A frame processes dirty nodes in topological order with per-node single-flight ownership.
- A continuous lease marks its node and dependents dirty at the existing `1000 / 30` cadence; leases are ref-counted by unique token.
- After the last dirty capture publishes and the last lease releases, do not request another RAF.
- `updateGeneration` invalidates pending results, clears published ownership through existing `liveBackdropCapture` semantics, and schedules only nodes still registered.
- Metric events contain IDs, revisions, reason, duration, and resource counts only.

- [ ] **Step 4: Run coordinator tests GREEN**

```bash
npm --workspace frontend test -- --run tests/backdropCaptureCoordinator.test.ts tests/liveGlassBackdrop.test.tsx
```

Expected: PASS with zero unhandled promises and fake scheduler pending count zero after cleanup.

- [ ] **Step 5: Run related ownership regression tests**

```bash
npm --workspace frontend test -- --run tests/nativeFrameResources.test.ts tests/liveGlassTopology.test.tsx
npm --workspace frontend run typecheck
```

Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add frontend/components/mobile/glass/backdropCaptureCoordinator.ts frontend/components/mobile/glass/liveBackdropCapture.ts frontend/tests/backdropCaptureCoordinator.test.ts frontend/tests/liveGlassBackdrop.test.tsx
git commit -m "feat: coordinate native backdrop captures"
```

---

### Task 3: Integrate Demand-Driven Capture and Explicit Invalidation

**Files:**
- Create: `frontend/components/mobile/glass/BackdropCaptureProvider.native.tsx`
- Create: `frontend/components/mobile/glass/BackdropCaptureProvider.tsx`
- Create: `frontend/components/mobile/glass/useBackdropInvalidation.native.ts`
- Create: `frontend/components/mobile/glass/useBackdropInvalidation.ts`
- Modify: `frontend/app/_layout.tsx`
- Modify: `frontend/components/mobile/glass/LiveGlassBackdrop.native.tsx`
- Modify: `frontend/components/mobile/glass/LiveGlassBackdrop.tsx`
- Modify: `frontend/components/mobile/AppBackground.native.tsx`
- Modify: `frontend/features/home/HomeMotionBackdrop.native.tsx`
- Modify: `frontend/features/home/HomeMotionBackdrop.tsx`
- Modify: `frontend/features/home/OrderedHomeCards.native.tsx`
- Modify: `frontend/features/home/OrderedHomeCards.tsx`
- Modify: `frontend/features/home/MobileHome.tsx`
- Modify: `frontend/components/mobile/useSourceMotion.ts`
- Modify: `frontend/tests/liveGlassTopology.test.tsx`
- Create: `frontend/tests/backdropCaptureIntegration.test.tsx`

**Interfaces:**
- `BackdropCaptureProvider` owns one coordinator per mounted native app tree.
- `LiveGlassBackdrop` registers one capture node and publishes its image through the existing native backdrop context contract.
- `useBackdropInvalidation(captureId)` returns explicit committed-content, layout, and continuous-activity callbacks for one registered node; dependency propagation is coordinator-owned.
- `useSourceMotion` gains optional lifecycle callbacks without changing existing callers that omit them.

Use these exact additions:

```ts
export type SourceMotionLifecycle = {
  onActiveChange?: (active: boolean) => void;
};

export function useSourceMotion(
  motion: SourceMotion | null,
  lifecycle?: SourceMotionLifecycle,
): ExistingSourceMotionResult;
```

```ts
export type BackdropInvalidationHandle = {
  contentCommitted(): void;
  layoutChanged(): void;
  begin(reason: 'motion' | 'scroll' | 'gesture'): () => void;
};
```

- [ ] **Step 1: Write RED integration tests**

Required observable behaviors:

```ts
test('eleven mounted backdrops share one coordinator and schedule no idle frame after settling', async () => {});
test('a committed text update invalidates its node without requiring onLayout', async () => {});
test('home card motion invalidates its prefix and downstream card/footer nodes but not the atmosphere', async () => {});
test('cancel, reverse, background and unmount release a motion lease exactly once', async () => {});
test('current optics and foreground remain outside their own capture root', async () => {});
test('publishing a captured image does not invalidate its own capture node again', async () => {});
```

The home dependency IDs must be literal and stable:

```text
page-atmosphere
home-content-prefix
home-card-prefix:store
home-card-prefix:products
home-card-prefix:community
home-card-prefix:profile
home-control:store
home-control:products
home-control:community
home-control:profile
home-footer-prefix
```

- [ ] **Step 2: Run RED**

```bash
npm --workspace frontend test -- --run tests/backdropCaptureIntegration.test.tsx tests/liveGlassTopology.test.tsx
```

Expected: FAIL because every backdrop still owns an independent RAF loop.

- [ ] **Step 3: Add the provider and convert `LiveGlassBackdrop`**

`BackdropCaptureProvider.native.tsx` creates one coordinator with real RAF functions and exposes it through context. The web adapter remains a transparent pass-through.

`LiveGlassBackdrop.native.tsx` must:

- remove its private RAF loop;
- register using a required `captureId` prop, parent layer IDs, and optional `additionalDependencies` for capture roots that contain nested producers outside their provider chain;
- perform the initial invalidation once registration and nonzero layout are both ready, and invalidate again only on actual layout changes;
- retain the existing `makeImageFromView(root)` capture function, generation checks, image-size validation, publication context, AppState pause, and disposal semantics;
- preserve `pointerEvents`, accessibility hiding, `mode`, `interactiveUnderlay`, and `captureStyle` exactly.

Do not attach an unconditional `useLayoutEffect` to `LiveGlassBackdrop`: publishing its image updates React state and would create a capture-publication-invalidation loop. Content producers call `contentCommitted()` from layout effects keyed only by their actual committed source inputs: atmosphere identity in `AppBackground`, source-tree/word-cloud state in `HomeMotionBackdrop`, card ordering/expanded state in `OrderedHomeCards`, and footer coordinate inputs in `MobileHome`.

- [ ] **Step 4: Wire explicit home dependencies and motion leases**

Add `captureId="home-footer-prefix"` to `HomeFooterBackdrop`, `captureId={\`home-control:${cardKey}\`}` to `HomeControlBackdrop`, and `captureId={\`home-card-prefix:${entry.card.props.card.key}\`}` to each ordered card prefix. Preserve every existing prop and child unchanged.

Use this exact dependency policy:

- `page-atmosphere` has no dependency.
- `home-content-prefix`, each `home-card-prefix:<key>`, and each `home-control:<key>` include the ordered IDs already visible through their parent backdrop context.
- `home-footer-prefix` adds `home-content-prefix`, all four `home-card-prefix:<key>` IDs, and all four `home-control:<key>` IDs because those producers live inside its scroll capture root but do not flow upward through its provider context.
- The integration test asserts exactly 11 registered IDs, rejects unknown IDs, and verifies the footer captures only after every dirty nested dependency for that revision has published.

Update `HomeControlBackdrop` to accept `cardKey`. Update its four callers with the existing `card.key`.

For Home card animation, call `useSourceMotion(motion, lifecycle)` where the false-to-true edge acquires the `home-control:<key>` lease and the true-to-false edge invokes the stored release callback exactly once. `useSourceMotion` must issue those edges for real animation start/completion, cancel, reverse replacement, reduced-motion completion, AppState backgrounding, motion replacement, and unmount. Dependency propagation updates later card prefixes and Footer without invalidating `page-atmosphere`.

The word-cloud/source-tree motion acquires `home-content-prefix`. Scroll uses `begin('scroll')` on drag start and releases after momentum end; individual `onScroll` events call `contentCommitted()` only for `home-footer-prefix` coordinate input.

- [ ] **Step 5: Run GREEN integration tests and existing topology tests**

```bash
npm --workspace frontend test -- --run tests/backdropCaptureIntegration.test.tsx tests/liveGlassTopology.test.tsx tests/sourceMotionRendered.test.tsx
npm --workspace frontend run typecheck
```

Expected: PASS. The integration test must finish with no scheduled RAF, no active lease, and all test images disposed.

- [ ] **Step 6: Run the native fixture and record the structural improvement**

Run the existing fixture in the fixed simulator for 10 seconds idle and one complete Home card animation. Record:

- idle capture count `0` after initial settle;
- idle coordinator RAF count `0`;
- active capture timestamps still follow the existing 30 FPS schedule;
- only dependent node IDs appear in the event log.

Do not compare total elapsed performance yet; Task 4 still uses the legacy synchronous compositor.

- [ ] **Step 7: Commit**

```bash
git add frontend/app/_layout.tsx frontend/components/mobile/glass/BackdropCaptureProvider.native.tsx frontend/components/mobile/glass/BackdropCaptureProvider.tsx frontend/components/mobile/glass/useBackdropInvalidation.native.ts frontend/components/mobile/glass/useBackdropInvalidation.ts frontend/components/mobile/glass/LiveGlassBackdrop.native.tsx frontend/components/mobile/glass/LiveGlassBackdrop.tsx frontend/components/mobile/AppBackground.native.tsx frontend/features/home/HomeMotionBackdrop.native.tsx frontend/features/home/HomeMotionBackdrop.tsx frontend/features/home/OrderedHomeCards.native.tsx frontend/features/home/OrderedHomeCards.tsx frontend/features/home/MobileHome.tsx frontend/components/mobile/useSourceMotion.ts frontend/tests/liveGlassTopology.test.tsx frontend/tests/backdropCaptureIntegration.test.tsx
git commit -m "fix: stop idle native backdrop polling"
```

---

### Task 4: Compile Native Scenes Once and Move Dynamic Composition Off React Render

**Files:**
- Create: `frontend/components/mobile/glass/compiledNativeScene.ts`
- Create: `frontend/components/mobile/glass/nativeSceneController.native.ts`
- Create: `frontend/components/mobile/glass/nativeSceneController.ts`
- Modify: `frontend/components/mobile/glass/nativeGroupScene.ts`
- Modify: `frontend/components/mobile/NativeFigmaScene.native.tsx`
- Modify: `frontend/e2e/component-fixture-app/glass-native.native.tsx`
- Create: `frontend/tests/compiledNativeScene.test.ts`
- Create: `frontend/tests/nativeSceneController.test.tsx`
- Modify: `frontend/tests/nativeGroupScene.test.ts`
- Modify: `frontend/tests/figmaTreeNativeSizing.test.tsx`

**Interfaces:**
- Keeps `renderNativeGroupScene` unchanged as the legacy oracle.
- Produces `compileNativeGroupScene` and `NativeSceneController`.
- Consumes the ordered `readonly NativeBackdrop[]` published by Task 3. React may observe the publication to run an effect, but `NativeSceneController.update` must immediately enqueue UI-runtime work; composition itself must never run during React render or `useMemo`.

Define exact interfaces:

```ts
export type CompiledNativeSceneProgram = {
  readonly width: number;
  readonly height: number;
  readonly dpr: number;
};

export type CompiledNativeGroupScene = {
  readonly program: CompiledNativeSceneProgram;
  dispose(): void;
};

export function compileNativeGroupScene(
  nativeApi: typeof Skia,
  node: FigmaTreeNode,
  options: Omit<NativeGroupSceneOptions, 'backdrops'>,
): CompiledNativeGroupScene;

export function composeCompiledNativeScene(
  program: CompiledNativeSceneProgram,
  backdrops: readonly NativeBackdrop[],
): SkImage;
```

Keep the program's operation union module-private. It must be a method-free discriminated union of static-picture draws, ordered backdrop draws, clips/masks, and GLASS/NOISE/effect operations containing only numbers, strings, arrays, and Skia JSI host objects; it must contain no functions, class instances, React values, refs, or mutable JS-owned resource wrappers.

```ts
export type NativeSceneController = {
  image: SharedValue<SkImage | null>;
  update(backdrops: readonly NativeBackdrop[], generation: number): void;
  dispose(): void;
};
```

- [ ] **Step 1: Write RED byte-equivalence and render-boundary tests**

Required tests:

```ts
test('compiled scene matches the legacy oracle byte for byte for nested glass, noise, mask, blur and two backdrops', async () => {});
test('static compilation does not repeat when only backdrop images change', async () => {});
test('late UI composition from an old generation disposes without publishing', async () => {});
test('NativeFigmaScene render never calls Surface.Make or renderNativeGroupScene', async () => {});
test('repeated dynamic updates retain bounded pictures, shaders and images then dispose all owned resources', async () => {});
test('the UI worklet receives only a shareable scene program and Skia JSI resources, never a JS class method or closure', async () => {});
```

The combined fixture must include:

- two ordered backdrop images;
- nested GLASS;
- group `FOREGROUND_BLUR`;
- `INNER_SHADOW` and `DROP_SHADOW`;
- gradient fill and stroke;
- mask/clip;
- seeded NOISE;
- nonidentity matrix and DPR 2.

- [ ] **Step 2: Run RED**

```bash
npm --workspace frontend test -- --run tests/compiledNativeScene.test.ts tests/nativeSceneController.test.tsx tests/nativeGroupScene.test.ts tests/figmaTreeNativeSizing.test.tsx
```

Expected: FAIL because compilation and controller modules do not exist and `NativeFigmaScene` still composes in `useMemo`.

- [ ] **Step 3: Extract immutable compilation without changing oracle output**

`compileNativeGroupScene` must reuse the current parsing, matrix, effect-filter, Shader, static group, and resource ownership functions. Move only immutable work into compilation:

- SVG path parsing and transformed path templates;
- gradient metadata;
- effect filter descriptions;
- NOISE byte generation and image creation;
- RuntimeEffect compilation;
- non-glass group SkPicture recording.

Do not modify `nativeGlassShader`, `sourceGlassModel`, `sourcePathSegments`, source effect values, or legacy `renderNativeGroupScene` output.

- [ ] **Step 4: Implement UI-runtime composition**

Use Reanimated shared values and the installed Skia worklet pattern. `CompiledNativeGroupScene` itself remains a JS-side ownership wrapper; only its method-free `program` plus Skia JSI host objects cross into the UI runtime. The worklet calls the standalone worklet-safe `composeCompiledNativeScene` function and never invokes a method or closure captured from the JS-side wrapper:

```ts
const composeOnUI = (
  output: SharedValue<SkImage | null>,
  program: CompiledNativeSceneProgram,
  backdrops: readonly NativeBackdrop[],
  generation: number,
  publishedGeneration: SharedValue<number>,
) => {
  'worklet';
  const next = composeCompiledNativeScene(program, backdrops);
  if (generation < publishedGeneration.value) {
    next.dispose();
    return;
  }
  const previous = output.value;
  output.value = next;
  publishedGeneration.value = generation;
  previous?.dispose();
};
```

Follow the installed `@shopify/react-native-skia/src/external/reanimated/textures.tsx` ownership pattern. Do not call React state setters for each image update.

All composition and image replacement/disposal jobs must be queued on the UI runtime in generation order. Controller teardown first invalidates its generation, then queues disposal of the published image; compiled pictures, shaders, and static images are released only after the controller's earlier UI jobs can no longer reference them.

- [ ] **Step 5: Convert `NativeFigmaScene`**

`NativeFigmaScene.native.tsx` must:

- compile when tree, dimensions, DPR, or world matrix changes;
- keep backdrop position measurement outside React render;
- feed backdrop images/coordinates to `NativeSceneController.update`;
- render `<Image image={controller.image} x={0} y={0} width={layoutWidth} height={height} />` using the SharedValue-supported Skia prop path;
- report metrics from controller events, not synchronous `performance.now()` around render;
- deliver existing `onImage` and `onMetrics` callbacks from completed controller publications via `runOnJS`, never by reading or composing the image during render;
- dispose the controller and compiled scene on replacement/unmount;
- preserve `pointerEvents="none"`, accessibility hiding, dimensions, `canvasRef`, `onImage`, and `onMetrics` contracts.

- [ ] **Step 6: Run GREEN equivalence and resource tests**

```bash
npm --workspace frontend test -- --run tests/compiledNativeScene.test.ts tests/nativeSceneController.test.tsx tests/nativeGroupScene.test.ts tests/nativeFrameResources.test.ts tests/figmaTreeNativeSizing.test.tsx
npm --workspace frontend run typecheck
```

Expected:
- RGBA arrays are exactly equal.
- React render sentinel records zero `Surface.Make` and zero oracle calls.
- stale generation output disposes.
- final live resource count is zero.

- [ ] **Step 7: Run the native glass fixture on the simulator**

Collect `NATIVE_GLASS_CANVAS`, `NATIVE_GLASS_PROFILE`, and new controller metrics. Compare all existing pixel probes to Task 1 before hashes. Every RGBA sample must match; idle composition count after settle must be zero.

- [ ] **Step 8: Commit**

```bash
git add frontend/components/mobile/glass/compiledNativeScene.ts frontend/components/mobile/glass/nativeSceneController.native.ts frontend/components/mobile/glass/nativeSceneController.ts frontend/components/mobile/glass/nativeGroupScene.ts frontend/components/mobile/NativeFigmaScene.native.tsx frontend/e2e/component-fixture-app/glass-native.native.tsx frontend/tests/compiledNativeScene.test.ts frontend/tests/nativeSceneController.test.tsx frontend/tests/nativeGroupScene.test.ts frontend/tests/figmaTreeNativeSizing.test.tsx
git commit -m "fix: move native scene composition off React render"
```

---

### Task 5: Cache Committed Route Presentations and Remove Click-Time Capture

**Files:**
- Create: `frontend/components/mobile/presentationCache.ts`
- Create: `frontend/components/mobile/RoutePresentationCache.native.tsx`
- Create: `frontend/components/mobile/RoutePresentationCache.tsx`
- Modify: `frontend/components/mobile/SourceRouteTransition.tsx`
- Modify: `frontend/components/mobile/sourceRouteShared.tsx`
- Modify: `frontend/components/mobile/sourceRouteSnapshot.native.tsx`
- Modify: `frontend/components/mobile/sourceRouteSnapshot.tsx`
- Modify: `frontend/app/_layout.tsx`
- Create: `frontend/tests/presentationCache.test.ts`
- Create: `frontend/tests/sourceRouteImmediateNavigation.test.tsx`
- Modify: `frontend/tests/sourceRouteNativeBoundary.test.tsx`
- Modify: `frontend/tests/sourceMotionRendered.test.tsx`
- Modify: `frontend/e2e/component-fixture-app/motion.tsx`
- Modify: `frontend/e2e/mobile-motion-integration.spec.ts`

**Interfaces:**
- Produces `PresentationCache` with explicit retain/release ownership.
- `SourceRouteTransition` consumes cached root/shared presentations and never captures in the steady-state click handler.
- `SourceRouteNode` proactively updates its cache after committed stable layouts.

Define the key and cache API exactly:

```ts
export type PresentationKey = {
  route: string;
  nodeKey: string;
  generation: number;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
  layoutRevision: number;
  contentRevision: number;
};

export type RetainedPresentation = {
  snapshot: RouteSnapshot;
  bounds: SharedBounds;
  release(): void;
};

export type PresentationCache = {
  publish(key: PresentationKey, snapshot: RouteSnapshot, bounds: SharedBounds): void;
  retain(key: PresentationKey): RetainedPresentation;
  invalidateRoute(route: string, generation: number): void;
  dispose(): void;
};
```

- [ ] **Step 1: Write RED cache-key and navigation tests**

Required tests:

```ts
test.each(['generation', 'viewportWidth', 'viewportHeight', 'dpr', 'layoutRevision', 'contentRevision'])(
  'rejects a presentation with mismatched %s',
  (field) => {},
);
test('retained snapshots survive cache replacement until release then dispose exactly once', () => {});
test('steady-state source navigation calls the route callback in the same JS turn without makeImageFromView', async () => {});
test('SMART_ANIMATE uses cached shared-node pixels and measured bounds at t=0', async () => {});
test('missing presentation fails explicitly instead of silently changing transition or capturing after click', async () => {});
test('rapid replacement and AppState cleanup release root and shared snapshots', async () => {});
test('the first interactive committed route already has root and required shared presentations', async () => {});
```

For same-turn behavior:

```ts
const order: string[] = [];
navigate(motion, () => order.push('route'));
order.push('after-call');
expect(order).toEqual(['route', 'after-call']);
expect(makeImageFromView).not.toHaveBeenCalled();
```

- [ ] **Step 2: Run RED**

```bash
npm --workspace frontend test -- --run tests/presentationCache.test.ts tests/sourceRouteImmediateNavigation.test.tsx tests/sourceRouteNativeBoundary.test.tsx tests/sourceMotionRendered.test.tsx
```

Expected: FAIL because navigation still waits for `captureRoutePresentation`.

- [ ] **Step 3: Implement cache ownership and proactive capture**

Rules:

- Publishing replaces only the cache-owned reference; retained transitions keep their own reference count.
- `retain` requires an exact key match and throws a typed `StalePresentationError` otherwise.
- Page root and registered `SourceRouteNode` presentations update after stable committed layout/content revisions through the Task 2 coordinator.
- The route provider exposes the current exact key only after root and required shared-node entries have published. The existing action remains visually and structurally unchanged, but the fixture must prove no source action becomes interactive before that initial committed cache is ready.
- Transient pressed revisions do not replace the last stable route presentation.
- viewport, DPR, route generation, AppState, and unmount invalidate affected entries.
- Diagnostics contain keys/revisions only, never pixels or user content.

- [ ] **Step 4: Convert `SourceRouteTransition` to cached presentations**

The click handler order must be:

```ts
const outgoing = presentationCache.retain(rootKey);
const shared = motion.transition === 'SMART_ANIMATE'
  ? retainRegisteredSharedPresentations()
  : [];
installTransition({ motion, outgoing, shared, generation, canonicalTarget });
callback();
```

Remove `captureRoutePresentation` calls from `navigate`. Keep the existing motion start in layout effect, offset calculation, shared-node interpolation, completion, cancellation, retired-resource cleanup, reduced motion, and AppState handling.

`captureRoutePresentation` remains available only to proactive cache producers and test fixtures; it must not be imported by the steady-state click path.

- [ ] **Step 5: Run GREEN route tests**

```bash
npm --workspace frontend test -- --run tests/presentationCache.test.ts tests/sourceRouteImmediateNavigation.test.tsx tests/sourceRouteNativeBoundary.test.tsx tests/sourceRouteTransition.test.tsx tests/sourceMotionRendered.test.tsx
npm --workspace frontend run typecheck
```

Expected: PASS; makeImageFromView call count is zero inside navigation tests.

- [ ] **Step 6: Verify complete temporal parity in the motion fixture**

Run:

```bash
npm --workspace frontend exec -- playwright test --config playwright.motion.config.ts
```

Then run the native fixture at `0`, `.25`, `.5`, `.75`, and `1` for slide and smart transitions. Compare Task 1 before hashes, bounds, opacity, direction, duration, easing samples, cancellation, reversal, rapid replacement, AppState, and resource release.

- [ ] **Step 7: Commit**

```bash
git add frontend/components/mobile/presentationCache.ts frontend/components/mobile/RoutePresentationCache.native.tsx frontend/components/mobile/RoutePresentationCache.tsx frontend/components/mobile/SourceRouteTransition.tsx frontend/components/mobile/sourceRouteShared.tsx frontend/components/mobile/sourceRouteSnapshot.native.tsx frontend/components/mobile/sourceRouteSnapshot.tsx frontend/app/_layout.tsx frontend/tests/presentationCache.test.ts frontend/tests/sourceRouteImmediateNavigation.test.tsx frontend/tests/sourceRouteNativeBoundary.test.tsx frontend/tests/sourceMotionRendered.test.tsx frontend/e2e/component-fixture-app/motion.tsx frontend/e2e/mobile-motion-integration.spec.ts
git commit -m "fix: navigate from cached native presentations"
```

---

### Task 6: Enforce Visual Parity, Performance Gates, and Final Acceptance

**Files:**
- Modify: `frontend/scripts/capture-native-render-baseline.mjs`
- Modify: `frontend/tests/nativeRenderBaselineManifest.test.ts`
- Create: `frontend/scripts/compare-native-render-baselines.mjs`
- Create: `frontend/tests/nativeRenderPerformanceGate.test.ts`
- Modify: `frontend/e2e/mobile-source-acceptance.spec.ts`
- Modify: `frontend/e2e/mobile-motion-integration.spec.ts`
- Modify: `frontend/package.json`
- Create: `docs/superpowers/handoffs/2026-11-16-mobile-native-render-performance-acceptance.md`
- Create generated evidence directory at execution time: `frontend/artifacts/native-render-performance/after/`

**Interfaces:**
- Consumes Task 1 `before/manifest.json` and produces validated `after/manifest.json` plus comparison report.
- Adds one project command: `npm --workspace frontend run verify:native-render-performance`.
- Does not update original Figma references, masks, or thresholds.

- [ ] **Step 1: Write RED final-gate tests**

```ts
test('accepts identical pixels and complete animation samples with zero idle work', () => {});
test('rejects one changed unmasked pixel', () => {});
test('rejects missing 25/50/75 percent animation frames', () => {});
test('rejects any idle capture, composition or RAF after settle', () => {});
test('rejects active capture cadence below the before baseline', () => {});
test('rejects Android evidence falsely marked PASS without a device record', () => {});
```

- [ ] **Step 2: Run RED**

```bash
npm --workspace frontend test -- --run tests/nativeRenderPerformanceGate.test.ts tests/nativeRenderBaselineManifest.test.ts
```

Expected: FAIL because the comparator and final gate do not exist.

- [ ] **Step 3: Implement strict comparison**

`compare-native-render-baselines.mjs` must:

- validate both manifests;
- require identical simulator identity, runtime, viewport, DPR, source hashes, scenarios, and progress samples;
- compare pure fixture RGBA hashes exactly;
- compare PNGs using only existing authorized masks and thresholds loaded from the current visual gate;
- compare bounds, opacity, z-order, duration, easing sample arrays, cancellation/reversal records, and resource counts;
- require after-idle `captures=0`, `compositions=0`, and `rafCallbacks=0` after settle;
- require active capture cadence not below before baseline;
- emit a machine-readable report and nonzero exit on any mismatch;
- force Android native visual/performance status to `NOT_RUN` unless a real Android device record exists.

- [ ] **Step 4: Add the project verification command**

Add to `frontend/package.json`:

```json
"verify:native-render-performance": "npm test -- --run tests/backdropCaptureCoordinator.test.ts tests/backdropCaptureIntegration.test.tsx tests/compiledNativeScene.test.ts tests/nativeSceneController.test.tsx tests/presentationCache.test.ts tests/sourceRouteImmediateNavigation.test.tsx tests/nativeRenderPerformanceGate.test.ts && npm run typecheck && node scripts/capture-native-render-baseline.mjs --phase after --output artifacts/native-render-performance/after && node scripts/compare-native-render-baselines.mjs artifacts/native-render-performance/before/manifest.json artifacts/native-render-performance/after/manifest.json"
```

- [ ] **Step 5: Run focused GREEN gates**

```bash
npm --workspace frontend test -- --run tests/nativeRenderPerformanceGate.test.ts tests/nativeRenderBaselineManifest.test.ts
npm --workspace frontend run verify:native-render-performance
```

Expected: PASS with zero visual/time-sequence mismatches and zero idle work.

- [ ] **Step 6: Run the complete frontend regression**

Run sequentially:

```bash
npm --workspace frontend test
npm --workspace frontend run typecheck
npm --workspace frontend run test:e2e:mobile
npm --workspace frontend exec -- playwright test --config playwright.motion.config.ts
npm --workspace frontend exec -- playwright test --config playwright.component.config.ts
npm --workspace frontend exec -- expo export --platform all --output-dir dist-native-render-performance
```

Record every PASS, FAIL, skip, timeout, and `NOT_RUN`; do not omit existing unrelated failures.

- [ ] **Step 7: Build and inspect native release artifacts without publishing**

iOS simulator build:

```bash
xcodebuild -workspace frontend/ios/IntelliDeploy.xcworkspace -scheme IntelliDeploy -configuration Release -sdk iphonesimulator -destination id=5B9D3B60-8D3A-4A29-810A-445B00CBF19F -derivedDataPath frontend/.native-render-final-derived build
```

Android controlled local build:

```bash
INTELLIDEPLOY_BUILD_PROFILE=internal EXPO_PUBLIC_API_BASE_URL=http://10.37.85.173:18090 ./frontend/android/gradlew -p frontend/android :app:assembleRelease
```

This is a local static build only: do not install or launch the APK, publish, upload, deploy, or invoke the embedded HTTP endpoint or any production service. Inspect APK Manifest, bundled config, ABI, and hashes only. Android device validation remains `NOT_RUN`.

- [ ] **Step 8: Write acceptance handoff**

`2026-11-16-mobile-native-render-performance-acceptance.md` must state separately:

- before and after commit/hash identities;
- static and temporal visual comparison result;
- idle capture/composition/RAF result;
- active capture cadence result;
- route same-turn result;
- resource ownership result;
- iOS simulator verification;
- Android build/static verification;
- Android native visual/performance `NOT_RUN` residual risk;
- all unrelated failures or unavailable evidence.

- [ ] **Step 9: Commit final gates and acceptance**

```bash
git add -f frontend/scripts/capture-native-render-baseline.mjs frontend/scripts/compare-native-render-baselines.mjs frontend/tests/nativeRenderBaselineManifest.test.ts frontend/tests/nativeRenderPerformanceGate.test.ts frontend/e2e/mobile-source-acceptance.spec.ts frontend/e2e/mobile-motion-integration.spec.ts frontend/package.json docs/superpowers/handoffs/2026-11-16-mobile-native-render-performance-acceptance.md
git commit -m "test: enforce native render performance parity"
```

---

## Plan Self-Review Checklist

- Spec coverage: Tasks 2-5 implement coordinator, invalidation, compiled scenes, and presentation cache; Tasks 1 and 6 enforce before/after evidence and delivery boundaries.
- Visual invariants: no task changes source data, Shader math, masks, thresholds, DPR, cadence, or motion contracts.
- Performance invariants: Task 3 removes idle per-instance polling, Task 4 removes synchronous React-render composition, Task 5 removes click-time capture.
- Resource ownership: every task that introduces images, pictures, shaders, leases, or cached snapshots includes stale-generation and disposal tests.
- Platform boundary: iOS simulator is the only native runtime evidence; Android native verification remains explicitly `NOT_RUN`.
- Scope: no font, APK-size, backend, API, database, production, deployment, or historical visual-difference work is included.
