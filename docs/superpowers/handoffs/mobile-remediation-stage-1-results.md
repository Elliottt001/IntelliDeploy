# Mobile Remediation Stage1 Results - 2026-11-22

Status: NOT_APPROVED / release_ready=false. This is a local implementation and evidence-gap handoff, not stage-exit approval. User authorized T1.1-T1.3 and then T1.4-T1.6; stop before any next stage or exit operation. Planning ref: docs/mobile-performance-remediation-2026-11-20@9784408. Dirty main checkout and original product WIP retained.

## Task Deliveries

| Task | Local delivery | Commit | Runtime acceptance |
| --- | --- | --- | --- |
| T1.1 | Business clicks independent of decoration readiness | 6926bae | NOT_RUN |
| T1.2 | Native stack policy, origin back and actual-live-owner fallback | 6428bfe + d96f524 | NOT_RUN |
| T1.3 | Finite Home/Chatbot live adapter, provisional native-driver continuation | c6ac553 | NOT_RUN |
| T1.4 | Scoped capture status/release and stale-publication protection | 23baa23 | NOT_RUN |
| T1.5 | Shared keyboard/back viewport and restored workspace shell identity | b5fb58f + 5864008 | Native NOT_RUN; Web visual FAIL |
| T1.6 | Route/source inventory, guarded input orchestrator, local integration receipts | See accompanying commit/ledger | PARTIAL; collection interface blocked |

Current password recovery is a real post-planning implementation, not an unimplemented success demo. Its service-unavailable error remains visible; this stage does not change recovery API, registration, payment, quota, Job or account semantics. Register/billing retain existing brand/navigation/content/VisualPendingSection; their new back returns to the retained stack origin.

## Route And Source Coverage

Source inventory is not runtime coverage.16 route files expand to17 behaviors. Every row below still requires platform-specific cold/warm, system/edge back, keyboard, source/product screenshot and touch/display receipts for rounds1/2/3. Private IDs/data must be supplied, not guessed.

| Required behavior | Native function | Motion/touch/performance |
| --- | --- | --- |
| / | NOT_RUN | NOT_RUN |
| /login | NOT_RUN | NOT_RUN |
| /register | NOT_RUN | NOT_RUN |
| /password-recovery | NOT_RUN | NOT_RUN |
| /privacy | NOT_RUN | NOT_RUN |
| /settings | NOT_RUN | NOT_RUN |
| /store | NOT_RUN | NOT_RUN |
| /store/ranking | NOT_RUN | NOT_RUN |
| /community | NOT_RUN | NOT_RUN |
| /community/:id | NOT_RUN | NOT_RUN |
| /chatbot | NOT_RUN | NOT_RUN |
| /app-detail/:id | NOT_RUN | NOT_RUN |
| /app-gallery | NOT_RUN | NOT_RUN |
| /library/favorites | NOT_RUN | NOT_RUN |
| /library/recent | NOT_RUN | NOT_RUN |
| /notifications | NOT_RUN | NOT_RUN |
| /billing | NOT_RUN | NOT_RUN |

T0.3 has98 exact source tuples;65 are NAVIGATE. Private T1.6-navigation-inventory.json enumerates every sourceKey/raw target/event and each round as NOT_RUN. Registry T1.6 now binds canonical sourceKeys-1 (98-key superset), so no NAVIGATE tuple is lost through the previous30-key source set. Binding is not touch/semantic approval. Only the separately user-approved164:6118 -> /chatbot exception is approved here; hover/prototype/other unresolved targets remain REVIEW_REQUIRED. Prototype timers never imply real Job completion.

## Independent Evidence Status

Private local receipts: /private/tmp/intellideploy-remediation-T1.1-3-CSNyhY. Web test mirror: /private/tmp/intellideploy-stage1-web-Jk6BsS, separate from product worktree and historical screenshots/reports. Existing installed dependencies and existing api-client/dist were reused, not installed/upgraded/rebuilt. API fixture and Expo Web targets were identified as loopback9199/8086; no real service/database/device/payment/deployment action.

