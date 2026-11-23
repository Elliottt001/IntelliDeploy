# Mobile Remaining Issues Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task with Inline Execution. 单 agent 串行，不使用 subagents。Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 关闭已批准 spec 中移动端剩余问题，完成 A1–A11 对应代码、视觉批准、原生交互、性能及恢复投递证据。

**Architecture:** 复用现有源组件、API、认证存储和 Expo 原生生成输入。先修采集与真实状态，再逐页修复，通过同设备测量定位性能瓶颈；原稿严格比较、用户批准的产品基线、fixture、真实设备和 provider 证据分别记录。

**Tech Stack:** Expo SDK 55、React 19.2.0、React Native、Skia 2.4.18、Reanimated 4.2.1/Worklets 0.7.4、TypeScript、Vitest、Playwright、Xcode/Pods、Android SDK/Gradle、FastAPI、PostgreSQL。

**Spec:** `docs/superpowers/specs/2026-11-18-mobile-remaining-issues-design.md`，用户已确认。**用户已授权 Task 1–16。Task 1–8 已交付；Task 9–16 本轮 Inline Execution 的代码与可执行验证已收尾，完整验收未闭环项见交接矩阵，实际结果见执行记录。**

## Task 9–16 执行记录（2026-11-19）

- 本轮证据根目录：`.superpowers/sdd/2026-11-18-mobile-remaining-issues/tasks-9-16/`；前八项不重做。
- 用户已批准原包 `09f331072020472cbdbf4a444478b347e6ffc487a0789335196ee2699a04e462`，并追加批准四张加载完成图及包 `69169bf2050f9643d14972150b96a310fa505c6617ddb0b24389d78dd5027b6d`。26 正式图、45 辅助图均有批准，不再存在截图审核前置条件。
- Task 9 原生构建/工具、Task 14 本地 SMTP/TLS 恢复、Task 15 产品基线已取得实际结果。Task 10/11 显示帧 before/after 门槛尚未取得，保留未勾选；捕获吞吐不能代替显示 FPS。
- Task 12/13 已完成真实导航、持久/内存恢复、受保护路径与账号隔离的多项操作；逐项边界、最终稳定性及存储结果在验收交接中记录，未把部分步骤转成完整原生使用 PASS。
- Task 16 统一回归、最终矩阵及资源清理已完成。本轮整体仍为验收未闭环：显示帧/完整源属性及部分原生故障场景保留未勾选，不宣称16项全部验收通过。最终记录见 [验收交接](../handoffs/2026-11-18-mobile-remaining-issues-acceptance.md)。

## Global Constraints

- 工作区为 `/Users/bytedance/Projects/my/byte-intelli` 的 `main`；规划基线 HEAD `167b641`。执行前重新确认 HEAD 和用户改动，不回退其他工作。
- Inline Execution，单 agent 串行；不切换、创建或删除 worktree，不推送远端。
- 仅移动端和必需认证/能力接口；不扩展网页端 UI、生成/检索/部署算法、真实支付或云平台验收。
- 保留登录插画、光晕、字体、主风格和两个输入字段；Google/GitHub/Apple OAuth 保持明确未开放的视觉位置与说明。
- 业务记录从 API 读取；不复制 Figma 示例、伪造评分/热度/进度/送达/交付、不 seed 或覆盖开发数据、不公开私有内容。
- 源设计 SHA-256 `378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e`；正式源为 `/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221`。
- 正式参考 26 对，实际视口 375×812；MAE ≤0.08、changedPixelRatio ≤0.03、channelDelta 32。mask 仅状态栏 y<44、外侧 5pt、底部 40pt 设备圆角；不扩大 mask 或阈值。
- 覆盖 320、360、375、390、430pt、320×568、430×932；正常字号与系统字号 1.3/1.6 倍，交互目标至少 44×44pt。
- 业务状态由 Job/Conversation 驱动；定时器仅控制展示，不推进任务。QUEUED 明确“任务已提交，等待处理”。
- 源绘制顺序、组效果、折射/色散/噪声、时长/easing/reduced motion 保留；不通过隐藏玻璃或关闭动效优化。
- 性能三轮/场景，每轮至少 10 秒；有效显示帧平均 ≥55 FPS、p95 间隔 ≤33.4ms，无应用引起的 ≥100ms 卡顿。捕获吞吐、JS RAF、CADisplayLink 不能替代显示帧。
- 静态稳定后 10 秒 capture/composition/RAF 为零；iOS、Android 各至少 20 分钟稳定性，五轮前后台、一次进程重启。
- 恢复密码 8–72 UTF-8 字节、八位验证码、60 秒发送冷却、每小时最多五次、最多五次尝试；保持非枚举响应、HMAC、一次消费和旧 JWT 撤销。
- 不编辑 `node_modules`，不把生成的 ios/android 工程当长期修复。保留 source-built React、SceneDelegate 和仓库内 Fabric 截图适配。
- 不自动迁移开发库；backend 测试只用已确认专用本地 `intellideploy_test`，URL 不指向未知环境。
- 未批准实际截图不生成批准基线；不向未知真人邮箱发送。用户已删除短信供应商/地区、接入和送达要求；手机号登录保留，短信恢复不计待办。
- 用户要求 agent 全部操作，不安排人工点击、读屏、收验证码。此 plan 明确使用 Maestro，必要时官方 XCTest/UIAutomator；安装和配置在实施时完成。
- `NOT_RUN/FAIL/INCOMPLETE` 不写成完成；平台 `release_ready=false` 不因本移动端 plan 自动改为 true。

## 执行准备、外部条件与命令约定

所有 shell 命令默认从仓库根目录执行；`npm --workspace frontend exec -- ...` 会使用 frontend 工作目录。计划代码片段是待加入的实现/测试内容，不代表这些接口现在已存在。

执行前只在当前 agent 进程设置以下非敏感变量，不改用户 shell 配置：

```bash
export MOBILE_RUN_ROOT="$PWD/.superpowers/sdd/2026-11-18-mobile-remaining-issues"
export MOBILE_FIGMA_SOURCE=/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221
export INTELLIDEPLOY_FIGMA_SOURCE="$MOBILE_FIGMA_SOURCE"
export INTELLIDEPLOY_DTO_PYTHON="$PWD/.venv/bin/python"
export DATABASE_URL=postgresql+psycopg://intellideploy:dev-only@127.0.0.1:55432/intellideploy_test
mkdir -p "$MOBILE_RUN_ROOT"
```

不得把 Token、密码、验证码、完整联系方式、私有正文写入计划、证据或命令历史。需要真实凭据时从用户确认的本地私密配置读取；命令仅引用变量名。

| 条件 | 当前状态 | 阻塞的步骤 | 处理规则 |
| --- | --- | --- | --- |
| 已批准 plan | 用户明确授权 Task 9–16 | 无授权阻塞 | 当前按编号推进本轮代码和真实验收 |
| iOS 自动化工具 | computer-use 当前不可调用；Maestro 尚未安装 | Task 12 操作与交互性能 | Task 9 安装配置 Maestro；不兼容时配置官方 XCTest，不交用户人工操作 |
| Android 设备与工具 | SDK/AVD 可见，设备未连接 | Task 13 设备验收与性能 | Task 9 配置专用模拟器及 Maestro/UIAutomator，全部由 agent 执行 |
| 本地 SMTP/TLS 邮箱 | 尚未配置 | Task 14 邮件收发/重置 | Task 14 用 Mailpit、独立证书与回环端口自建受控接收器，不需短信或人工收码 |
| 具体截图批准 | 尚未生成截图 | Task 15 批准基线写入 | 先完成可审核截图/差异包，再请求用户批准具体 hash |
| 有效原生 frame trace | 尚未采集 | Task 10/11 的显示性能 PASS | 工具支持真实帧事件才计算，否则保存 NOT_RUN，不用回调频率替代 |

用户要求先完成 plan，且已删除短信要求、要求 agent 全自动操作。设备工具及 Mailpit 本地邮箱由实施步骤配置，不再等待用户提供短信供应商、手机号地区或人工操作。具体截图批准是设计审核，保留用户明确批准 hash 的门禁，和设备人工操作无关。

## 任务依赖、文件职责和验收映射

| Task | 独立交付 | 依赖 | 主要文件/产物 | Spec 目标 |
| --- | --- | --- | --- | --- |
| 1 | 可重现当前视觉与状态清单 | plan 批准 | fixture、26 状态采集、baseline.json | A1、A4、A11 |
| 2 | 可移植 capability 证据 | 1 | capability-evidence.mjs、source collector | A5 |
| 3 | 统一提交/排队/任务到源 frame 语义 | 1 | jobVisualState.ts、jobSourceFrames.ts、MiboStage | A3 |
| 4 | 收集/批准/回归分离 | 1、3 | mobile-product-visual-contract.cjs、visual test | A4 |
| 5 | 登录与首页视觉修复 | 2–4 | LoginScreen、HomeScreen/Artwork、audit | A1、A2 |
| 6 | 商店/产品/广场视觉修复 | 2–4 | store/products/community、audit | A1、A2 |
| 7 | 辅助路由适配和旧断言更新 | 3、5、6 | AuthSupportPage、辅助 screens、E2E | A2 |
| 8 | 恢复重发与敏感输入生命周期 | 7 | recovery helpers、screen、关联 API | A10 |
| 9 | 必要依赖兼容、自动化工具与原生包 | 5–8 | package/lockfile、plugin、tools、build logs | A9 |
| 10 | 真正的原生测量契约与 before | 9；设备/操作条件 | metrics/report scripts、trace | A8 |
| 11 | 经测量定位的性能与资源修复 | 10 | capture/nativeScene/presentation、after | A8 |
| 12 | iOS 自动使用、会话、深链和长期稳定 | 9–11 | acceptance-ios.md、screens/logs | A6、A8 |
| 13 | Android 自动使用与长期稳定 | 9–11 | acceptance-android.md、trace/logs | A7、A8 |
| 14 | 本地 SMTP/TLS 收发与自动恢复验收 | 8、9 | Mailpit 配置、delivery report、自动收码 | A10 |
| 15 | 用户批准的最终产品截图基线 | 5–8、11；具体截图批准 | approval.json、approved snapshots | A1、A4 |
| 16 | 针对性回归与最终状态交接 | 所有可执行任务 | handoff、原报告、原生验收记录 | A1–A11 |

按编号串行推进。遇到外部条件缺失，记录对应步骤未执行，继续不依赖它的步骤；不能跳过性能 before 后声称优化通过。各任务交付与外部验收分别勾选，仍缺条件时最终 Task 16 只生成真实矩阵，整体不标全部完成。

---

### Task 1: 固定现状与 26 状态可重现输入

**Files:**
- Modify: `frontend/e2e/mobile-visual.spec.ts`（完整 fixtures 与仅采集入口）。
- Modify: `frontend/e2e/mobileVisualFixtures.ts`（补齐公开帖子、完整用户字段和 quota fixtures）。
- Test: `frontend/tests/mobileVisualFixtures.test.ts`。
- Create evidence: `$MOBILE_RUN_ROOT/baseline.json`、`baseline-26/`。

**Interfaces:**
- Consumes: `pairs` from `frontend/scripts/mobile-visual-contract.cjs`、`visualJobStates`、`makeVisualApp(number,status,phase)`。
- Produces: `visualPublicPosts` 为 schema-valid `CommunityPostResponse[]`；`MOBILE_VISUAL_MODE=collect|regression|approve` 中的 collect 只采集，不写 baseline。
- 每张 provenance 输出 actual/reference、hash、route、viewport、字号、browser version、fixtureVersion/sourceSha256/capturedAt；26 组编号不变。

