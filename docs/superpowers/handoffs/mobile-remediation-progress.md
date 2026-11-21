# Mobile Remediation Progress

## T0.1 - 2026-11-21

### Authorization And Scope

- Task: T0.1 only, inline owner: current executor. T0.2 has not started.
- Planning: `docs/mobile-performance-remediation-2026-11-20@978440874a389fd3faa2945ffb4918279582bcc2`.
- Entry checkout: `main@48ec6333b0b454233100ea3b34bff1353c0547b4`; index empty; existing dirty tree retained.
- Read `CLAUDE.md`, checked repository/target directories and ancestors: no applicable `AGENTS.md`. Read design, entry and complete stage-0 plan via `git show`, without checkout. Team TS coding-spec index returned empty.
- Allowed files, all absent at entry: `frontend/scripts/mobile-remediation-snapshot.mjs`, `frontend/tests/mobileRemediationSnapshot.test.ts`, this progress document.
- No product-source, existing test, design, config, native patch or lockfile edits. No WIP staged, installed dependencies, build, cache cleanup, App startup, device/API/database operation, remote deployment or production operation.
- Workflow ruling: explicit current-checkout/WIP preservation and single-task instruction take precedence over skill defaults for a new worktree/continuous execution. Since the plan is absent locally, the exact read-only git-show task brief and plan-scoped ledger replace `task-start`/`task-done` file extraction. Only T0.1 is eligible for completion.

### Input Identity

Private local run root: `/private/tmp/intellideploy-remediation-T0.1-r6kuIx`, created fresh for this source-only task. Receipts use directory mode 0700 and file mode 0600; existing receipts are never replaced. This is not approval for future device/data runs. Raw source/private evidence is not committed.

Verified receipt: `T0.1/source-manifest-commit-ready.json` under that root, precommit HEAD as above. Earlier receipts remain retained independently.

| Field | Result |
| --- | --- |
| scopeVersion | `mobile-remediation-v1` |
| sourceStatus | PASS (byte enumeration/integrity only) |
| sourceHash | `f1e9b3e328ac6b793aa711ff8762c1910b4c1b20a0b02b0e025e99c7d0eb5a19` |
| files | 842 sorted unique path/hash/mode/size rows |
| protected input hash, excluding the two new T0.1 tool/test files | `3ebfbe583fa29106611cd0cf30bcc25a1e3ed4899d788721bad1e8d545a002ec` |
| fig SHA-256, freshly recalculated | `5951997a694f1da0a343029dfec889b81ea377e098eb94f0e4b9d61f589e949a` |
| Kiwi SHA-256, freshly recalculated | `378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e` |
| artifactHash / APK / IPA / embedded JS / loaded bundle / buildSourceHash | null, NOT_RUN; HEAD is never substituted |
| overall snapshot status / CLI exit | NOT_RUN / 2, due to absent controlled package evidence |
| release_ready | false |

The source scope covers git tracked + untracked frontend inputs, shared API-client inputs, root dependency lock/config inputs and native patch/project inputs. Ignored assets/fonts and native project inputs are walked explicitly; Pods/build/derived/dist/node_modules and test output are excluded. No configuration is executed. An empty collection, narrowed scope omitting an available input, unreadable/missing tracked input, symlink, missing referenced native patch, unsupported scope version or concurrent byte/enumeration change is rejected. Missing design evidence stays NOT_RUN. Dirty diff bodies are not exposed; staged/unstaged SHA-256 and per-path WIP metadata are retained privately.

Current source was checked against planning, not inferred from planning WIP: `git diff 9784408 HEAD -- frontend package.json package-lock.json ios` is empty at entry (no later committed product changes). Re-running the entry's historical limited fingerprint, excluding the two new task files, gives **454 files**, `61892b9ae4106004d9f87c1d171c2199fe814390e08ac707c3636d20d8738b8f`, not the planning-time 450-file hash. Those historical WIP row hashes are unavailable for an exact row diff; do not invent attribution. Current 842-file manifest is authoritative and expands the old scope to resources/native/config/locks. From the first source capture to final verification, all 840 pre-existing input rows and both design hashes stayed byte-identical. Changes to the two new task files account for the subsequent sourceHash changes; none were product WIP changes.

### Existing WIP Ownership

The private manifest is the exact per-path/status/hash inventory. Existing owners remain `EXISTING_WIP_UNASSIGNED`, not claimed by this task; owning people must resolve them before future edits. There are 147 existing non-derived WIP rows, including 82 ignored build-input rows. The two new tool/test files are separately owned by T0.1. No WIP is accepted as product-runtime PASS merely because its tests/files exist.