| Dimension | Stage1 status |
| --- | --- |
| unit | PASS: current89 frontend files/564 PASS/3 DTO SKIPPED; specified native-boundary suite5 PASS |
| function | Local boundary/controller/input-inventory PASS; real native/controlled API NOT_RUN |
| visual | Web approved-product FAIL: five billing widths; formal26 PASS. Current strict source comparison2 PASS/24 FAIL. Native NOT_RUN |
| motion | Native NOT_RUN; source-curve parameters/local numeric tests cannot certify playback |
| simulation performance | NOT_RUN; Web fixtures are not simulator performance |
| real-device performance | NOT_RUN: no approved matching embedded package/device/three effective display-input rounds |
| stability | NOT_RUN: no20min continuous/five foreground-background cycles/independent restart |

T1.6 input regression first fails on partial atomic flow; complete-input requirement makes it NOT_RUN. Source-binding review regression first fails on missing35 NAVIGATE tuples, then passes after the row binds the canonical superset. Flow YAML validates as two documents with an approval guard and three cold/warm/fault-back-input groups; private child flows are absent and uncalibrated. Missing manifests and unaligned clocks are rejected; no latency or native PASS fabricated. Initial YAML parser misuse is retained as a fixture error, not behavior RED.

## Blockers And Review Decisions

Fresh read-only review found no concrete T1.4/T1.5 product defect in scoped static review. Source binding omission was fixed RED->GREEN within the T1.6 row. Remaining HIGH interface gap: mobile-remediation-evidence.mjs compileScenarioInput returns flow:null unconditionally for completeInputRequired; calibratedCollection requires input.flow. Therefore the prescribed T1.6 collect command cannot consume this orchestrator even if device, child flows and approval are later supplied. This is a T0.4-owned missing interface, not merely missing hardware. Its tool file is outside T1.6 Files; no bypass or unapproved tool rewrite was made. T1.6 remains PARTIAL/NOT_RUN, and failed capability consumers must not be unlocked.

The first isolated Web run omitted copied existing api-client/dist, causing Metro500 and three timeouts, one interruption and251 not-run tests. Original traces/errors were retained before restarting the corrected private mirror. The corrected full255-test Web integration completed249 PASS/6 FAIL (T1.6-web-integration-corrected.log). Five failures are approved supplemental billing screenshot differences at320/360/375/390/430 caused by the origin-back header. The sixth was the missing workspace-background marker; T1.5 correction5864008 proved2 RED ->12 GREEN, and its isolated affected billing shell/44pt test rerun1 PASS. The complete Web suite was not rerun after this marker-only correction:249/6 remains the full-run result, not a claimed250/5 run.

All26 formal approved-product Web image tests passed. Current strict Figma comparison remains2 PASS/24 FAIL (T1.6-current-web-visual-comparison.log); thresholds and baselines were not changed. Source acceptance is source/fixture scope only. Web configuration excludes mobile-complete-motion.spec.ts, so it does not certify complete native motion. Nonfatal Metro file-map ENOENT, Expo compatibility and Node module-type warnings are retained; no dependency upgrade was attempted. Raw Web traces remain in T1.6-web-first-run and T1.6-web-corrected-run under the private receipt root.

Final source-only snapshot T1.6-close-source.json identifies main@5864008 with858 inputs/sourceStatus PASS and sourceHash4c352b9a820d6ff728930a3e6e30a8d337fd743fee3ab1e7e5dbd173160d79b8. Snapshot exit2/artifactHash null means package evidence NOT_RUN, not source failure. Compared with T1.4 entry, only eight task-owned existing source files and the new Maestro flow differ;849 protected inputs are byte/mode-identical. Fresh close specified boundary/cache/auxiliary tests31 PASS, full89 files/564 PASS/3 DTO SKIPPED (T1.6-close-full.log), and typecheck exit0. The source hash includes dirty product WIP and is not a build/package hash.