- [x] **Step 1: 记录 HEAD、改动与现有证据 hash。** 使用 Python 读取文件生成 baseline.json，仅含 git status、source hash、已知测试/截图存在性。用 `git status --porcelain` 和 `git rev-parse HEAD`，不读取秘密环境变量。保存现有 `.native-*`/`ios/` 未跟踪清单，不删除它们。
- [x] **Step 2: 为未覆盖的公开帖子 DTO 加入真实 schema 校验。** 扩展现有 Python 子进程测试，从 `app.core.types` 导入 `CommunityPostResponse`，将 posts 同时传入 `CommunityPostResponse.model_validate`；测试其缺失正文/非法时间被拒绝，不能改用前端自定义类型逃过校验。

```ts
test('formal fixtures include public posts without private account data', () => {
  expect(visualPublicPosts.length).toBeGreaterThan(0);
  expect(JSON.stringify(visualPublicPosts)).not.toMatch(/password|access_token|phone_e164/);
  for (const post of visualPublicPosts) {
    expect(post.title).toBeTruthy();
    expect(post.body).toBeTruthy();
    expect(Number.isFinite(Date.parse(post.created_at))).toBe(true);
  }
});
```

- [x] **Step 3: 执行 fail-first。**

```bash
INTELLIDEPLOY_DTO_PYTHON="$PWD/.venv/bin/python" npm --workspace frontend test -- tests/mobileVisualFixtures.test.ts
```

新测试应因 `visualPublicPosts` 不存在而失败，不因 Python/源路径缺失失败。

- [x] **Step 4: 补完整 fixtures 与 collect 分支。** 从后端真实 DTO 构造仅供测试的公开帖子，并在视觉 fixture 中 mock `/api/community/posts`、`/auth/me` 和所读 quota 接口；fixture 不进入产品源码。capture 在 collect 时写图与 provenance 后返回，其他模式保留原断言。给每个测试添加 pageerror/React console error 收集，发生错误时采图后使该状态失败；所有状态独立采集。

```ts
const mode = process.env.MOBILE_VISUAL_MODE ?? 'regression';
if (!['collect', 'regression', 'approve'].includes(mode)) throw Error('Invalid visual mode');
// Place after screenshot/provenance writing, before baseline assertions.
if (mode === 'collect') return;
```

- [x] **Step 5: 采集当前 26 状态并运行原稿比较。**

```bash
MOBILE_VISUAL_MODE=collect npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-visual.spec.ts
npm --workspace frontend run visual:compare:mobile
```

第一条预期完整采集且无页面错误；第二条可以因实际像素差异失败，保留退出码及原指标。将当前 actual/provenance/overlay/report **复制**到 `baseline-26/`，不把它们批准为基线，不覆盖旧证据。

- [x] **Step 6: 提交本任务源码/测试。**

```bash
git add frontend/e2e/mobile-visual.spec.ts frontend/e2e/mobileVisualFixtures.ts frontend/tests/mobileVisualFixtures.test.ts
git commit -m "test(mobile): make formal state capture reproducible"
```

### Task 2: 移除必需的历史 capability 文件依赖

**Files:**
- Create: `frontend/scripts/capability-evidence.mjs`。
- Create: `frontend/tests/capabilityEvidence.test.ts`。
- Modify: `frontend/e2e/mobile-source-acceptance.spec.ts`。
- Test unchanged gates: `frontend/tests/sourceAcceptanceReport.test.ts`。

**Interfaces:**
- Consumes: 显式 `INTELLIDEPLOY_CAPABILITY_SNAPSHOT` 文件路径；未传则只记录未选择，不猜其他 checkout。
- Produces: `readCapabilityEvidence(path?: string): Promise<{status:'COLLECTED'|'NOT_RUN'; path:string|null; sha256:string|null; historical:boolean; snapshot:object|null; reason?:string}>`。
- JSON 格式 `schema:1, sourceSha256, gitCommit, collectedAt, environment:'controlled-local'|'historical', dataMode:'readonly-api-snapshot', getResults:[{path,status}]`。只含允许字段；旧快照必须显式导入并保留历史 provenance，不能虚构采集时间。

- [x] **Step 1: 写缺失与非法输入测试。**

```ts
import {readCapabilityEvidence} from '../scripts/capability-evidence.mjs';
test('no chosen history keeps collection usable without asserting API PASS', async () => {
  expect(await readCapabilityEvidence()).toMatchObject({status:'NOT_RUN',snapshot:null,path:null});
});
test('an explicitly missing snapshot preserves its path and missing reason', async () => {
  const r = await readCapabilityEvidence('/nonexistent/mobile-capability.json');
  expect(r.status).toBe('NOT_RUN'); expect(r.reason).toMatch(/missing/i);
});
```

在测试中另用临时文件覆盖非法 JSON、401/500、混合源 hash、额外 Token/正文字段被拒绝、有效历史快照保留 `historical=true` 和 hash。

- [x] **Step 2: 运行 fail-first。**

```bash
npm --workspace frontend test -- tests/capabilityEvidence.test.ts tests/sourceAcceptanceReport.test.ts
```

- [x] **Step 3: 实现最小文件读取和白名单验证，替换 collector 尾部硬编码。**

```js
export async function readCapabilityEvidence(path) {
  if (!path) return {status:'NOT_RUN',path:null,sha256:null,historical:false,snapshot:null,reason:'not selected'};
  let bytes;
  try { bytes = await readFile(path); }
  catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return {status:'NOT_RUN',path,sha256:null,historical:false,snapshot:null,reason:'missing snapshot'};
  }
  const snapshot = JSON.parse(bytes.toString('utf8'));
  validateCapabilitySnapshot(snapshot); // Defined in this file; schema/field checks below.
  return {status:'COLLECTED',path,sha256:createHash('sha256').update(bytes).digest('hex'),
    historical:snapshot.environment==='historical',snapshot};
}
```

`validateCapabilitySnapshot` 校验上述完整格式、合法日期/40 位 commit/64 位源 hash、GET 路径不含 query/fragment、status 为 100–599 整数、对象字段白名单。collector 再校验与本次 sourceSha256 相同；非法快照抛错，`NOT_RUN` 不阻止 records.json 和附件写出。API 状态按 401/403/500 分别记录访问限制/失败，不映射全体 PASS。

- [x] **Step 4: 如需新 API 摘要，先确认本地端点与测试账号，显式 GET。** 使用现有 API 客户端读取本次需要的 `/auth/me`、本人 `/api/apps`、公开 `/api/community/posts`、`/api/community/apps`，只保留路径/status，不保留返回正文。快照独立写入 run root 并设 `controlled-local`。无确认环境就只执行缺历史诊断，不启动开发 API 或迁移开发库。
- [x] **Step 5: 跑单测与 26 状态源收集。**

```bash
npm --workspace frontend test -- tests/capabilityEvidence.test.ts tests/sourceAcceptanceReport.test.ts
INTELLIDEPLOY_SOURCE_ACCEPTANCE_OUTPUT=artifacts/mobile-remaining-source npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-source-acceptance.spec.ts
```

预期输出 26 records；缺历史输入时 `readonlyCapability.status=NOT_RUN`，汇总仍允许 `INCOMPLETE`，不能放宽真实数据门禁。记录 node/path/font/paint 的未匹配项供 Task 5/6 修复。

- [x] **Step 6: 提交。**

```bash
git add frontend/scripts/capability-evidence.mjs frontend/tests/capabilityEvidence.test.ts frontend/e2e/mobile-source-acceptance.spec.ts
git commit -m "test(mobile): decouple source evidence from missing history"
```

### Task 3: 统一提交、排队、运行状态与源 frame

**Files:**
- Modify: `frontend/features/chatbot/jobVisualState.ts`。
- Create: `frontend/features/chatbot/jobSourceFrames.ts`。
- Modify: `frontend/components/mobile/MiboStage.tsx`、`frontend/features/chatbot/CreateWorkspaceView.tsx`。
- Modify: `frontend/e2e/mobileVisualFixtures.ts`、`mobile-source-rendering.spec.ts`、`mobile-source-acceptance.spec.ts`。
- Test: `frontend/tests/jobVisualState.test.ts`、`mobileVisualFixtures.test.ts`、`sourceMotionRendered.test.tsx`。

**Interfaces:**
- 保持 `getJobVisualState(job: JobSnapshot|null): JobVisualState`，添加 `submitting`、`queued` 两种 kind，旧 `thinking` 仅保留真实运行展示需要，不再用于排队/提交。
- Produces: `getSubmittingVisualState(): JobVisualState`；`jobSourceFrame(kind:JobVisualKind,hasDetails:boolean): MiboFrameId`；`formalJobStates` 为九个 `readonly [page:number,status:JobStatus,phase:string,frame:MiboFrameId]` 四元组。
- `MiboFrameId` 是现有 miboRenderEvidence.frames keys 的字面量联合；用 type import，不把 raw Kiwi/miboSourceAudit 引入生产。

- [x] **Step 1: 写真实语义测试。**

```ts
test('queued and submitting do not claim worker execution', () => {
  expect(getJobVisualState(job('QUEUED'))).toMatchObject({kind:'queued',title:'任务已提交，等待处理',canCancel:true});
  expect(getSubmittingVisualState()).toMatchObject({kind:'submitting',title:'正在提交需求',canCompose:false,canCancel:false});
  expect(jobSourceFrame('queued',false)).toBe('849:3608');
  expect(jobSourceFrame('submitting',false)).toBe('846:3544');
});
```

复用 `job()` helper 补未知 phase、WAITING_USER/PAUSED_QUOTA/FAILED/CANCELLED、verifying_live、building 有/无长回复的 frame 和动作门禁测试；正常成功仍要求真实 DTO delivery。

- [x] **Step 2: 运行 fail-first。**

```bash
npm --workspace frontend test -- tests/jobVisualState.test.ts tests/mobileVisualFixtures.test.ts
```

- [x] **Step 3: 实现共享映射与提交态。**

```ts
export function getSubmittingVisualState(): JobVisualState {
  return {kind:'submitting',title:'正在提交需求',percentage:null,detailItems:[],
    canCompose:false,canCancel:false,canResume:false};
}
```

`jobSourceFrame` 完整覆盖所有 kind：greeting→845:3479，submitting→846:3544，queued/thinking/waiting_user/paused_quota/failed/cancelled/working→849:3608，clarifying→849:3705，retrieving→849:3794，implementing→849:3883，building→849:3972 或 852:4242，validating→852:4061，deploying/verifying_live→852:4150，succeeded→852:4391。`formalJobStates` 按 spec page 48–55/58 表定义；三个测试 collector 导入共享数组，MiboStage 导入共享函数替换本地 stateFrames。

CreateWorkspaceView 使用 `getSubmittingVisualState()`，不再手写“Mibo 正在思考中”；保持 page 47 source hint 和原动作/easing。检查所有 `JobVisualKind` consumers，为新增 kind 补完整分支，不能靠类型断言忽略。

- [x] **Step 4: 验证标题、frame 和动作均未靠计时推进。**

```bash
npm --workspace frontend test -- tests/jobVisualState.test.ts tests/mobileVisualFixtures.test.ts tests/sourceMotionRendered.test.tsx
npm --workspace frontend run typecheck
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-chatbot.spec.ts mobile-source-rendering.spec.ts
```

仅将对应提交/排队文案断言更新为批准语义，保持成功 URL、权限、输入和动效连续性原断言。

- [x] **Step 5: 提交。**

