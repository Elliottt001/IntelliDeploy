# Mobile Remediation Stage 5 — partial handoff

Planning base `9784408`; execution base `508437c`. Stage exit not executed; `release_ready=false`.

| Task | Delivered | Unit / typecheck | Native function | Visual | Motion | Simulation performance | Real-device performance | Stability |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| T5.1 | Conversation list and composer/anchor isolation (`3d43e99`) | PASS (5 targeted) | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T5.2 | Fixed image geometry and Mibo UI animation (`beb17db`) | PASS (5 targeted) | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T5.3 | Per-key draft buffering and submit flush (`773a9bd`, `508437c`) | PASS (12 draft + 2 account assertions) | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T5.4 | **Blocked**; existing GPU route unchanged | New regression NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T5.5 | **Blocked** by T5.4; lists unchanged | New regression NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |
| T5.6 | Offline evidence template and fail-closed input admission only | PASS (admission contract, full frontend and typecheck) | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN | NOT_RUN |

## Consumer gate

`0fb9d81` committed the existing product GPU path and capture borrowing capability after the planning snapshot. Current `LiveGlassBackdrop.native.tsx` can publish a loan; the older Stage 2 receipt's observation of a missing export is no longer true for this checkout. That is not sign-off: Stage 2 still closes dynamic consumers pending native freshness, optics and lifetime review. Current `ProductFolderScene.native.tsx` still builds preview text paths and its tree on presentation changes. No source change, new renderer, or acceptance claim was made for T5.4. The planned dependency chain prevents starting T5.5 against that unresolved gate. The historical product Android simulator result was not substituted for current evidence.

## T5.6 evidence separation

The review template is not a runnable input by itself. For each platform and each round 1/2/3, register independent scope-bound evidence:

- Source-only: all 13 registry frames (Mibo page46–55/58; product page56–57). Capture folder reverse and the approved scroll target. Compare source and product separately at five widths and large font; preserve raw motion tuples and continuous trajectories.
- Controlled real workspace: newest draft flush, forced write failure with no submit, retry with the same operation ID, real ordered Job events through cancellation/recovery, late 401, long-conversation anchor with keyboard, folder reverse and separate favorites/recent results plus notifications. Require at least 10 seconds of actual activity per real scene/round with idle separate.
- Controlled real delivery: separate approval and receipt; prove external-link return preserves the running app session without implicit restart. Payments require separate sandbox approval and are not part of the template.
- Stability: 20 uninterrupted minutes including five foreground/background cycles, then a separately authorized explicit restart; keep lifecycle, lease and resource evidence separate from presentation rounds.

Baseline admission emitted a review-only atomic fallback despite missing complete input. The registry now requires complete input: `compileScenarioInput` returns `NOT_RUN` with zero commands and no flow for missing approval in all six platform/round combinations. JSON-line checks also confirmed separate source/real/delivery flows and distinct continuity/restart inputs. These are offline input checks, not evidence of Maestro, rendering, motion or real delivery. Source-enabled frontend: 107 suites passed, 684 passed / 3 existing skips. Typecheck passed. Source hash `cfe00bf0095c68a7b9e58c0cb2c717a2ad9c7997240954af9e732a0b6927c7da`, 896 inputs, artifact hash absent. Local/BOE service and device acceptance, Web fixture E2E and visual comparison were not run in this partial handoff.

To resume: verify the current T2.5 lease/freshness/visual gate on the supported platforms with matching approved package/device evidence; then implement and independently verify T5.4 and T5.5. T5.6 real acceptance also requires private approved per-round command input, matching embedded/loaded bundle, controlled API/Worker/accounts/Job and separately authorized delivery target. No stage exit or T6 authorized.