Required next actions: explicitly authorize returning to T0.4 to implement and regress a controlled complete-input consumer; obtain a T1.5 layout/visual human decision for the five billing screenshot failures without removing required back behavior or overwriting baselines; approve remaining source semantics; supply controlled device serial/UDID, package/source/embedded/loaded bundle identity, local/BOE accounts/Job/data, private approved run root and existing calibrated input/display tools. Build/install/dependency operations require separate authorization. Do not enter stage2 or declare stage1 approved from this handoff.

## Subsequent Human Decision - 2026-11-23

The user viewed all five billing baseline/actual/difference pairs and explicitly accepted the differences/current implementation. The T1.5 layout decision is now HUMAN_ACCEPTED_LOCAL_EXCEPTION for Web fixture origin-back/title/content displacement at320/360/375/390/430 only. Evidence-set hash=b08e014d2f1e3e793ce7fd752d6c0de7e3fad899322a54c8d82ab6a9862b5d85 (ordered width/baselineHash/actualHash JSON; retained pair paths recorded in progress). The historical FAIL above, thresholds and baseline images remain unchanged; no automated PASS or native approval is inferred. The user separately authorized the T0.4 input-consumer correction. Stage exit, remaining semantic/calibration/native gates and release_ready=false are unchanged.

## Current Offline Completion Audit - 2026-11-23

User requests all feasible non-device T0/T1 work, not stage exit or stage2. The old missing-input-consumer blocker above was fixed in5d66180; the old missing35-source-key binding was already fixed in T1.6. T0.3's generic ledger now records the approved164:6118 -> /chatbot mapping with T1.3-only metadata (ea2c603), preserving raw tuple identity and REVIEW_REQUIRED runtime status. The four-scope contract review package (9679663), baseline dependency/before-identity update (d676f58) and current source re-lock (1ceae8f) are independently committed. No T1 product code needed another change in this audit.

All locally runnable unit regressions now ran with the existing read-only Figma source and Python3.13.15/Pydantic interpreter:89 files/580 PASS/zero skips; typecheck PASS. This includes the three formerly skipped DTO checks. Exact T1.1-T1.3 prescribed suites43 PASS; additional tool/cache/auxiliary/safety/boundary suites127 PASS. Initial missing-design-env invocation failure18 FAIL/545 PASS/17 skipped is retained, followed by corrected green runs, not omitted.

Fresh private Web mirror /private/tmp/intellideploy-offline-web-scope-unuXQr has858 byte-verified current source inputs, reuses installed node_modules and byte-identical existing api-client/dist. Targets are fixture loopback9199/Expo8086 and motion-fixture8187 only. No real API/database/device/build/install/dependency or production operation. Original WIP/images/reports remain untouched. All receipts are under /private/tmp/intellideploy-remediation-T1.1-3-CSNyhY:

| Offline check | Observed result | Receipt |
| --- | --- | --- |
| Full frontend unit | 580 PASS / zero skips | offline-close-full.log |
| Typecheck | PASS / exit0 | offline-close-typecheck.log |
| Full255-test Web integration | 250 PASS /5 FAIL / exit1; only billing320/360/375/390/430 pixel comparisons | offline-web-integration-current.log |
| Approved-product formal images | All26 PASS within the full integration | same full-run log |
| Strict Figma comparison | 2 PASS /24 FAIL / exit1, unchanged threshold | offline-web-strict-comparison.log |
| Supplemental route interaction completion | 5 PASS in existing capture mode; all9 routes per width visited | offline-web-support-capture.log |
| Separate Web motion fixture | 8 PASS; source control/route numeric playback only | offline-web-motion.log |
| Billing exception identity | Five actual/baseline pairs match prior accepted evidence set exactly | offline-billing-pair-match.json |