```bash
git add frontend/features/chatbot/jobVisualState.ts frontend/features/chatbot/jobSourceFrames.ts frontend/features/chatbot/CreateWorkspaceView.tsx frontend/components/mobile/MiboStage.tsx frontend/e2e/mobileVisualFixtures.ts frontend/e2e/mobile-source-rendering.spec.ts frontend/e2e/mobile-source-acceptance.spec.ts frontend/tests/jobVisualState.test.ts frontend/tests/mobileVisualFixtures.test.ts
git commit -m "fix(mobile): distinguish submission and queued job presentation"
```

### Task 4: 产品截图批准契约与正式回归门禁

**Files:**
- Create: `frontend/scripts/mobile-product-visual-contract.cjs`。
- Create: `frontend/tests/mobileProductVisualApproval.test.ts`。
- Modify: `frontend/e2e/mobile-visual.spec.ts`、`frontend/scripts/compare-mobile-visuals.mjs`。
- Preserve: `frontend/scripts/mobile-visual-contract.cjs`、`frontend/tests/mobileVisualGate.test.ts` 的原稿阈值与门禁。

**Interfaces:**
- Produces: `assertProductApproval(approval, candidate): void`；`productBaselineName(actualName:string):string` 返回 `product-` 前缀文件名。
- `candidate={schema:1,sourceSha256,fixtureVersion,browserVersion,platform,rows:[{actual,actualSha256,route,viewport,fontScale,state}]}`，正式 rows 恰好 26 条；辅助页另列 supplementalRows，不计原稿 26。
- `approval={schema:1,scope:'mobile-product',approvedBy:'user',approvedAt,approvalEvidence,sourceSha256,fixtureVersion,browserVersion,platform,rows:[...candidateRows, allowedDifferences:string[]]}`。approvalEvidence 指向用户批准事实记录；没有批准不创建这个文件。

- [x] **Step 1: 写缺批准、缺行、hash/输入变化的拒绝测试。**

```ts
test('requires approval of the exact captured input and hashes', () => {
  const candidate = candidate26(); // Local test helper: 26 names from pairs and fixed valid metadata.
  expect(() => assertProductApproval(null,candidate)).toThrow(/approval/i);
  const approved = approvalFor(candidate); // Local test helper: complete approval object described above.
  expect(() => assertProductApproval(approved,candidate)).not.toThrow();
  candidate.rows[0].actualSha256='b'.repeat(64);
  expect(() => assertProductApproval(approved,candidate)).toThrow(/hash/i);
});
```

`candidate26()` 用 pairs 产生实际/参考名称、合法日期/hash、固定 route/viewport/fontScale 和版本；`approvalFor` 深拷贝 rows，加明确 approvalEvidence 及 differences。测试里构造批准仅测试 validator，不能当真实批准输出到 artifacts。

- [x] **Step 2: fail-first。**

```bash
npm --workspace frontend test -- tests/mobileProductVisualApproval.test.ts tests/mobileVisualGate.test.ts
```

- [x] **Step 3: 实现白名单验证与独立产品 snapshot 名称。** `assertProductApproval` 检查 schema/scope/user/有效日期/evidence、26 pair 唯一性和 candidate 元数据；逐行核对 hash/route/state/viewport/fontScale 和允许差异数组。更改正式模式：collect 只产 candidate；approve 在 Task 15 的批准文件明确匹配后才 `toHaveScreenshot(productBaselineName(name))`；regression 用批准baseline本身构成candidate，校验其文件hash及输入版本，然后以原固定容差比较新actual。不要求新actual文件hash等于baseline，以免把可接受的栅格噪声当成批准失效。

```js
function productBaselineName(name) {
  if (!/^[a-z]+-page-\d{2}\.png$/.test(name)) throw Error('Invalid actual name');
  return `product-${name}`;
}
```

Task 4 不运行 approve，不生成截图 baseline。原稿 compare 仍将实际 FAIL 写入原稿 report；产品比较使用独立 report/名称，不把产品批准变成原稿 PASS。保留原稿baseline更新分支中的 `assertVisualApproval`；产品mode走独立target分支，不执行原稿baseline更新，更不覆盖原稿图。批准缺失、baseline缺失/被修改、输入版本变化均须正式失败。

- [x] **Step 4: 单测与 collect 验证。**

```bash
npm --workspace frontend test -- tests/mobileProductVisualApproval.test.ts tests/mobileVisualGate.test.ts
MOBILE_VISUAL_MODE=collect npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-visual.spec.ts
```

预期完整 candidate/provenance；批准状态为待审核；正常 regression 此时拒绝缺批准。

- [x] **Step 5: 提交。**

```bash
git add frontend/scripts/mobile-product-visual-contract.cjs frontend/tests/mobileProductVisualApproval.test.ts frontend/e2e/mobile-visual.spec.ts frontend/scripts/compare-mobile-visuals.mjs
git commit -m "test(mobile): require explicit approval for product visual baselines"
```

### Task 5: 登录与首页的逐节点视觉和字号修复

**Files:**
- Modify as diagnosed: `frontend/screens/login/LoginScreen.tsx`、`frontend/screens/home/HomeScreen.tsx`、`frontend/features/home/HomeArtwork.tsx`、`HomeMotionBackdrop.native.tsx`、`OrderedHomeCards.native.tsx`。
- Test: `frontend/e2e/mobile-login-fonts.spec.ts`、`mobile-home.spec.ts`、`mobile-auth-interactions.spec.ts`、`frontend/tests/homeContent.test.ts`、`responsiveLayout.test.ts`、`mobileFonts.test.ts`。
- Create evidence: `$MOBILE_RUN_ROOT/visual-audit-login-home.md`（九个正式状态）。

**Interfaces:**
- Consumes: Task 2 源几何/字体记录、Task 4 candidate 图，`sourceNode(id)`、`sourceBox(frame,id)`、`expectNoHorizontalOverflow(page)`、`expectTouchTarget(locator)`。
- Produces: 每项 defect 的 frame/node、预期源属性、实际属性、根因文件、回归断言、before/after 图；无差异项也明确写验证范围。
- 字号读取 native `useWindowDimensions().fontScale ?? 1`；浏览器文字压力测试单列，不能标为设备系统字号 PASS。

- [x] **Step 1: 审九个状态的 actual/reference/overlay 及源记录。** page 01 消除浮层后的协议/记住我、错误提示和 hero；page 02/29–35 检查卡片、词云、字体、用户名与展开内容。源值来自有效 override 和祖先变换，不能从截图测数字后覆盖源值。
- [x] **Step 2: 添加独立命中与字号压力的失败断言。** 在已有 E2E 加以下核心断言，使用真实 render 结果而非复写实现：

```ts
const controls = ['login-privacy','login-privacy-link','login-remember'];
await page.getByTestId('login-privacy').scrollIntoViewIfNeeded();
const boxes = await Promise.all(controls.map(async id => {
  const target = page.getByTestId(id);
  await expectTouchTarget(target); return (await target.boundingBox())!;
}));
const intersects = (a, b) => Math.min(a.x+a.width,b.x+b.width)>Math.max(a.x,b.x)
  && Math.min(a.y+a.height,b.y+b.height)>Math.max(a.y,b.y);
expect(intersects(boxes[0],boxes[1])).toBe(false);
expect(intersects(boxes[1],boxes[2])).toBe(false);
await page.getByTestId('login-remember').click();
await expect(page.getByTestId('login-remember')).toHaveAttribute('aria-checked','true');
await expect(page.getByTestId('login-privacy')).toHaveAttribute('aria-checked','false');
```

依次覆盖五宽度和短屏；长用户名 fixture 验证完整阅读入口不挤 Mibo；每个确认的字体/几何 defect 加 `sourceBox` 或有效 source font 对照断言。大字号 component 检查由 mock `fontScale` 和实际布局计算触发；浏览器压力测试与 Task 12/13 的真实系统字号分开。

- [x] **Step 3: 运行新断言，确认确切失败。**

```bash
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-auth-interactions.spec.ts mobile-login-fonts.spec.ts mobile-home.spec.ts
```

已通过的项不做无必要改动。把实际失败及节点预期记入 audit，然后仅修对应共享根因。

- [x] **Step 4: 修复确认问题。** 登录默认 375 仍按源锚点；较大 fontScale/窄屏时协议与记住我可换行并增加区块高度，后续提交/忘记密码/社交入口整体下移，不互相覆盖。实现时将重复 `top` 的偏移集中在本组件内：

```ts
const {fontScale = 1} = useWindowDimensions();
const expandedPreferences = fontScale > 1.2 || screenWidth < 360;
const preferenceExtraHeight = expandedPreferences ? 44 : 0;
// Apply the same extra height to the surrounding section and every control below it.
// Default-size/source positions stay at their existing values.
```

字号超出此双行容量时根据文本 onLayout 实测增高，不能限制 `allowFontScaling` 掩盖溢出。首页只修被测量证明错误的源字号/变换/容器：长名保持阅读能力、展开主体可滚动、卡片背景不重复绘制；保持 API 内容及原 open/close easing。

- [x] **Step 5: 复跑局部测试和九状态采集。**

```bash
npm --workspace frontend test -- tests/homeContent.test.ts tests/responsiveLayout.test.ts tests/mobileFonts.test.ts
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-auth-interactions.spec.ts mobile-login-fonts.spec.ts mobile-home.spec.ts
MOBILE_VISUAL_MODE=collect npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-visual.spec.ts --grep 'login|home'
```

把差异分为 CONFIRMED_DEFECT_FIXED、APPROVED_PRODUCT_SEMANTICS、UNVERIFIED_SOURCE_ATTRIBUTE；未验证不得转 PASS。尚未批准任何新图。

- [x] **Step 6: 仅提交实际修改的上述源/测试文件。** 用 `git diff --name-only -- frontend/screens/login frontend/screens/home frontend/features/home frontend/tests frontend/e2e` 核对路径，逐个 `git add` 实际列表，不加入整个目录；提交信息 `fix(mobile): align login and home layout with source geometry`。若没有产品缺陷，提交新验收断言并在 audit 说明无需改源。

### Task 6: 商店、榜单、产品、广场逐页视觉收尾

**Files:**
- Modify as diagnosed: `frontend/features/store/StoreScreen.tsx`、`StoreRankingScreen.tsx`、`frontend/features/products/ProductFolder.tsx`、`ProductList.tsx`、`LibraryScreen.tsx`、`frontend/screens/community/CommunityScreen.tsx`、`frontend/features/community/DiscoveryCard.tsx`。
- Test: `frontend/e2e/mobile-store.spec.ts`、`mobile-store-controls.spec.ts`、`mobile-products.spec.ts`、`mobile-community.spec.ts`、`mobile-community-typography.spec.ts`、`mobile-query-interactions.spec.ts`、`mobile-public-share.spec.ts`。
- Create evidence: `$MOBILE_RUN_ROOT/visual-audit-store-products-community.md`。

**Interfaces:**
- Consumes: PUBLIC publication/post DTO、原分页/筛选/分享 callbacks、sourceNode/sourceBox、source rail progress。
- Produces: page 03/40/56/57/59/60 的源结构/文字/布局/绘制核对与长内容/空列表/错误场景回归；不增业务指标。

- [x] **Step 1: 核对六状态与已有未匹配 paint/font 节点。** page 03/40 对预览、卡槽、分类/筛选区及长名；56/57 对文件夹及五槽；59/60 对发现流起点 x21/y188、终点 x−73、正文有效源行高和话题控件。点名每个唯一源节点；多候选用父链/变换排除，不凭“未匹配”猜缺组件。
- [x] **Step 2: 为确认缺陷写准确失败回归。** 新增/扩展 E2E 测量源 rail 位置和控制命中；使用公开 fixture 长作者/标题/正文，检查正文末尾可滚到、分类和搜索改变真实结果、清空恢复、公开分享不携私有列表。

