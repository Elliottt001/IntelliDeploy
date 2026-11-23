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
