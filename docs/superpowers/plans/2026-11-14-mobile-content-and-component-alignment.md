# Mobile content and component alignment Implementation Plan

> Required workflow: superpowers:subagent-driven-development, sequential implementers and independent review.

**Goal:** Complete the four user-approved UI corrections and expose existing database content through appropriate APIs and mobile bindings.
**Architecture:** Extend existing community service/router and generated client; reuse current mobile source renderers, no alternate page engine.
**Tech Stack:** FastAPI, SQLAlchemy/PostgreSQL, Expo/React Native, Vitest, Playwright.
**Spec:** User-approved plan in this conversation (2026-11-14). Prior source geometry/26-state requirements remain in `docs/superpowers/specs/2026-11-13-mobile-figma-data-alignment-design.md`; its frontend-only prohibition is superseded by explicit user approval of necessary API work.

## Global Constraints
- Implementation used the existing mobile worktree with no commits or integration. On 2026-11-15 the user explicitly requested completion of remaining steps and merge into main, authorizing scoped commits and local main integration. Preserve the worktree and evidence; no push or deployment requested.
- Database: dev is local port55432/intellideploy_dev; READ ONLY. Never seed, migrate or overwrite user content. Tests only intellideploy_test and transactional rollback where possible.
- Original Figma: /Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221/design-data/document.kiwi.json; source components, overrides, geometry and paints are authority, not screenshots.
- 26 formal states, five widths320/360/375/390/430; minimum44pt controls; no whole-page scaling. Keep created default and real Job gating.
- PUBLIC content only; expose public author name, not credentials/email. Never fabricate stats, ranking, success or external platform hosting.
- Existing native failures and proprietary optics acceptance stay explicit. No snapshot/mask/threshold changes.

### Task 1: Public posts and detail contract
Files: backend/app/community/{router,service}.py, backend/app/core/types.py, packages/api-client/src/{client,generated}.ts, packages/api-client/openapi.json; new tests/phase1/test_community_posts.py and existing client tests.
Interfaces: GET /api/community/posts?cursor=&limit=; CommunityPostResponse {id,author,title:string|null,body,tags:string[],created_at}; CommunityPostPage {items,next_cursor}. createApiClient.listCommunityPosts(cursor?:string) returns CommunityPostPage.
- [x] Read current service/router/core schemas, db test fixtures and client generation command. Baseline focused tests.
- [x] RED: real route test asserts persisted PUBLIC posts newest-first, same-timestamp stable order, pagination, absent hidden posts/private fields, invalid cursor/limit safe error, empty list. Example assertion: response.status_code == 200; payload["items"][0]["body"] == stored_post.body.
- [x] Implement minimal SQL query with stable created_at/id cursor and public username join; validate untrusted cursor; preserve hidden exclusion. No schema migration needed.
- [x] RED: owning app detail with EXTERNAL_CALLBACK_UNSUPPORTED stop reason returns200 and STOPPED, while other owner denied; unknown stop reasons not accepted. Extend only actual known Literal and frontend display callers if necessary.
- [x] Generate OpenAPI/client, add listCommunityPosts and transport test. Run relevant backend/client tests; no database mutation beyond isolated tests.
- [x] Report RED/GREEN and file list; do not commit.

### Task 2: Real posts, community geometry and missing source elements
Files: frontend/screens/community/CommunityScreen.tsx, frontend/features/community/{CommunityBackground,DiscoveryCard,communityViewModel,extractCommunityEvidence,communityEvidence}.*, frontend/screens/home/HomeScreen.tsx, corresponding home components; frontend/e2e/mobile-community.spec.ts, fixtures and source acceptance.
Consumes Task1 listCommunityPosts and CommunityPostPage.
- [x] Directly inspect original59/60 subtree including title controls, featured surfaces, rail and indicator; classify visible UI vs missing business facts vs device chrome.
- [x] RED: rail x equals raw sourceBox(168:6358,825:5887).x at375, y188; reverse endpoint frame825:6452 rail825:6488; no duplicate21pt inset.
- [x] Fix offset at shared container boundary and test five widths/nonzero insets. Preserve source motion/cancel/reduced-motion and44pt hits.
- [x] RED: route returns real post fixtures with long author/title/body; page renders full copy through source slots; loading/error/retry/empty/pagination and stale account/request responses covered. More than3 posts reachable; all6 real dev posts must not be dropped due to3 visual card slots.
- [x] Implement API-backed feed; titles/tags displayed where source permits, complete text readable, no fake preview/stats. Home community expansion shows real latest-post summary without claiming hottest/featured ranking.
- [x] Restore missing source-grounded static controls/decorations/indicator where confirmed; unsupported business controls disabled/labeled. No fabricated success and no unused source props claimed rendered.
- [x] Update fixtures/acceptance from unavailable-API assumption to actual test data semantics; keep real-vs-fixture separate. Run units/typecheck/community+home E2E, write report.

### Task 3: All-page component and responsive audit/fixes
Files: existing page features/screens, source extractors and E2E tests only as findings justify; new audit under frontend/artifacts (ignored) and concise durable handoff.
- [x] For all26 frames in mobileApprovedFrameIds, independently compare runtime geometry/text/structure against original source; use tests/figmaSource.ts, screen measurements, generated source audit only as index. Record sourceId, runtime target, measured result, intentional business substitutions and unresolved nodes; include instance inheritance/visibility/clips.
- [x] Review login, home8, store2, Mibo11, products2, community2; missing inputs/nodes cannot count PASS. Test source375 reference plus five widths, short/long screens, safe area, long text and font scaling available on Web.
- [x] Reproduce concrete mismatches in a failing focused test, make minimum shared/page fix, verify affected family. Reuse theme/responsive.ts, FigmaTree/Text, SourceGlassSurface/useSourceMotion. Do not rewrite correctly aligned pages.
- [x] Preserve APIs/account isolation, error/retry/navigation, real status motion, UI constants. Raw source IMAGE assets allowed by hash/UV/mask; never page crops.
- [x] Report each family, fixes and unverified detail; native cannot be certified by browser.

### Task 4: Final verification and delivery
- [x] Run full source-enabled frontend unit/typecheck, API-client tests, affected backend tests, mobile nonvisual E2E, component/motion configs and Expo web/ios/android export. Inspect configurations first; no test cleanup on dev.
- [x] Perform READ ONLY checks of current dev PUBLIC posts and app details via controlled local app/database dependency; no auth bypass in product code and do not publish data externally. Record exact runtime vs snapshot nature.
- [x] Update docs/superpowers/handoffs/2026-11-13-mobile-frontend-current-design-differences.md with current facts; new handoff references per-state audit and test logs.
- [x] Independent spec+quality task reviews then whole-diff review; fix important findings and verify. Implementation review complete; subsequent local integration is explicitly authorized on 2026-11-15.

## User-authorized local integration (2026-11-15)

The user's later request to finish remaining steps and merge into main supersedes the implementation-stage no-commit/no-integration restriction.

- [x] Re-run the full backend suite, source-enabled frontend units/types, API client, Web tests/build/browser checks and the full mobile nonvisual suite.
- [x] Commit the reviewed implementation as `68a17f5`; preserve the concurrent main documentation commit `a94a185`.
- [x] Merge locally into main as `22b4938`, then verify identical product hashes, repeat main unit/type/API/backend/mobile checks, component/motion suites and all-platform exports.
- [x] Update delivery and difference documents with actual results and remaining native/strict-parity limits; preserve the existing worktree and evidence. No push or deployment.

See [main integration report](../handoffs/2026-11-15-mobile-main-integration.md).