```ts
await page.goto('/community');
const rail = page.getByTestId('community-source-rail');
await expect(rail).toBeVisible();
const initial = (await rail.boundingBox())!;
expect(Math.abs(initial.x - 21)).toBeLessThanOrEqual(1);
await rail.hover(); await page.mouse.wheel(94,0);
await expect.poll(() => rail.getAttribute('data-source-progress')).toBe('1');
await expectNoHorizontalOverflow(page);
```

上述 x21 仅在 375 参考视口使用；其他宽度依据已有缩放/偏移策略，不把参考坐标强加给所有设备。字体测试从原始有效覆盖读取普通/较高正文行高，保持原阈值。

- [x] **Step 3: 运行局部 fail-first 并定位实际根因。**

```bash
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-store.spec.ts mobile-products.spec.ts mobile-community-typography.spec.ts mobile-query-interactions.spec.ts
```

- [x] **Step 4: 修源容器/字体/裁切或共用控件。** 使用确认的 `sourceBox` 和有效 font 结果；槽内摘要允许截断但详情保留完整文本。控件采用 visual 与 min44 命中区分离：

```tsx
<Pressable accessibilityRole="button" onPress={onPress}
  style={{minWidth:44,minHeight:44,alignItems:'center',justifyContent:'center'}}>
  <View pointerEvents="none" style={{width:sourceIconWidth,height:sourceIconHeight}}>{icon}</View>
</Pressable>
```

`sourceIconWidth/sourceIconHeight` 在修改组件内取该控件的原源值。长标题用原字号加槽宽/numberOfLines/完整入口处理，不全局减字号；记录缺图片的真实占位为产品差异，不能换回 Pawzzle 示例。保持更新时间排序、最新十条、真实通知和安全分享。

- [x] **Step 5: 运行六状态、查询/分享和对应动效回归。**

```bash
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-store.spec.ts mobile-store-controls.spec.ts mobile-products.spec.ts mobile-community.spec.ts mobile-community-typography.spec.ts mobile-query-interactions.spec.ts mobile-public-share.spec.ts
MOBILE_VISUAL_MODE=collect npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-visual.spec.ts --grep 'store|products|community'
npm --workspace frontend test -- tests/storeFilters.test.ts tests/productViewModel.test.ts tests/communityViewModel.test.ts tests/communitySourceRailResponder.test.tsx
```

输出上述六状态逐项结论，并将 Task 3 的 11 个 Chatbot 状态用同样方式审查标题/回复/源锚点，完成全部 26 状态 audit。若 Chatbot 源容器确有 defect，在相应 MiboStage/AppDetailScreen 上补失败断言并修复，不能只把状态差异归类后结束。

- [x] **Step 6: 按 audit 列表提交实际源/测试文件。** 提交信息 `fix(mobile): close confirmed store product and community visual gaps`；不提交图片、原源包、node_modules 或无关 frontend 文件。

### Task 7: 辅助页面、原生安全区与过时注册断言

**Files:**
- Modify: `frontend/features/auth/AuthSupportPage.tsx`、`frontend/app/_layout.tsx`、`frontend/screens/settings/SettingsScreen.tsx`、`screens/notifications/NotificationsScreen.tsx`、`screens/legal/PrivacyScreen.tsx`。
- Modify as diagnosed: `frontend/screens/billing/BillingScreen.tsx`、`screens/app-detail/AppDetailScreen.tsx`、`screens/community/PublicationScreen.tsx`、`frontend/features/products/LibraryScreen.tsx`。
- Modify: `frontend/e2e/mobile-visual-pending.spec.ts`。
- Create: `frontend/e2e/mobile-support-responsive.spec.ts`、`frontend/tests/authSupportLayout.test.tsx`。
- Test: `frontend/e2e/mobile-settings-privacy.spec.ts`、`mobile-notifications.spec.ts`。

**Interfaces:**
- `AuthSupportPage({title,children})` 保持接口；增加稳定 `support-scroll`、`support-title` testID 和可测滚动末端，不将 VISUAL_PENDING 字样显示给用户。
- Produces: 所有既有移动路由的 loading/empty/error/long content、五宽度/短屏、辅助截图 provenance。大字体 system 结果由 Task 12/13 补充。

- [x] **Step 1: 写辅助页可触达/读到底的 E2E 和无重复 safe-area padding 单测。**

```ts
for (const width of [320,360,375,390,430]) {
  test(`support pages fit ${width}pt`, async ({page}) => {
    await page.setViewportSize({width,height:568});
    await page.goto('/privacy');
    await page.getByText('阅读与同意',{exact:true}).scrollIntoViewIfNeeded();
    await expect(page.getByRole('button',{name:'返回',exact:true})).toBeVisible();
    await expectNoHorizontalOverflow(page);
    await page.goto('/settings');
    await expect(page.getByText('登录后查看账号与额度')).toBeVisible();
  });
}
```

单测 mock 非对称 insets 和 fontScale，检查共享 header/body 各自承担安全区，不重复叠加，并用 onLayout 实测文字高度推进布局。补通知长列表末条可达、设置请求错误重试、额度事实保留、公开详情匿名 copy/favorite 登录边界。

- [x] **Step 2: fail-first，单独收集旧 pending 注册用例失败。**

```bash
npm --workspace frontend test -- tests/authSupportLayout.test.tsx
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-support-responsive.spec.ts mobile-visual-pending.spec.ts
```

- [x] **Step 3: 更新已废弃四字段注册断言，保留安全契约。** `/register?next=/community` 必须跳到统一 `/login`；测试 `/auth/exchange` 失败不跳转、保持输入、重试恰好一次，并最终到安全 next。删掉“旧注册页仍可填四字段”的断言，改为相应统一登录断言；billing/detail/publication 的测试保留。旧注册专属 VISUAL_PENDING 不再要求出现，其他 metadata 仍不显示给用户。

```ts
await page.goto('/register?next=%2Fcommunity');
await expect(page).toHaveURL(/\/login\?next=%2Fcommunity$/);
await expect(page.getByTestId('login-account')).toBeVisible();
await expect(page.getByLabel('确认密码',{exact:true})).toHaveCount(0);
```

- [x] **Step 4: 修共享页面避让及核对首页 native header。** `AuthSupportPage` ScrollView 有 flex:1、keyboardShouldPersistTaps 和底部 inset；header 按实际 top inset 处理一次；字号变大可增高。核对 `_layout` 原生 index 的 Stack header 与 HomeScreen 自绘 header，若重复则 `headerShown:false`，添加 native bootstrap/navigation 回归，不能因浏览器无 header 就忽略。

```tsx
<ScrollView testID="support-scroll" style={{flex:1}} keyboardShouldPersistTaps="handled"
  contentContainerStyle={{paddingTop:20,paddingBottom:insets.bottom+24}}>
  <GlassCard style={{padding:20,gap:16}}>{children}</GlassCard>
</ScrollView>
```

不强行引入统一页面框架；只修现有共享容器和实测失败页面。屏幕状态请求使用现有 epoch/abort；若新增可见错误重试，复用本页 load 函数而非导航返回重试。

- [x] **Step 5: 运行辅助页、旧 pending、通知、路由回归并采辅助图。**

```bash
npm --workspace frontend test -- tests/authSupportLayout.test.tsx tests/authBootstrapBoundary.test.tsx
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-support-responsive.spec.ts mobile-visual-pending.spec.ts mobile-settings-privacy.spec.ts mobile-notifications.spec.ts
```

辅助图包含 settings/privacy/password-recovery/notifications/billing/app-detail secondary/publication/favorites/recent；正常、空、错误、长列表输入通过具名 fixtures 切换，记录 supplementalRows，不冒充 Figma 26 对。

- [x] **Step 6: 提交实际修改文件。** 提交信息 `fix(mobile): finish support route layout and current auth acceptance`。

### Task 8: 邮箱恢复重发、冷却与敏感输入清理

**Files:**
- Create: `frontend/features/auth/recoveryState.ts`、`frontend/tests/recoveryState.test.ts`。
- Modify: `frontend/screens/auth/PasswordRecoveryScreen.tsx`、`frontend/screens/legal/PrivacyScreen.tsx`。
- Create: `frontend/e2e/mobile-password-recovery.spec.ts`。
- Modify only if server retry metadata needed: `backend/app/auth/recovery.py`、`backend/app/routers/auth.py`、`backend/app/schemas/user.py`、生成的 API client。
- Test: `tests/phase1/test_password_recovery.py`。

**Interfaces:**
- Produces: `remainingCooldown(retryAt:number,now:number):number`、`validateRecoveryInput(code:string,password:string):string|null`。
- `retryAt` 为进程内毫秒时间戳；请求成功后 now+60000，429 以服务器 Retry-After 秒值校准（缺失则60秒）；只存 account/channel 也须避免进入证据，不持久化 code/password。
- `authAPI.requestPasswordRecovery(account)` / `confirmPasswordRecovery(account,code,password)` 保持调用，若成功响应新增 cooldown 字段则同步 schema/client。

- [x] **Step 1: 写时间与密码边界测试。**

```ts
test('cooldown depends on elapsed time, not a suspended interval count', () => {
  expect(remainingCooldown(60000,0)).toBe(60);
  expect(remainingCooldown(60000,60500)).toBe(0);
});
test('eight ASCII digits and password bytes are enforced without trimming', () => {
  expect(validateRecoveryInput('12345678',' valid-password ')).toBeNull();
  expect(validateRecoveryInput('１２３４５６７８','password123')).not.toBeNull();
  expect(validateRecoveryInput('12345678','中'.repeat(25))).not.toBeNull();
});
```

- [x] **Step 2: fail-first。**

```bash
npm --workspace frontend test -- tests/recoveryState.test.ts
```

- [x] **Step 3: 实现 helper 和页面重发。**

```ts
export const remainingCooldown = (retryAt:number, now:number) => Math.max(0,Math.ceil((retryAt-now)/1000));
export function validateRecoveryInput(code:string,password:string):string|null {
  if (!/^[0-9]{8}$/.test(code)) return '请输入 8 位数字验证码';
  let bytes=0;
  for (const char of password) {
    const cp=char.codePointAt(0)!;
    if(cp>=0xD800&&cp<=0xDFFF) return '新密码包含无效字符';
    bytes+=cp<=0x7F?1:cp<=0x7FF?2:cp<=0xFFFF?3:4;
  }
  return bytes<8||bytes>72 ? '新密码需为 8–72 个 UTF-8 字节' : null;
}
```

页面验证码阶段新增 `recovery-resend`、冷却说明和共用 ref 提交互斥。AppState active 时按实际时间重算；请求失败不切成已发送，不阻断可重试；修改账号/取消/离页/成功清空 code/password，响应通过 mounted/epoch 防止回写卸载页面。429 的 retry metadata 非枚举，不增加账号存在性字段。恢复文案说明邮箱通道；手机号输入收到真实 unavailable，不能显示短信已发送。

- [x] **Step 4: 写并跑重发/错误/后台/取消 E2E。** 使用 Playwright clock 控制冷却，不等待真实60秒。

```ts
await page.clock.install();
await page.route('**/auth/password-recovery/request',r=>r.fulfill({status:202,json:{message:'若账号存在且可用，验证码将发送至相应联系方式'}}));
await page.goto('/password-recovery');
await page.getByTestId('recovery-account').fill('test@example.test');
await page.getByTestId('recovery-request').click();
await expect(page.getByTestId('recovery-resend')).toBeDisabled();
await page.clock.fastForward(61000);
await expect(page.getByTestId('recovery-resend')).toBeEnabled();
```