The five billing FAILs are still automated FAIL, with the same human exception evidenceSetHash b08e014d2f1e3e793ce7fd752d6c0de7e3fad899322a54c8d82ab6a9862b5d85. Original full-run traces and supplemental screenshots were copied into private offline-web-regression-results and offline-web-regression-supplemental before any follow-up capture. Since a billing pixel FAIL truncates that width's later route assertions, the existing MOBILE_VISUAL_MODE=capture mode separately completed all45 route/width visits without changing test code, baseline or threshold. Its5 PASS certify Web fixture interaction only, not visual approval. The separate8 motion-fixture tests are neither98 native motions nor simulation/real-device performance. Nonfatal Metro cache ENOENT/Expo compatibility/Node warnings are retained; no upgrades attempted.

### Twelve-Task Readiness

In this table LOCAL_PASS means offline code/fixture behavior only; the accompanying NOT_RUN is native/controlled API acceptance. Visual and motion columns are native dimensions; local image/motion results are separately reported above. Unit PASS is the current full580-test result, not a per-task native receipt. SIM/REAL are simulation/real-device performance. No task is signed all-dimension PASS.

| Task | Offline deliverable disposition | Unit | Function | Visual | Motion | SIM | REAL | Stability |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T0.1 | Source/WIP re-locked; package identity absent | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T0.2 | Frozen references checked; four-scope human package prepared, pending approval | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T0.3 | Exact98 ledger/recipes and known mapping synchronized; remaining decisions pending | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T0.4 | Complete-input/launch guard implemented; actual raw-adapter calibration/completion still blocked | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T0.5 |42-alias baseline scope/refusal prepared; no real before capture | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T0.6 | Auth/Job/draft/idempotency/delivery safety sentinels exercised; controlled safety absent | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T1.1 | Click/readiness separation implemented and regressions green | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T1.2 | Stack/session/origin policy implemented and regressions green | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T1.3 | Finite live adapter implemented; source trajectory/human/native approval pending | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T1.4 | Capture ownership/status/release implemented and regressions green | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T1.5 | Shared auxiliary interaction implemented; unchanged local billing exception retained | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T1.6 | Full local integration refreshed;17 routes/98 tuples inventoried, complete native input pending | PASS | LOCAL_PASS / NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |

### Remaining Conditions, Not Only A Phone

- T0.2 needs real human performance/input/material/motion decisions bound to the unchanged contract hash. Execution authorization and billing/T1.3 exceptions do not approve these scopes.
- T0.3 still has five unresolved target rows (two168:6258, two null SCROLL_TO, one270:25363),45 hover rows and10 prototype-timing rows needing per-tuple review. No guessed route/touch/Job semantics were added.
- Complete input preparation needs approved local/BOE accounts/Job/content/operation and sandbox scope, exact private composed self-contained flows, fault/boot/restart controls and clock evidence. Repository orchestrators are not those calibrated child inputs. No real protected data or secrets were invented.
- Controlled embedded source/package/loaded-bundle identity and build/install authorization are absent. Existing Maestro/Perfetto processor paths remain unidentified; adb/Xcode/xctrace presence alone is insufficient. No dependency installation is authorized.
- T0.4 still requires completion/calibration of raw-evidence adapters against actual tools/traces, including iOS recorder readiness/export/clock handshake. verifyEvidence deliberately still ends NOT_RUN after prerequisites; connecting a phone does not automatically make it accept evidence. No fictional iOS schema or signed-manifest-only PASS was implemented.
- T0.5 needs valid preserved pre-remediation source/package/data for a real before comparison; current post-T1 code cannot be relabeled before. All native function/visual/continuous motion/three-round performance and20min/lifecycle/restart evidence remains absent.

Current product sourceHash3b7f4c330a0fb5876f12b6860c24b8b42848d9602a7de9f59c4d32be4703460d/858 inputs, source PASS;856 entry inputs unchanged and only T0.3 script/test differ. Fig/Kiwi unchanged; package hashes null. This finishes the feasible offline implementation/test/documentation pass under current conditions, not all twelve tasks' runtime acceptance. Stage exit remains NOT_APPROVED; release_ready=false. Wait for missing approvals/controlled prerequisites and explicit exit/next-stage instruction.