| WIP group | Current paths / boundary |
| --- | --- |
| Renderer and capture | Modified FigmaGeometry/FigmaTree/NativeFigmaScene; glass LiveGlassBackdrop/coordinator/compiledNativeScene/nativeGroupScene/nativeSceneController; untracked capturePublication/sceneCommitGroup/nativeImagePicture/nativeNoiseTexture |
| GPU product | Untracked ProductGpuCanvas/productGpuScene; modified ProductFolderScene; associated tests/fixtures remain existing WIP |
| Home | Modified MobileHome/HomeMotionBackdrop/OrderedHomeCards; untracked HomeCardCaptureScope/homeCardCaptureGraph; identity/capture/stability tests and flows remain existing WIP |
| Source evidence | Modified figmaComponentEvidence/homeRenderEvidence/communityEvidence; source property/extraction scripts, mobile-source-acceptance and related tests |
| Native patch usage | `frontend/app.config.js` consumes `plugins/withIntelliDeployIOS.js`; its Podfile reference uses `native/IOSViewScreenshotService.mm`; Android sourceSet uses untracked `native/android/com/shopify/reactnative/skia/ViewScreenshotService.java`; lifecycle patch helper and native project/config inputs are hashed |
| Native project inputs | Ignored `frontend/ios` and `frontend/android` project/source/resource/lock inputs, plus ignored font/build inputs, are hashed without copying their contents or modifying them |
| Native acceptance / measurement | Modified MobileAcceptanceTests.swift; untracked home-card frame/stability schedules/runners, measured-source-paint, frame comparisons, Android pbtxt and fixtures |
| Prior documentation | Existing modified `docs/superpowers/plans/2026-11-18-mobile-remaining-issues.md` remains outside product sourceHash and is not staged |
| Derived, retained but excluded | `.native-baseline-derived`, `.native-render-final-derived`, `.native-scene-probe`, `dist-native-render-performance`, `ios/build`; only excluded-directory counts are recorded, not included in source identity |

Protected unstaged diff SHA-256 before task staging: `89e4d942489588475ea6288611d59d516b709366be2be902284f694b336a4269`; initial staged diff is empty. No current WIP owner or earlier runtime acceptance is inferred from these hashes.

### Validation Receipts

All commands target only the local checkout, newly created test repositories/private directories, installed Node 24.19.0 and confirmed read-only local design bundle.

| Dimension | Status | Evidence / limitation |
| --- | --- | --- |
| unit | PASS | Targeted 9/9; full frontend suite 84 files PASS, 456 tests PASS, 3 SKIPPED |
| function | PASS for snapshot tool; product NOT_RUN | Real filesystem/git fixtures prove WIP byte identity, cache exclusion, ignored input/native omission, design hashing, missing package null, missing inputs/symlink rejection, private non-overwriting CLI receipts |
| visual | NOT_RUN | Product/native screenshots and review not performed; separate source/fig/Kiwi byte-integrity gate PASS |
| motion | NOT_RUN | No action trajectory or playback collected; design and current source bytes untouched |
| simulation performance | NOT_RUN | No simulator, diagnostic performance or App operation |
| real-device performance | NOT_RUN | No approved device, controlled installed package or actual presentation trace |
| stability | NOT_RUN | No continuous 20-minute run, five lifecycle cycles or independent restart |
| typecheck | PASS | `npm --workspace frontend run typecheck`, exit 0 |

Executed commands and raw logs in the private root:

```sh
npm --workspace frontend test -- tests/mobileRemediationSnapshot.test.ts
npm --workspace frontend run typecheck
env INTELLIDEPLOY_FIGMA_SOURCE=/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221 npm --workspace frontend test
node frontend/scripts/mobile-remediation-snapshot.mjs --output /private/tmp/intellideploy-remediation-T0.1-r6kuIx/T0.1/source-manifest-commit-ready.json
git diff --check
```

- Initial runnable regression: 7 assertion failures before implementation, not missing-file/import failures. Follow-up RED: cache WIP leakage and public output-directory receipt exposure; `regression-red-privacy.log` retains both failures. GREEN: `regression-final.log`, 8 PASS.
- Full-suite first run: **FAIL**, 6 files / 18 failed / 419 passed / 20 skipped; `unit-full.log`. Failing suites: sourceControlMotion, sourceCubicTravelBound, sourceEffects, sourceGlassModel, sourceMotionCurve, sourceMotionEvidence. Stack traces identify absent `INTELLIDEPLOY_FIGMA_SOURCE`; no product/test change was made to hide them.
- Intermediate source-enabled run overlapped the two new RED regressions and retained 2 failures (`unit-with-source.log`). A later targeted run exposed the macOS `/var` alias in the test fixture; the fixture now uses the canonical private temporary path, without weakening symlink rejection.
- Pre-review source-enabled full suite: `unit-final.log`, 84 files PASS / 455 PASS / 3 SKIPPED, exit 0; pre-review typecheck `typecheck.log`, exit 0.
- Staged self-review found empty-input false PASS. `empty-input-red.log` proves PASS vs required INVALID before the minimal empty-input guard. Final reviewed targeted run: `regression-reviewed-final.log`, **9 PASS**; final full suite: `unit-reviewed-final.log`, **84 files PASS / 456 PASS / 3 SKIPPED**, exit 0; final typecheck `typecheck-reviewed-final.log`, exit 0. No unresolved FAIL remains in the final task tests.
- Three skipped DTO-fixture tests in mobileVisualFixtures lack `INTELLIDEPLOY_DTO_PYTHON`; retain NOT_RUN, not PASS. No backend/database exercise is inferred.

### Completion And Next Preconditions

T0.1 source/tool deliverables are complete; product runtime/package dimensions remain explicitly NOT_RUN. Only the three allowed new files are to be staged, reviewed and committed as `test(mobile): lock remediation provenance`; exact commit is recorded in the plan-scoped ledger and reported at handoff. This entry does not complete stage 0 or authorize any next task.

Before T0.2: wait for the user's explicit T0.2 instruction; re-read applicable rules/design/entry/stage plan and current WIP; re-run this snapshot to detect new bytes; consume only `sourceStatus=PASS`, never treat overall NOT_RUN/artifact null as a package identity. Keep historical FAIL/approved visual references immutable and resolve any shared-file ownership conflict. Actual device/package/API use still requires confirmed controlled environment, run-root/device/data approval, and separately authorized build/install conditions. No dependencies may be installed/upgraded without explicit permission.