另外覆盖503不出现验证码输入、429不误提示成功、重置204后的清空/回登录、返回/切账号后延迟响应失效、UTF-8与空格密码不被裁剪。

```bash
npm --workspace frontend test -- tests/recoveryState.test.ts
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-password-recovery.spec.ts mobile-auth-interactions.spec.ts
PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_password_recovery.py -q
```

若 API 变更，先 `npm run api:generate`，再运行 API client tests 和 frontend typecheck；无 API 变更不改生成文件。

- [x] **Step 5: 提交。** 提交 helper/screen/tests 及必要 schema/client，信息 `fix(mobile): complete email recovery resend and lifecycle handling`；不加入 SMS provider。

### Task 9: 自动化工具、必要兼容调整与可重建原生包

**Files:**
- Modify only if justified: `frontend/package.json`、根 `package-lock.json`、`frontend/app.config.js`、`frontend/plugins/withIntelliDeployIOS.js`。
- Create: `frontend/scripts/run-native-acceptance.mjs`、`frontend/tests/nativeAcceptanceRunner.test.ts`。
- Create: `tests/phase1/mobile_acceptance_api.py`、`scripts/prepare_mobile_acceptance.py`、`tests/phase1/test_mobile_acceptance_environment.py`。
- Preserve: `frontend/native/IOSViewScreenshotService.mm`、`frontend/scripts/ios-scene-lifecycle-patch.mjs`。
- Evidence: tools.json、compatibility.md、ios/Android build logs，专用 `.mobile-remaining-derived/` 与 Android build 输出。

**Interfaces:**
- `run-native-acceptance.mjs --device <id> --flow <yaml> --output <dir>`，读取 run root 的私密 credentials.json 并只通过 Maestro 支持的子进程 env 前缀传入 MAESTRO_USERNAME/MAESTRO_PASSWORD/MAESTRO_APP_ID/MAESTRO_JOB_ID；不将它们放 CLI 参数或原始 console 输出。旧 flow 的 USERNAME/PASSWORD 在 YAML env 区显式引用这些前缀变量。
- `prepare_mobile_acceptance.py --run-root <dir>` 仅接受上述 DATABASE_URL 本地test库；生成 run 独有用户、app/job/conversation 测试记录与私密 credentials.json（0600）、非敏感 manifest.json。fixture task 数据与真实 API 分开注明；不启动 Worker/模型。
- `mobile_acceptance_api.py <port>` 复用 `app.main.app`，启动127.0.0.1:9202；没有修改产品API行为的 fixture开关。Android 通过 adb reverse tcp:9202 连接。

- [x] **Step 1: 检查工具、兼容来源与空闲端口。**

```bash
java -version
xcrun simctl list devices available
adb devices -l
emulator -list-avds
npm ls react react-native react-native-svg react-native-worklets --all
EXPO_OFFLINE=1 npm --workspace frontend exec -- expo install --check
```

在线查 Expo SDK 55 与 RN/SVG 官方兼容页，记录具体来源/版本；离线 warning 不单独触发升级。确认本轮端口8087、9202、18025、19125未被占用，不终止用户服务。
选定后在本轮进程设置 `MOBILE_IOS_DEVICE`、`MOBILE_ANDROID_DEVICE` 和记录的Maestro路径；Android serial必须按专用AVD名称从adb查询确认，不能使用“第一个设备”。更新tools.json而非用户系统环境。
- [x] **Step 2: 安装并记录 Maestro，而非等待用户操作。** 官方安装入口 `https://docs.maestro.dev/getting-started/installing-maestro`、CLI 参数入口 `https://docs.maestro.dev/maestro-cli/maestro-cli-commands-and-options`。下载官方 installer 到本轮目录、读取并核对其下载域名/安装路径，再运行；记录实际版本/installer hash/Java版本，不改用户 shell profile。

```bash
curl -fL https://get.maestro.mobile.dev -o "$MOBILE_RUN_ROOT/install-maestro.sh"
bash "$MOBILE_RUN_ROOT/install-maestro.sh"
"$HOME/.maestro/bin/maestro" --version
"$HOME/.maestro/bin/maestro" test --help
```

仅本轮使用可用的 Java17+ 路径。Maestro iOS27不兼容时读取完整 driver日志，按官方兼容说明修复或创建独立 XCTest/UIAutomator target，运行同一流程/AX断言；不请求用户手动操作，不以未经证实坐标代替语义定位。平台runner文件分别为 `frontend/native-tests/ios/MobileAcceptanceTests.swift`、`frontend/native-tests/android/MobileAcceptanceTest.kt`，只在实际需要时添加。
官方fallback采用语义testID，例如XCTest的 `XCUIApplication(bundleIdentifier: "cn.elliotttzhang.intellideploy")`、`textFields["login-account"]`、`secureTextFields["login-password"]`、`buttons["login-submit"]`；从runner的私密environment读取凭证。用现有CocoaPods xcodeproj库生成本run独立UI-testing target及shared scheme，再通过 `xcodebuild test` 执行；Android等价用 `UiDevice.findObject(By.res(id))` 和 `UiObject2.setText/click`，通过独立instrumentation target执行。所有最终页内容都必须断言，不能只assert tap调用返回。
- [x] **Step 3: 为隔离API启动和私密runner写 fail-first。** pytest 检查未知/远端/开发数据库被拒绝、fixture只修改本run数据；Vitest 用 mock spawn 验证secret只进env、参数不含密码、无效device/flow拒绝、非零exit失败、清理后台进程。

```ts
expect(childArguments.join(' ')).not.toContain(privatePassword);
expect(childEnvironment.MAESTRO_PASSWORD).toBe(privatePassword);
expect(sanitizedLog).not.toContain(privatePassword);
```

这些值只在测试内生成，runner本身解析真实私密文件。环境prepare重用 `User`/auth service、App/Job及现有DTO；使用每次run独有前缀，重复执行不重复额度，拒绝覆写既有用户，不清空数据库。
受控账号的邮箱使用本地Mailpit专用域、登录UI优先使用其真实返回的旧用户名；API/runner不把私密值编进EXPO_PUBLIC常量。

```bash
npm --workspace frontend test -- tests/nativeAcceptanceRunner.test.ts
PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_mobile_acceptance_environment.py -q
```

- [x] **Step 4: 实现runner和受控环境，核对测试库head。** 参考 `tests/phase1/payment_browser_api.py` 的本地URL guard，但不引入支付fixture。SQLAlchemy连接只读取当前库名/迁移版本；若落后仅在已确认test库升级，不清库、不碰开发库。创建本run账户与受控状态后以真实API登录；私密原始自动化日志存0700目录，输出前删除/替换私密值，证据只保留非敏感步骤/ID/status。
- [x] **Step 5: 必要时调整SDK兼容包，重建并安装iOS。** 有官方/实际失败依据时仅更新RN/SVG及必需联动。生成前保存当前git status与长期输入hash，使用 Expo CNG，不改node_modules。独立DerivedData：

```bash
npm --workspace frontend exec -- expo prebuild --platform ios --no-install
pod install --project-directory=frontend/ios
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:9202 RCT_METRO_PORT=8087 xcodebuild -workspace frontend/ios/IntelliDeploy.xcworkspace -scheme IntelliDeploy -configuration Debug -sdk iphonesimulator -destination 'id=C472BFF1-AEBB-4463-942C-370C059A046F' -derivedDataPath frontend/.mobile-remaining-derived build
node frontend/scripts/inspect-ios-runtime-linkage.mjs frontend/.mobile-remaining-derived/Build/Products/Debug-iphonesimulator/IntelliDeploy.app
xcrun simctl install C472BFF1-AEBB-4463-942C-370C059A046F frontend/.mobile-remaining-derived/Build/Products/Debug-iphonesimulator/IntelliDeploy.app
```

确认该UDID实际仍是目标，否则显式改为查到的设备ID并记录。不执行 `prebuild --clean` 删除现有输出；若clean验证需要新输出，复制受控源到run root临时构建目录并保留路径映射。
- [x] **Step 6: 创建专用Android AVD并构建。** 从 `sdkmanager --list_installed` 选择已经安装的Google APIs/Play兼容镜像；agent按主机ABI和最高可用API选取，将准确packageID存tools.json及本轮 `MOBILE_ANDROID_IMAGE`。没有已安装镜像时从官方SDK源安装兼容镜像并记录版本，不请求用户人工选择。用以下命令创建，不复用或wipe其他项目的 `twh_play_api36`：

~~~bash
avdmanager create avd --name intellideploy_mobile_remaining --package "$MOBILE_ANDROID_IMAGE"
~~~

创建时由agent子进程向“custom hardware profile?”输入no；本run同名AVD已存在则先核对镜像与归属，不加force覆写。把选定ID存tools.json，启动专用AVD并等待sys.boot_completed。Expo Android prebuild后：

```bash
npm --workspace frontend exec -- expo prebuild --platform android --no-install
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:9202 frontend/android/gradlew -p frontend/android -PreactNativeDevServerPort=8087 assembleDebug
adb -s "$MOBILE_ANDROID_DEVICE" install -r frontend/android/app/build/outputs/apk/debug/app-debug.apk
adb -s "$MOBILE_ANDROID_DEVICE" reverse tcp:9202 tcp:9202
adb -s "$MOBILE_ANDROID_DEVICE" reverse tcp:8087 tcp:8087
```

安装/启动和设备业务交互分别记录，不因Gradle成功把后者勾选。
- [x] **Step 7: 必要回归、提交。**

```bash
npm --workspace frontend test -- tests/iosSceneLifecycle.test.ts tests/iosRuntimeLinkage.test.ts tests/sourceRouteNativeBoundary.test.tsx tests/nativeAcceptanceRunner.test.ts
npm --workspace frontend run typecheck
```

仅提交实际package/config/script/tests输入，信息 `build(mobile): prepare reproducible native acceptance and tooling`，忽略本轮生成输出/私密目录，不改旧输出ignore规则。

### Task 10: 独立原生显示帧和背景捕获测量

**Files:**
- Create: `frontend/scripts/native-performance-metrics.mjs`、`frontend/scripts/report-native-performance.mjs`、`frontend/tests/nativePerformanceMetrics.test.ts`。
- Modify: `frontend/scripts/capture-native-render-baseline.mjs`、`frontend/e2e/component-fixture-app/native-render-baseline.native.tsx`。
- Preserve existing schema1 reader: `frontend/scripts/native-render-baseline-contract.mjs`、`compare-native-render-baselines.mjs`。
- Evidence: performance-before/、trace文件、device-manifest.json。

**Interfaces:**
- `summarizeDisplayedFrames(events:Array<{presentedAtMs:number}>, identity): {status:'PASS'|'FAIL'|'NOT_RUN',fps:number|null,p95IntervalMs:number|null,maxIntervalMs:number|null,samples:number,reason?:string}`，identity含实际device/build/refreshHz/source/tool/traceHash。
- `summarizeCaptureEvents(events:CaptureMetricEvent[])` 输出rafRequested/captures/published/discarded/failed/p50/p95Duration/liveResources；不把captureRevision当RAF。
- CLI `report-native-performance.mjs --frames <normalized.json> --captures <events.json> --output <report.json>`，normalized.json必须带真实平台trace来源与hash，禁止把capture events/RAF喂给displayFrames。
- 旧schema1历史只读保留；新performance报告独立schema1，字段语义不与旧 `activeCadence.fps` 混用。

- [x] **Step 1: 写缺真帧、长卡顿、正常60Hz与无效时间戳测试。**

```ts
test('capture cadence cannot become display FPS', () => {
  expect(summarizeDisplayedFrames([],{source:'capture-callback'}).status).toBe('NOT_RUN');
});
test('flags a displayed-frame hitch without relaxing limits', () => {
  const times=Array.from({length:721},(_,i)=>({presentedAtMs:i*1000/60+(i>=360?120:0)}));
  const r=summarizeDisplayedFrames(times,validFrameIdentity());
  expect(r.status).toBe('FAIL');expect(r.maxIntervalMs).toBeGreaterThanOrEqual(100);
});
```

`validFrameIdentity()` 是测试内合法设备/源/traceHash helper；测试数据标synthetic，仅测试计算不用于验收。补少于10秒、乱序/重复时间、工具无法提供真实事件、captures有0但RAF有1等分支。
- [x] **Step 2: fail-first并实现指标。**

```bash
npm --workspace frontend test -- tests/nativePerformanceMetrics.test.ts
```

显示帧按真实presentedAt差值计算，按nearest-rank p95，时长≥10秒、样本≥2、source在平台真实事件允许列表。无事件NOT_RUN；有效数据fps<55或p95>33.4或max≥100为FAIL。捕获统计独立从coordinator事件读取；组合计数标生产/诊断归属。fps公式 `(events.length-1)*1000/(lastTime-firstTime)`，p95取排序后的第ceil(0.95*n)项；输入无效或trace hash不匹配拒绝计算。
- [x] **Step 3: 改设备/输出显式参数与真实RAF reporter。** `capture-native-render-baseline.mjs --udid <id> --derived-data <dir> --phase before|after --output <dir>` 从simctl JSON读真实型号/OS，帧viewport/DPR从app reporter获得。旧硬编码设备、目录、型号不再用。Reporter订阅 `raf-requested` 独立计数；背景吞吐用 `capturesPerSecond` 新字段，不改旧历史文件。
生产页面显示帧用Task9普通app root构建采集。原生scene fixture仅测光学像素/捕获成本，使用 `INTELLIDEPLOY_COMPONENT_FIXTURE=1`、`INTELLIDEPLOY_BUILD_PROFILE=internal` 的独立构建目录并记录fixture身份；不拿其FPS替代生产页。fixture完成后恢复普通root/prebuild并安装普通包再跑Task12/13，保证内部route不泄入产品构建。
- [ ] **Step 4: 核实官方frame工具与trace schema，再采before。**

```bash
xcrun xctrace list templates
xcrun xctrace help record
adb -s "$MOBILE_ANDROID_DEVICE" shell perfetto --help
```

iOS使用实际支持的 Animation Hitches/Core Animation输出，先导出toc核对帧事件字段，再写最小normalize步骤；Android用FrameTimeline/Perfetto实际display/surface事件。表含tool版本、event来源、设备刷新率、trace hash。工具不提供显示帧时更换可用官方采集方式，不能用采集回调替代或捏造FPS。只有hitch事件时仅报告hitch，缺完整presented事件不计算平均FPS。
- [ ] **Step 5: 自动执行每个交互场景三轮10秒before与关键帧采图。** 使用Task9 runner驱动首页、路由、产品、商店、广场、Chatbot动作，固定正常字号/动效及已记录数据。保存0/25/50/75/100%原动画样本和反向/取消轨迹；采集仪器自身开销注明。后台/静态10秒另测，不与动态混算。before先完成，不能先优化再补称before。
- [x] **Step 6: 提交测量源码。**

```bash
git add frontend/scripts/native-performance-metrics.mjs frontend/scripts/report-native-performance.mjs frontend/scripts/capture-native-render-baseline.mjs frontend/e2e/component-fixture-app/native-render-baseline.native.tsx frontend/tests/nativePerformanceMetrics.test.ts
git commit -m "test(mobile): separate displayed frames from backdrop capture metrics"
```

### Task 11: 根据原生测量修复性能与资源根因

**Files:**
- Modify only when implicated: `frontend/components/mobile/glass/backdropCaptureCoordinator.ts`、`LiveGlassBackdrop.native.tsx`、`compiledNativeScene.native.ts`、`nativeSceneController.native.ts`、`nativeFrameResources.ts`、`frontend/components/mobile/SourceRouteTransition.tsx`、`sourceRouteSnapshot.native.tsx`。
- Test: `frontend/tests/backdropCaptureCoordinator.test.ts`、`backdropCaptureIntegration.test.tsx`、`compiledNativeScene.test.ts`、`nativeSceneController.test.ts`、`nativeFrameResources.test.ts`、`presentationCache.test.ts`、`sourceRouteTransition.test.tsx`。
- Evidence: performance-defects.md、performance-after/、comparison.json。

**Interfaces:**
- 保持 `register/invalidate/acquireContinuous/updateGeneration/whenIdle/dispose`、generation/revision、图像dispose所有权；新metric不得改变动画时序。
- 消费Task10同设备before；输出同输入after及每个瓶颈对应修复、回归和测量结果。

- [x] **Step 1: 在before报告中定位实际瓶颈。** 看display hitch对应capture duration、重复composition、image存活、navigation/presentation cache，区分JS、主线程和GPU；不按旧3.86捕获频率推断整页FPS。确定文件/函数、触发条件和源渲染不变量。
- [x] **Step 2: 在现有生命周期测试加最小失败场景。** 连续lease释放并进入后台后运行10秒，断言无新增RAF/capture；延迟capture在generation变化后dispose一次且不publish旧图；依赖先后和前序图像保持。复用现有createBackdropCaptureCoordinator测试调度器，不新增生产定时器。

```ts
vi.useFakeTimers();
const events=[];
const coordinator=createBackdropCaptureCoordinator({
  requestFrame:cb=>setTimeout(()=>cb(performance.now()),16) as unknown as number,
  cancelFrame:id=>clearTimeout(id),now:()=>performance.now(),
});
coordinator.subscribe(event=>events.push(event));
coordinator.register({id:'root',dependencies:[],capture:async()=>({dispose:vi.fn()}),publish:vi.fn()});
const release=coordinator.acquireContinuous('root','motion');
await vi.advanceTimersByTimeAsync(64);release();
await vi.advanceTimersByTimeAsync(64);await coordinator.whenIdle();
const before=events.filter(e=>e.type==='raf-requested').length;
await vi.advanceTimersByTimeAsync(10000);
expect(events.filter(e=>e.type==='raf-requested').length).toBe(before);
coordinator.dispose();vi.useRealTimers();
```

若瓶颈是编译重复，把同源图调用两次的compile计数写进现有scene tests，并验证内容变化仍触发一次必要重编。已通过的不变条件不为凑测试重复添加。
- [x] **Step 3: fail-first后修共享根因。**

```bash
npm --workspace frontend test -- tests/backdropCaptureCoordinator.test.ts tests/backdropCaptureIntegration.test.tsx tests/compiledNativeScene.test.ts tests/nativeSceneController.test.ts tests/nativeFrameResources.test.ts tests/presentationCache.test.ts tests/sourceRouteTransition.test.tsx
```

只改变被测量/失败复现证明的问题：稳定source缓存重复compile、合并同revision invalidation、正确释放lease/image、拒绝卸载/旧generation发布。保留content/layout/scroll/gesture变化及时更新、源前序顺序和UI线程动画，不扩大缓存有效期造成旧背景。
- [ ] **Step 4: 同设备同构建类型重建after，复跑Task10三轮全部场景。** 输出严格device/source/input一致性检查、显示性能、捕获/idle、源关键帧比较。像素/源动效回归失败先修；不能缩减动画、隐藏光学或换reduced motion达到门槛。若无瓶颈和所有目标已过，只提交测量/测试结论，不做无意义优化。
- [x] **Step 5: 运行源动效、效果与CPU资源回归。**

```bash
npm --workspace frontend test -- tests/nativeGroupScene.test.ts tests/nativeFrameResources.test.ts tests/sourceMotionCurve.test.ts tests/sourceMotionRendered.test.tsx tests/useSourceMotion.test.tsx
npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-motion-integration.spec.ts
```

完整源动效独立配置使用 `frontend/playwright.motion.config.ts`，当前testMatch为 `mobile-complete-motion.spec.ts`；运行：

~~~bash
npm --workspace frontend exec -- playwright test --config playwright.motion.config.ts
~~~

保持INTELLIDEPLOY_FIGMA_SOURCE和原曲线/阈值，普通业务配置不混入fixture-only routes。
- [x] **Step 6: 提交实际性能修复文件。** 信息 `perf(mobile): fix measured native render and resource bottlenecks`；报告同时保留before失败和after结果，不只给总体数字。

### Task 12: iOS 全自动使用、会话和深链验收

**Files:**
- Create: `frontend/.maestro/mobile-remaining-ios.yaml`、`frontend/.maestro/mobile-remaining-auth.yaml`、`frontend/.maestro/mobile-remaining-navigation.yaml`、`frontend/.maestro/mobile-remaining-session.yaml`。
- Create only for legacy migration: `frontend/e2e/component-fixture-app/storage-migration.native.tsx`；仅internal fixture入口，不进入普通app root。
- Test: `tests/phase1/test_mobile_acceptance_workflows.py`、`frontend/tests/authStorage.test.ts`、`authTransport.test.ts`、`jobPolling.test.ts`。
- Fix only observed faults: `frontend/services/authStorage.ts`、`workspaceStorage.ts`、`jobPolling.ts`、`screens/chatbot/ChatbotScreen.tsx`、`screens/app-detail/AppDetailScreen.tsx`、`features/navigation/routePolicy.ts`。
- Evidence: `$MOBILE_RUN_ROOT/acceptance-ios.md`、ios-steps.json、screens/logs/trace。

**Interfaces:**
- 使用Task9真实本地API、专用账号、受控Job fixture和runner；流程env使用 MAESTRO_ 前缀，appId固定 `cn.elliotttzhang.intellideploy`。
- ios-steps.json每行 `{flow,step,deviceId,buildCommit,startedAt,result:'PASS'|'FAIL'|'NOT_RUN',evidence:[],dataMode}`。失败时不得继续填下游PASS。

- [x] **Step 1: 写流程YAML及静态解析测试。** 复用已有native YAML并保留真实等待条件，不固定任务成功等待时间。登录核心：

~~~yaml
appId: cn.elliotttzhang.intellideploy
name: Mobile remaining auth
---
- launchApp:
    clearState: false
- tapOn:
    id: login-account
- inputText: ${MAESTRO_USERNAME}
- tapOn:
    id: login-password
- inputText: ${MAESTRO_PASSWORD}
- hideKeyboard
- tapOn:
    id: login-privacy
- tapOn:
    id: login-remember
- tapOn:
    id: login-submit
- assertVisible:
    id: home-bottom-nav
~~~

流程依次检查协议链接不勾选、空字段提示、记住我、导航、筛选/清空、搜索/最新十条、通知查看/已读、产品/收藏/最近使用、隐私/恢复/额度和公开详情。用testID/AX语义目标，不用猜坐标。所有测试账号通过真实exchange建立，操作只落本run资源。
- [x] **Step 2: 静态fail-first后运行真实原生流程。**

~~~bash
PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_mobile_acceptance_workflows.py -q
PYTHONPATH=backend .venv/bin/python tests/phase1/mobile_acceptance_api.py 9202
~~~

API长期进程在独立工具session运行；另开工具session启动 Metro：

~~~bash
EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:9202 npm --workspace frontend start -- --port 8087
node frontend/scripts/run-native-acceptance.mjs --device "$MOBILE_IOS_DEVICE" --flow frontend/.maestro/mobile-remaining-ios.yaml --output "$MOBILE_RUN_ROOT/ios"
~~~

`MOBILE_IOS_DEVICE` 从Task9实际设备记录设置；全部点击、输入、返回由runner执行，失败截图和AX树自动保存。
- [x] **Step 3: 自动测试持久/内存会话、401、账号B和legacy迁移。** 记住我登录→terminate→launch验证恢复；退出→不勾选登录→terminate→launch验证回登录。切B后延迟A响应不能清B或泄漏A草稿/通知。401用本run token版本变更在受控API中产生，保留safe next与草稿。Legacy迁移用独立internal fixture屏幕通过真实exchange获取token、只写其旧AsyncStorage并清本测试SecureStore；再安装普通构建保留sandbox，验证迁移与后续退出。fixture凭证通过原生输入/env交给runner，不编进EXPO_PUBLIC bundle。
- [x] **Step 4: 自动验证冷/温深链与真实系统确认。** Maestro openLink 到settings/公开post/受保护app-detail；系统确认出现时依据AX树定位“打开/Open”并点击，然后断言最终route内容。匿名详情登录后回原app，不允许外部next。浏览器打开受控delivery回到app后是同一job；分享取消无成功提示，不能发布私有内容。
- [x] **Step 5: 自动执行系统字号、键盘、安全区和无障碍树验证。** 在专用模拟器通过系统设置的AX元素把字号调到1.3/1.6对应档，记录app实际fontScale；跑短屏/多行输入、privacy底部、长通知和列表。逐控件检查label/state/点击区与focus顺序，装饰不进入交互树；没有真实读屏音频证据时不称“已听取VoiceOver”，只记录自动AX验证。完成后恢复本轮修改的系统字号。
- [x] **Step 6: 20分钟稳定性自动循环与实测修复。** 正常动效循环导航/展开/滚动/输入，每轮记录；五轮后台/前台和一次进程重启，监测Metal/Hermes/OOM、crash和资源趋势。发现问题先保存重现步骤、补对应失败测试、修真实根因，再仅复跑受影响流程及其稳定性检查。
- [x] **Step 7: 提交流程及实际修复。** 提交信息 `test(mobile): verify native iOS interaction session and deep links`；acceptance-ios保留每一步实际结果，build PASS不可代替touch PASS。

### Task 13: Android 全自动使用和长期稳定性

**Files:**
- Create: `frontend/.maestro/mobile-remaining-android.yaml`；复用Task12 common flows。
- Test: `tests/phase1/test_mobile_acceptance_workflows.py`。
- Modify only observed platform faults: `frontend/features/auth/AuthSupportPage.tsx`、`frontend/app/_layout.tsx`、受影响screen或Expo配置。
- Evidence: acceptance-android.md、android-steps.json、FrameTimeline/logcat/screens。

**Interfaces:**
- 使用Task9专用AVD和反向端口，Task12同一测试账号/非敏感数据模式；独立保存Android device/build/OS/fontScale，不复用iOS PASS。

- [x] **Step 1: 写平台专属流程并进行静态fail-first。** 复用登录/导航/会话，增加系统back、键盘resize、边到边safe-area和系统share sheet取消；对受保护详情深链登录后的回页有最终内容断言。

~~~yaml
appId: cn.elliotttzhang.intellideploy
name: Android keyboard and navigation
---
- runFlow: mobile-remaining-auth.yaml
- tapOn: 应用
- assertVisible:
    id: mobile-store
- back
- assertVisible:
    id: home-bottom-nav
~~~

- [x] **Step 2: 确认连接、本轮APK和真实API后自动执行。**

~~~bash
adb -s "$MOBILE_ANDROID_DEVICE" shell getprop sys.boot_completed
adb -s "$MOBILE_ANDROID_DEVICE" reverse tcp:9202 tcp:9202
adb -s "$MOBILE_ANDROID_DEVICE" reverse tcp:8087 tcp:8087
node frontend/scripts/run-native-acceptance.mjs --device "$MOBILE_ANDROID_DEVICE" --flow frontend/.maestro/mobile-remaining-android.yaml --output "$MOBILE_RUN_ROOT/android"
~~~

runner用Task9记录的准确serial，只操作专用AVD。Maestro若该平台不兼容，使用Task9官方UIAutomator target同样语义断言，不调用用户人工动作。
- [x] **Step 3: 真正字体档、内存/持久存储、前后台和深链。** 调系统font_scale至1/1.3/1.6并检查app实值；实际输入/多行/隐藏键盘后resize无遮挡；退出/重启不遗留token，旧AsyncStorage迁移由internal fixture执行。记录系统返回路径、share取消、链接返回原task以及新账号隔离。
- [ ] **Step 4: 运行Task10同条件三轮FrameTimeline采样与20分钟稳定性。** normal motion，五轮后台和一次force-stop/launch；记录真实显示帧、GC/内存与crash/OOM。设备限制造成的不支持指标如实记录并由agent寻找有效官方采集方法，不转为fixture FPS。
- [x] **Step 5: 修复确认的Android差异并回归。** 若键盘或边到边失效，先写对应共享layout/platform配置的失败测试，再修真正输入/窗口配置；不全局禁用safe-area/字体缩放。复跑Android相关流程与共享browser tests，提交实际flow/源码，信息 `fix(mobile): complete Android device interaction acceptance`。

### Task 14: 受控 SMTP/TLS 收发与自动邮箱恢复

**Files:**
- Create: `infra/compose.mobile-mail.yml`、`scripts/verify_mobile_email_recovery.py`、`tests/phase1/test_mobile_email_delivery.py`。
- Modify only if actual delivery faults: `backend/app/auth/delivery.py`、`recovery.py`、`backend/.env.example`。
- Test: `tests/phase1/test_password_recovery.py`。
- Evidence: email-recovery.json（结果/时间/通道，无密码、地址、验证码）。

**Interfaces:**
- 专用 Mailpit Compose project `intellideploy-mobile-mail`；API端口127.0.0.1:18025，SMTP端口127.0.0.1:19125。禁止relay/forward，收件仅本run测试地址。
- `verify_mobile_email_recovery.py --run-root <dir>` 读取Task9 private credentials，真实POST恢复→轮询Mailpit `/api/v1/messages`及消息详情获取本run验证码→confirm→验证旧密码/token拒绝、新密码登录成功；最终只输出脱敏布尔结果。
- `RECOVERY_SMTP_HOST=localhost`、`RECOVERY_SMTP_PORT=19125`、`RECOVERY_SMTP_TLS=starttls`，sender为专用 `recovery@intellideploy.test`；`SSL_CERT_FILE` 仅本API子进程信任本run CA，不改系统证书、不关闭TLS验证。

- [x] **Step 1: 配置本地 Mailpit/TLS 与 pin 实际镜像。** 官方SMTP文档 `https://mailpit.axllent.org/docs/configuration/smtp/` 和runtime options；执行时核实实际镜像版本/help中的TLS参数，将版本/digest写入compose，不使用浮动latest。镜像拉取失败时由agent排查下载，不把本轮改成假投递。

~~~yaml
services:
  mailpit:
    image: axllent/mailpit:${MOBILE_MAILPIT_VERSION:?set the recorded stable version}
    ports:
      - "127.0.0.1:18025:8025"
      - "127.0.0.1:19125:1025"
    environment:
      MP_SMTP_TLS_CERT: /certs/server.crt
      MP_SMTP_TLS_KEY: /certs/server.key
      MP_SMTP_REQUIRE_STARTTLS: "true"
    volumes:
      - ${MOBILE_MAIL_CERT_DIR:?set the run certificate directory}:/certs:ro
~~~

`MOBILE_MAILPIT_VERSION` 为实际查到的稳定版本且必须非空，记录digest；`MOBILE_MAIL_CERT_DIR` 为run root私密证书目录。生成仅localhost/127.0.0.1 SAN的本地CA/服务器证书，私钥0600；默认系统根证书另保留，以追加CA bundle供API子进程使用。
- [x] **Step 2: 写真实TLS收发测试与拒绝条件。** 测试未配SMTP真实503、TLS不信任失败、不支持sms、收件器拒绝时challenge回滚且不消耗成功发送、重发旧code无效。

~~~python
def test_failed_delivery_rolls_back_challenge(api_client, owner_headers, session_factory):
    from sqlalchemy import func, select
    from app.main import app
    from app.auth.delivery import get_recovery_delivery
    from app.auth.models import PasswordRecoveryChallenge as Challenge
    class FailingDelivery:
        def available_for(self, channel): return channel == "email"
        def send(self, **kwargs): raise RuntimeError("test delivery refused")
    with session_factory() as session:
        before = session.scalar(select(func.count()).select_from(Challenge))
    app.dependency_overrides[get_recovery_delivery] = lambda: FailingDelivery()
    try:
        response = api_client.post("/auth/password-recovery/request", json={"account":"owner@test"})
        assert response.status_code == 503
        with session_factory() as session:
            assert session.scalar(select(func.count()).select_from(Challenge)) == before
    finally:
        app.dependency_overrides.pop(get_recovery_delivery, None)
~~~

该测试复用现有隔离schema fixture，不清test库。TLS集成先验证 `SMTPDelivery.send` 能真实进入Mailpit，再测HTTP完整流程；mock tests只测错误分支。
- [x] **Step 3: 启动专用服务和配置真实恢复API。**

~~~bash
docker compose -p intellideploy-mobile-mail -f infra/compose.mobile-mail.yml up -d --wait
PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_mobile_email_delivery.py tests/phase1/test_password_recovery.py -q
~~~

Mailpit API readiness和TLS握手各有结果；修改本轮API子进程环境后重启它，不改用户现有API/生产配置。使用本地valid email域如 `mobile-acceptance.example.com` 生成测试邮箱，避免EmailStr拒绝special-use域；邮件永远只进本地Mailpit，不向该域互联网发送。
- [x] **Step 4: 自动收码、重置与原生回登录。**

~~~bash
PYTHONPATH=backend .venv/bin/python scripts/verify_mobile_email_recovery.py --run-root "$MOBILE_RUN_ROOT"
~~~

脚本通过真实recover request和收件API定位本run唯一message；验证码仅进内存。超时/多条歧义/非本run收件/非八位code失败；confirm204后旧JWT401、旧密码401、新密码成功且不创建新用户、不新增注册额度。成功后仅在本run 0600 credentials.json 原子更新测试密码，供最终回归读取；runner将新密码通过env自动输入iOS/Android登录，页面回设置或原safe next；不要求用户读邮件。
- [x] **Step 5: 记录边界并清理本轮邮件。** 结果写“受控本地SMTP/TLS真实收发”，不称互联网/生产邮箱送达。只删除本run测试邮件/无必要私密日志，不删其他项目或用户邮件；专用Compose与TLS证书保留到Task16最终回归后再停/清理。手机号恢复保持unavailable，短信明确排除、不列未完成。
- [x] **Step 6: 提交服务配置、脚本及实际修复。** 信息 `test(auth): verify controlled SMTP recovery end to end`；不提交邮箱内容/证书私钥/密码/验证码。

### Task 15: 最终视觉差异包与经批准的产品基线

**Files:**
- Create: `frontend/artifacts/mobile-remaining-review/index.html`（本地审核包，通常不入git）、review.json、每状态actual/reference/overlay。
- Create after concrete approval: `frontend/artifacts/figma/mobile/product-approval.json`。
- Create after concrete approval: `frontend/e2e/mobile-visual.spec.ts-snapshots/product-*.png` 与辅助页具名snapshots。
- Test: `frontend/tests/mobileProductVisualApproval.test.ts`、`mobileVisualGate.test.ts`。

**Interfaces:**
- Task4 candidate/approval schema不变；review.json关联26状态audit、严格Figma指标、实际产品差异、用户批准事实与所有hash。
- 产品回归snapshot路径与browser/platform/version固定；辅助rows独立批准，不被计入26原稿PASS。

- [x] **Step 1: 重新采集最终26状态与辅助页，不复制历史图冒充新版本。**

~~~bash
MOBILE_VISUAL_MODE=collect npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-visual.spec.ts
npm --workspace frontend run visual:compare:mobile
~~~

最终主程含Task11修复。确认每图fonts/assets ready、无错误浮层、正确status/frame；检查Task5/6 audit中的每个defect有after证据。严格比较FAIL照实保留并归因。
- [x] **Step 2: 生成无需人工设备操作的可审核HTML。** Python/Node标准库生成静态index，每行展示actual/reference/overlay、源node、差异和指标；页面仅本地读取，不publish。记录登录排队语义、API内容和未开放说明的批准差异。检查所有26行和辅助截图hash一致。
- [x] **Step 3: 请求用户批准具体截图/hash，再写approval.json。** 用户已批准spec/plan不等于已批准未来图。先交付审核包，保留此步骤未勾选，继续其他独立任务；不安排用户操作设备。不允许agent自填 `approvedBy:user` 或把未答复当批准。
- [x] **Step 4: 批准后生成并验证产品baseline。**

~~~bash
MOBILE_VISUAL_MODE=approve npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-visual.spec.ts --update-snapshots
MOBILE_VISUAL_MODE=regression npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts mobile-visual.spec.ts
npm --workspace frontend test -- tests/mobileProductVisualApproval.test.ts tests/mobileVisualGate.test.ts
~~~

approve校验candidate/approval/输入全部hash；再次渲染与批准candidate不一致拒绝更新。regression检查批准baseline hash与元数据，但不要求新actual每次hash逐位相同；用已批准的固定像素比较容差验证新的actual。原稿assertVisualApproval门禁保留，产品baseline用独立分支/名称；不把原稿FAIL强行作为产品baseline生成条件，也不改原门禁以放宽原稿通过。
- [x] **Step 5: 提交明确批准的baseline和非敏感记录。** 先核对git ignore和图大小，仅 `git add -f` 明确snapshot/approval文件；原源和临时review包不加入。信息 `test(mobile): add user-approved product visual regression baselines`。

### Task 16: 最终针对性回归与状态交接

**Files:**
- Create: `docs/superpowers/handoffs/2026-11-18-mobile-remaining-issues-acceptance.md`。
- Modify: `docs/移动端与后端完整排查报告-2026-11-18.md`、`docs/原生客户端验收记录.md`、本plan执行checkbox/记录。
- Evidence: `$MOBILE_RUN_ROOT/final-manifest.json`、verification logs、A1–A11 matrix。

**Interfaces:**
- final matrix每个A编号有implementation/device/visual/delivery分项status和证据hash；整体只有所有必需项通过或用户明确排除时完成。SMS排除写范围决定，不写NOT_RUN。
- 任何尚缺截图批准、设备/显示帧或SMTP证据都不能被本地代码测试覆盖。

- [x] **Step 1: 冻结当前commit与本轮涉及文件hash，运行一次完整的移动端必要回归。**

~~~bash
npm --workspace frontend run typecheck
npm --workspace frontend test -- tests/jobVisualState.test.ts tests/mobileVisualFixtures.test.ts tests/mobileVisualGate.test.ts tests/mobileProductVisualApproval.test.ts tests/capabilityEvidence.test.ts tests/recoveryState.test.ts tests/authSupportLayout.test.tsx tests/authStorage.test.ts tests/authTransport.test.ts tests/jobPolling.test.ts tests/nativeAcceptanceRunner.test.ts tests/nativePerformanceMetrics.test.ts tests/backdropCaptureCoordinator.test.ts tests/nativeFrameResources.test.ts tests/sourceMotionRendered.test.tsx
npm --workspace frontend run test:e2e:mobile
PYTHONPATH=backend .venv/bin/python -m pytest tests/phase1/test_unified_auth.py tests/phase1/test_password_recovery.py tests/phase1/test_community_posts.py tests/phase1/test_mobile_acceptance_environment.py tests/phase1/test_mobile_email_delivery.py -q
npm --workspace @intellideploy/api-client test
~~~

移动专项覆盖现有真实交互、全26状态/辅助适配；截图批准缺失仍正式失败并记录，不去skip。源收集严格INCOMPLETE与业务测试失败分别报告；不启动完整Web或后台算法套件。
- [x] **Step 2: 三平台导出与原生最终构建/设备检查。**

~~~bash
npm --workspace frontend exec -- expo export --platform all --output-dir dist-mobile-remaining
git diff --check
~~~

Task9最终生成输入重建iOS/Android，Task12/13相关流程在最终build各执行一次，不拿旧build证据替代新HEAD。若最终源码未改变，不重复20分钟稳定性；改变渲染/会话/平台配置则复跑受影响平台稳定性。导出不作为原生安装/操作PASS。
- [x] **Step 3: 对照A1–A11和spec每节填写最终记录。** 包含26状态与辅助页、真实状态和差异批准、完整源检查结果、device型号/OS/build、原生点击/键盘/存储/深链、真正frame和capture指标、稳定性、SMTP收到/重置。任何缺证据保存原状态及原因，不写“全部解决”。
- [x] **Step 4: 更新原报告的修复后入口，保留历史原文。** 在报告顶部新增2026-11-18更新链接和移动端当前状态；旧“打不开/根因未知/按钮disabled”明确为修复前事实，不改后台结论。原生验收记录新增本轮build和真实操作矩阵，保持旧未测设备记录历史属性。
- [x] **Step 5: 停止本轮进程与资源，检查保留。** 清理本轮API/Metro/trace/Maestro进程及专用SMTP服务；关闭本轮创建的Android AVD；恢复本轮改变的font_scale和status-bar设置。保留用户服务、旧未跟踪制品、设计包与工作树改动，不删除其他worktree。对私密原日志只保留必要安全审计摘要，final-manifest不含秘密。
- [x] **Step 6: 提交最终文档，报告实际结果。**

~~~bash
git add -f docs/superpowers/handoffs/2026-11-18-mobile-remaining-issues-acceptance.md docs/移动端与后端完整排查报告-2026-11-18.md docs/原生客户端验收记录.md docs/superpowers/plans/2026-11-18-mobile-remaining-issues.md
git commit -m "docs: record remaining mobile issue acceptance"
git status --short
~~~

最终答复包含实现/验证结果、具体未验收项（如有）、截图批准状态和运行入口。不宣称生产发布，不push；平台release_ready维持false。

## Plan 自审与执行确认

- 覆盖：A1→1/5/6/15，A2→5/6/7/12/13，A3→3，A4→1/4/15，A5→2，A6→12，A7→13，A8→10/11/12/13，A9→9，A10→8/14，A11→16。
- 三个用户已批准的设计决定均有独立任务；用户追加“删除短信、agent全操作”已同步spec和Task9/12/13/14，不留下短信供应商或人工操作前置条件。
- 前八项 checkbox 记录代码/本地步骤完成；真实设备/系统字号、SMTP及具体截图批准仍按后续任务执行。
- 默认执行方式为已选择的Inline Execution，使用superpowers:executing-plans，不再次询问是否改用subagents。
- **用户已授权 Task 9–16；采用当前单 agent Inline Execution。26 状态与 45 辅助图的具体审核包已获批准，4 张辅助加载状态修正保留单独的 hash 审核记录。**

## Task 1–8 Inline Execution 记录 — 2026-11-18

本轮交付：docs/superpowers/handoffs/2026-11-18-mobile-remaining-issues-tasks-1-8-acceptance.md。单 agent 串行，工作区 main，无 worktree/依赖升级/远端操作。

执行调整：

- Task 2 未选择 capability 快照，保留 NOT_RUN；完成缺失诊断与 26 状态收集，不假装 GET 过真实账号接口。
- Task 5/6 原稿严格比较仍有差异；局部源属性核对不等于整页严格通过，逐页 JSON/MD 保留未知属性。未创建批准基线。
- Task 7 采用真实浏览器滚动/触达及 native bootstrap 行为测试，替代只检查 style 对象的浅层 authSupportLayout 单测；系统字号 1.3/1.6 的设备验证留在 Task 12/13。
- 发现上一轮 P0/P1 后残留的注册、设置、分享禁用断言；更新为实际统一登录和可操作入口，保留数据/权限/点击区验证。
- Task 8 补充原账号识别、原子条件清除凭证及大小写兼容，避免恢复账号 A 清掉当前 B 或新会话。服务端标准 Retry-After 与 CORS 暴露同步客户端/OpenAPI。
- Reviewer 自审为本 agent Inline 复核，未称为独立审查，未启动 subagent。

2026-11-19 续验：Task 12 的剩余凭证撤销、迟到旧账号 401 和受控浏览器交付返回已有原生证据；Step 4 已闭环。Step 3 的底层原生故障补验通过，完整普通 UI 变体及旧草稿/通知断言不凭内部页结果代签，仍保持未勾选。迟到 401 使用内部原生测试页、真实 transport/SecureStore；普通 UI 尝试的失败保留。显示帧和完整源属性门槛仍未勾选，详细结果见 [2026-11-19 续验交接](../handoffs/2026-11-19-mobile-closure-acceptance.md)。

2026-11-19 补验：普通iOS页面的A/B迟到401、草稿与通知隔离/恢复经过官方XCTest完整602秒验证，Task12 Step3已闭环。按用户要求接入Device Hub的iPhone18Pro（5B9D3B60-8D3A-4A29-810A-445B00CBF19F），普通导航308秒通过。发现流健康动态窗口三轮before/after已通过；其余场景、完整源属性及iOS呈现帧工具不以此代签，继续未勾选。详细证据见[本次继续闭环记录](../handoffs/2026-11-19-mobile-completion-progress.md)。

2026-11-19 Device Hub 与源审计最终更新：完整移动回归255 PASS，前端408 PASS/3 SKIP，26状态重采并修正字符级填色及父级绑定分类。完整源属性仍INCOMPLETE，当前构建全部场景显示帧仍NOT_RUN；此前发现流三轮为已记录源码版本的历史PASS，当前根布局哈希已变化。指定Device Hub普通迟到401复验初次登录FAIL，真实auth exchange与测试库均超时，未代签后续账号切换步骤。后端边界13 PASS/1 ERROR（数据库连接）。原稿严格比较仍2 PASS/24 FAIL，原阈值保留。详见[最新继续闭环记录](../handoffs/2026-11-19-mobile-completion-progress.md)。

2026-11-20 续验：原节点 paint 尺寸和渐变矩阵精度已修复，实测渐变139 PASS/0 FAIL；完整源属性仍有缺观测。产品同 APK、同设备、同输入/预热三轮版本对照通过，after为58.04/58.24/58.87FPS，原门槛和所有失败保留。审查发现 XCTest app.open(URL) 使用启动语义，旧同进程迟到401和连续稳定性证据不据此签字；已用系统open替换并通过临时字段/返回栈RED/GREEN，新同进程复验进行中。详见[本次复验进度](../handoffs/2026-11-20-mobile-final-closure-progress.md)。
