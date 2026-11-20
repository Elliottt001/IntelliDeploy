# Home Card Identity and Smooth Rendering Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task with Inline Execution. 单 agent 串行，不使用 subagents。Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 修复首页卡片重建导致的状态丢失和动画中断，并以原生视觉对照及真实呈现帧证明卡顿修复，保持前端呈现效果。

**Architecture:** 固定四张卡片的 React/原生宿主位置，把布局顺序与绘制/捕获顺序分离。复用现 RN View、Skia 和 capture coordinator，原位批量更新依赖，以首页局部结果表提供有序前序输入；用提交栅栏和受控图像借用防止迟到结果、空窗及释放竞争。

**Tech Stack:** Expo SDK 55、React 19.2.0、React Native 0.83.6（以执行时 lockfile 为准）、Skia 2.4.18、Reanimated 4.2.1、Worklets 0.7.4、TypeScript、Vitest、Playwright、XCTest、Maestro、Android Perfetto/FrameTimeline。

**Spec:** `docs/superpowers/specs/2026-11-20-home-card-identity-design.md`，用户已明确确认，spec commit `40d2f90`。本 plan 待用户确认，当前不授权开始产品代码实施。

## Global Constraints

- 工作区 `/Users/bytedance/Projects/my/byte-intelli`，`main`、单 agent、Inline Execution；不切换 worktree，不启 subagent，不推送/发布。
- 保留当前 dirty tree 中所有此前工作与未跟踪产物；不得用 HEAD 替代当前修复前源码，不广泛 reset、清缓存或提交其他改动。
- 范围只含首页身份、直接相关捕获/提交/资源链；不扩展迟到 401、设置返回、全源补齐、后端/API、其他页面优化或生产操作。
- 原槽位间距 70pt、原宽度缩放/左右位置、展开高度/translateY、容器高度/overflow；收起原顺序，展开卡片最后绘制，原 z10/z1 语义。
- 保留源 duration/easing、普通动效/reduced motion 策略、从当前进度反向、真实内容和动态背景。
- 保留 GLASS、折射、色散、噪声、paint、透明度、组效果、采样范围；禁止隐藏效果、静态替换、降 DPR/清晰度、改源曲线或扩大比较阈值。
- 前序依赖与光学输入分别建模；不采样自身/后序，不重复叠加完整卡片和同卡片 artwork/control。
- PNG 原指标 MAE ≤0.08、changedPixelRatio ≤0.03、channelDelta 32；既有精确 RGBA 要求不变。不能新增几何、层序、文字或光学参数差异。
- 已批准 26 正式+45 辅助图 hash `09f331072020472cbdbf4a444478b347e6ffc487a0789335196ee2699a04e462`；四张 ready-state 修订 hash `69169bf2050f9643d14972150b96a310fa505c6617ddb0b24389d78dd5027b6d`。不改批准记录、截图、mask 或 updateSnapshots。
- 原稿严格比较历史 `2 PASS / 24 FAIL` 和阈值保留；本修复不认证原稿全面通过。
- Android `emulator-5580 / intellideploy_mobile_remaining`；Device Hub iPhone `5B9D3B60-8D3A-4A29-810A-445B00CBF19F`。全自动操作，不擦除/更换设备，不要求人工参与。
- 同设备同构建类型/输入/预热三轮 before、三轮 after；每轮实际活动呈现覆盖 ≥10秒，60Hz FPS ≥55、p95 ≤33.4ms、max <100ms，无 data loss。不能平均掉失败轮。
- 无效 before 记录 `NOT_RUN` 并保留三轮尝试；after 必须三轮有效且通过。缺 before 数值时不声称完整定量对照；iOS 无实际 app 帧事件则 iOS FPS 保留 `NOT_RUN`。
- 静态稳定后连续 10秒 capture/composition/RAF 无多余工作；iOS/Android 各至少20分钟稳定性、五轮前后台和一次明确进程重启。
- 只使用确认的测试 DB/账号/App/Job，不执行真实生成、配额写入或部署；凭证从受保护 `credentials.json` 读取，不打印。
- 不安装新依赖，不编辑 `node_modules` 或生成构建缓存作为修复。遇到提交/像素/所有权验证失败先定位，不静默扩大 renderer 改造。

## 执行准备与文件职责

所有命令默认从仓库根运行。先读 spec、`CLAUDE.md`、当前源码和本 plan。变量只用于本次进程：

```bash
export HOME_CARD_REPO="$PWD"
export HOME_CARD_RUN_ROOT="$PWD/.superpowers/sdd/2026-11-20-home-card-identity"
export HOME_CARD_CREDENTIAL_ROOT="$PWD/.superpowers/sdd/2026-11-20-mobile-final"
export MOBILE_ADB="$HOME_CARD_CREDENTIAL_ROOT/tools/platform-tools/adb"
export MOBILE_MAESTRO="$PWD/.superpowers/sdd/2026-11-18-mobile-remaining-issues/tasks-9-16/tools/maestro/bin/maestro"
export INTELLIDEPLOY_FIGMA_SOURCE=/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221
export HERMES_ENGINE_TARBALL_PATH="$PWD/.superpowers/sdd/2026-11-18-mobile-remaining-issues/tasks-9-16/hermes-ios-release.tar.gz"
umask 077
mkdir -p "$HOME_CARD_RUN_ROOT"
git branch --show-current
git status --short
```

核对既有 API9202、fault proxy9206、callback9208、Metro8081 的归属和健康，不盲目重启。Android reverse 在重启后恢复所需端口；普通 API 地址以当前 Expo 环境为准。iOS runner 默认配置 Release；Android既有帧 runner为Debug，两个平台各自对照类型一致，不混为同一个构建对照。

采样构建统一开启既有 `EXPO_PUBLIC_MOBILE_PERFORMANCE_TRACE=1`，仅用于界定源动作，before/after保持一致；保存实际bundle内该设置。长时间build/trace/稳定性用可续接进程执行，保存本run拥有的session/PID，等待一次不超过60秒并定期报告进展，不把运行中标为PASS。

| 文件 | 职责 |
| --- | --- |
| `frontend/features/home/homeCardCaptureGraph.ts`（新） | 纯函数：业务槽位、绘制顺序、capture dependencies、光学输入 ID |
| `frontend/features/home/HomeCardCaptureScope.native.tsx`（新） | 首页结果表、稳定输入 provider、批量切换拓扑、图像引用与清理 |
| `frontend/features/home/OrderedHomeCards.native.tsx` | 固定同级宿主与原生 zIndex/布局；删除递归重排 |
| `frontend/components/mobile/glass/backdropCaptureCoordinator.ts` | 原位更新依赖、异步提交等待、版本失效；保留已有调度规则 |
| `frontend/components/mobile/glass/LiveGlassBackdrop.native.tsx` | 稳定注册、显式输入、捕获输出通知、提交确认；默认继承兼容 |
| `frontend/components/mobile/glass/capturePublication.ts`（新） | 小型 revision 栅栏与图像借用/退役，不含 UI/全局 registry |
| `frontend/components/mobile/glass/nativeSceneController.native.ts` / `.ts` | 如原生夹具证明必要，提供不复制位图的组合完成/废弃通知 |
| `frontend/components/mobile/NativeFigmaScene.native.tsx` | 如必要，将新输入 revision 与实际组合完成关联，安全释放输入借用 |
| `frontend/features/home/HomeMotionBackdrop.native.tsx` / `MobileHome.tsx` | control/footer 接线；仅修改测试证明必要的宿主/动效部分 |
| `frontend/tests/` | 生命周期、图、批量更新、发布/释放与交互回归 |
| `frontend/e2e/component-fixture-app/home-card-capture.native.tsx`（新） | 原生同级宿主、前序像素、提交/释放诊断；与生产证据区分 |
| `frontend/scripts/run-home-card-frames.py`（新） | 参数化复用既有真实帧 runner，校验首页加载版本 |
| `frontend/scripts/home-card-frame-comparison.mjs`（新） | 三轮 provenance/门槛/覆盖比较；单独标记定量对照缺口 |
| `frontend/native-tests/ios/MobileAcceptanceTests.swift` / `frontend/.maestro/` | 生产首页操作、关键帧和稳定性 |

新增模块只能服务本次捕获链。计划代码片段定义目标契约，尚不存在的接口必须在对应 task 实现后才能调用。不能把文件存在或测试计划内容当运行证据。

## 任务依赖与 spec 映射

| Task | 独立交付 | 依赖 | Spec |
| --- | --- | --- | --- |
| 1 | 可运行身份 RED、源码保护与修复前证据 | plan确认 | §2、H1/H4 |
| 2 | 保留节点/图像的原子依赖更新 | 1 | §5.4、H2 |
| 3 | 发布提交/取消与资源借用协议 | 2 | §5.5、H2 |
| 4 | 最小原生结构/像素/提交可行性验证 | 3 | §5.1–5.5、H2/H3 |
| 5 | 五种首页前序图纯函数 | 4 | §5.3、H2 |
| 6 | 稳定 LiveGlassBackdrop 与显式输入接口 | 3、4 | §5.2/5.4/5.5、H2 |
| 7 | 固定首页宿主并接入真实捕获图 | 5、6 | §5.1–5.6、H1/H2 |
| 8 | 原生动效/触摸/内容与视觉不变回归 | 7 | §3、§7.1–7.3、H3 |
| 9 | 实际帧三轮 after 与残留瓶颈修复 | 1、8 | §7.4、H4 |
| 10 | 两平台长期稳定性与资源回收 | 8、9 | §7.5、H5 |
| 11 | 当前版本完整回归及构建 | 10 | §7.5、H6 |
| 12 | 差异审查与真实验收交接 | 1–11 | §9、H1–H6 |

按编号串行；Task4是接入真实首页前的技术门禁，不能仅以 mock PASS 跳过。每个 task 完成时先作 spec/正确性自审，再查实现质量并记录实际结果。用户已选择单 agent，不派 review subagent。

## 提交与日志约定

每个 task 保存 `red.log`、`green.log` 或原生 result/trace，不在证据中明文输出凭证。失败日志保留，原始 xcresult/图像在0700目录，公开摘要先调用现 `redact`。

允许按 task 提交本次独立改动，但必须先核对 staged scope。开始已 dirty 的文件默认不整体提交；只 stage 本次 hunk，未能可靠分离则保留本次工作树并在交接说明，不能打包此前 WIP。文档被 `docs/` ignore，提交仅对明确文档路径 `git add -f`。禁止 `git add .`。下文“提交”均应用本规则。

提交命令范式（示例只包含Task5新文件；各task改用其Files中的准确路径）：

```bash
git add -- frontend/features/home/homeCardCaptureGraph.ts frontend/tests/homeCardCaptureGraph.test.ts
git diff --cached --check
git diff --cached --name-only
git commit -m 'fix(mobile): define home card capture order without remounts'
```

如果暂存区含此前内容，不执行上面的普通commit；先隔离本次准确路径/hunk，不能取消用户原暂存意图或顺带提交。已dirty文件无法安全分离则记录未提交，不阻止已授权验证。

---

### Task 1: 建立可运行 RED、当前源码快照与 before 证据

**Files:**
- Create: `frontend/tests/orderedHomeCardIdentity.test.tsx`。
- Create: `frontend/scripts/run-home-card-frames.py`、`frontend/scripts/home-card-frame-comparison.mjs`、`frontend/tests/homeCardFrameComparison.test.ts`。
- Create: `frontend/.maestro/home-card-display-setup.yaml`、`frontend/.maestro/home-card-display-input.yaml`。
- Create: `frontend/native-tests/android/home-card-frames.pbtxt`，复制当前有效motion trace配置并只固定采样时长/缓冲，保持实际FrameTimeline与时钟采集。
- Read: 已归档 `orderedHomeCardIdentity.red.tsx`、`run-current-frames.py`、`normalize-android-frame-timeline.mjs`、现 frame gate。

**Interfaces:**
- CLI：`python3 frontend/scripts/run-home-card-frames.py --phase before|after --round 1|2|3 --output-root ABS --source-repo ABS --credential-root ABS --device emulator-5580`。
- JS导出：`compareHomeCardRounds(before: readonly Round[], after: readonly Round[]): Comparison`；`Round`包含 phase/round、identity、driverExitCode、motion report和源/实际bundle校验结果。
- `Comparison`分别返回 `afterStatus: 'PASS'|'FAIL'|'NOT_RUN'`、`quantitativeComparison: 'PASS'|'FAIL'|'INCOMPLETE'`、逐轮结果与原因。

`quantitativeComparison=PASS`表示before/after有三轮有效、可比且来源完整的数据，不要求未修复版性能达标；优化效果由逐轮数值和afterStatus表达。before缺有效覆盖为INCOMPLETE，来源伪装或不同设备/输入等为FAIL。

报告字段直接使用 `native-performance-metrics.mjs` 的 `summarizeMotionPresentedFrames` 输出：`fps`、`p95IntervalMs`、`maxIntervalMs`、`sampledDurationMs`、`activeDurationMs`、`maxFirstFrameLatencyMs`、`emptyMotionWindows`、`undersampledMotionWindows`。门槛和无空窗口/首帧延迟检查均保留，不用`activeCadence`或完整trace静止区间代替。

- [ ] 保存开始时 HEAD、git status和全部现有修改/未跟踪文件 hash；将 frontend 实际输入复制到本 run 的 `before-source`（含assets，排除构建/缓存），不从 HEAD 重建。保存清单验证副本相同，不创建git worktree。
- [ ] 将归档身份重现复制到测试路径，校正三个相对导入，保留局部计数/挂载断言，加入 capture root 身份和全部展开对象操作。核心断言：

```tsx
await act(async () => root.render(renderCards(null)));
await act(async () => storeButton().click());
await act(async () => root.render(renderCards('store')));
expect(storeButton().textContent).toBe('1');
expect(mounts).toHaveLength(4);
expect(unmounts).toHaveLength(0);
```

`renderCards`在本测试中定义：固定四个带key的Card，用真实 `OrderedHomeCards.native` 包裹；Card通过useState/useRef/useEffect记录局部状态/身份，捕获层mock只隔离RN设备API，不替代真实OrderedHomeCards。

- [ ] 运行并保存真实RED：`npm --workspace frontend test -- --maxWorkers=1 tests/orderedHomeCardIdentity.test.tsx`。预期FAIL为状态重置/额外挂载，不能把导入或环境错误作为缺陷RED。
- [ ] 帧比较器先写以下失败用例，再实现最小校验：

```ts
expect(compareHomeCardRounds(validBefore, validAfter).afterStatus).toBe('PASS');
expect(compareHomeCardRounds(validBefore, replaceRound(validAfter, 2, {fps:54})).afterStatus).toBe('FAIL');
expect(compareHomeCardRounds(noCoverageBefore, validAfter).quantitativeComparison).toBe('INCOMPLETE');
expect(compareHomeCardRounds(validBefore, wrongBundleAfter).afterStatus).toBe('FAIL');
```

fixture在本测试内定义三轮，每轮≥10秒活动覆盖、55+FPS、p95≤33.4、max<100、同设备/APK/输入/预热；`replaceRound`只改指定轮字段。额外覆盖空trace、driver非零、dataLoss、源变化、重复/缺轮，保留既有frame gate判定，不自建宽松算法。

- [ ] runner按现脚本用subprocess参数数组调用Maestro/Perfetto/normalizer；显式repo/run/credentials路径，输出目录拒绝覆盖，固定设备。加入采样前后源码/bundle hash、当前首页版本识别、APK、输入、预热、trace config hash。不能只检查`ProductGpuCanvas`，首页版本用`OrderedHomeCards.native`模块实际代码/marker与录入的module hash确认；新marker不控制行为，也不进入用户UI。
- [ ] setup复用既有正常登录与`home-card-store`可见断言；input固定四卡展开/收起、交替、快速反向和真实滚动，tap不等待动画结束（`waitToSettleTimeoutMs: 0`），最终断言首页仍可操作。固定同一序列和预热两次，保存YAML/config hash。
- [ ] 运行帧工具单测GREEN：`npm --workspace frontend test -- --maxWorkers=1 tests/homeCardFrameComparison.test.ts`。核对不是依赖实际设备的镜像测试。
- [ ] 在普通当前Android app执行before三轮，round1/2/3依次调用上述CLI，源路径为当前repo；每轮保留全部证据。若没有≥10秒活动覆盖，记录NOT_RUN并分析层/动作区间，不能移除重建缺陷让before变成after。

```bash
for HOME_CARD_ROUND in 1 2 3; do
  python3 frontend/scripts/run-home-card-frames.py --phase before --round "$HOME_CARD_ROUND" \
    --output-root "$HOME_CARD_RUN_ROOT/frames" --source-repo "$HOME_CARD_REPO" \
    --credential-root "$HOME_CARD_CREDENTIAL_ROOT" --device emulator-5580
done
```

runner每轮写`frames/before/round-1`等目录；before未过性能门槛仍写完整manifest，采集/来源失败退出非零并记录，不以循环最后一轮exit代替所有轮结果。
- [ ] 保存iPhone当前收起/四卡展开普通界面截图及源码/构建身份，使用现XCTest或system open，不读取别的App。提交本次工具/测试独立文件；身份RED标记为已知缺陷，后续Task7必须转GREEN。

**完成条件：** RED归因正确，当前未修复源码和基线可恢复重执行，三轮before尝试都有真实状态；未得到有效before数值不阻塞有依据的身份修复，但定量对照保持缺口。

### Task 2: 原位原子更新捕获依赖

**Files:** Modify `frontend/components/mobile/glass/backdropCaptureCoordinator.ts`；Test `frontend/tests/backdropCaptureCoordinator.test.ts`。

**Interfaces:** 在 `BackdropCaptureCoordinator<TImage>` 新增：

```ts
updateDependencies(updates: readonly {
  id: string; dependencies: readonly string[];
}[]): number; // 返回本次 topologyVersion；相同图不增加版本
```

- [ ] 使用已有 `createHarness` / `deferred` 写RED：初始a→b，批量改为b→a；同一次事务改变双方，原子成功并保持节点/图像/lease；只改一方成环时拒绝，原图仍能运行。断言：

```ts
const version = coordinator.updateDependencies([
  {id:'a', dependencies:['b']}, {id:'b', dependencies:[]},
]);
expect(version).toBeGreaterThan(0);
expect(publishA.mock.calls.some(([image]) => image === null)).toBe(false);
expect(oldA.dispose).not.toHaveBeenCalled();
```

- [ ] 运行 `npm --workspace frontend test -- --maxWorkers=1 tests/backdropCaptureCoordinator.test.ts`，预期新增用例因API缺失失败。
- [ ] 最小实现先建候选dependency Map，校验所有update ID、重复update ID、缺失dependency、自依赖/环；原子提交成功才改registration及topologicalOrder。以独立topologyVersion或现generation/revision共同隔离旧任务；不调用updateGeneration清空图像。
- [ ] 对实际依赖改变的节点和新旧下游取并集invalidate，保留无关节点。相同dependency集合但顺序改变：光学层顺序由Task5独立管理；capture顺序变动可保守判定变化，规则测试固定。失败不改版本、不dispose、不重排旧图。
- [ ] 加入进行中捕获被切换、迟到reject、切换后离页的RED/GREEN；旧capture image释放一次，不publish，新拓扑正常继续；continuousFrameMs维持1000/30，此值是捕获调度不是55FPS门槛。
- [ ] 重跑该文件GREEN及 `tests/backdropCaptureIntegration.test.tsx`（身份已知RED不在本任务通过集）。检查图正确性与最小改动，提交本task hunk。

### Task 3: 发布提交栅栏与图像借用

**Files:** Create `frontend/components/mobile/glass/capturePublication.ts`、`frontend/tests/capturePublication.test.ts`；Modify coordinator与对应测试。

**Interfaces:**

```ts
export type PublicationKey = Readonly<{topology:number; revision:number}>;
export type PublicationOutcome = 'committed'|'cancelled';
export function createPublicationFence(): {
  wait(key:PublicationKey):Promise<PublicationOutcome>;
  commit(key:PublicationKey):void;
  cancel():void;
};
export function createCaptureImageOwner<T extends {dispose():void}>(): {
  adopt(image:T):void;
  borrow(image:T):{image:T;release():void};
  retire(image:T):void;
  dispose():void;
};
// CaptureRegistration兼容原同步publish；可选retire默认image.dispose
publish(image:TImage|null, revision:number):void|Promise<PublicationOutcome>;
retire?: (image:TImage)=>void;
```

- [ ] 写RED：后序capture在前序publish promise unresolved时不能开始；图像borrow后retire不dispose，release后一次dispose；cancel解决所有wait，迟到commit无效；重复release/retire幂等，未知image borrow明确报错。
- [ ] 运行 `npm --workspace frontend test -- --maxWorkers=1 tests/capturePublication.test.ts tests/backdropCaptureCoordinator.test.ts` 保存RED。
- [ ] owner用对象身份Map存储borrow count、retired标志；只管理已adopt图像，最后borrow释放且retired才dispose。dispose先标退役，不把仍被UI使用的图像提前释放；最终借用释放后归零。fence按完整key匹配，不允许旧topology提交新revision。
- [ ] coordinator等候异步publish outcome才使依赖ready。同步返回void维持旧行为；cancel、拓扑变化、后台或dispose时下游不使用该结果。所有退出路径保证busy/processing/whenIdle收敛，不因等待React提交死锁。
- [ ] 在等待publish期间测试快速切换/后台/离页，前序旧图引用保留到安全retire；不能调用`makeNonTextureImage`复制每帧输入充当借用。
- [ ] 运行新增及既有capture测试GREEN，检查所有权调用表（adopt/borrow/retire/release）各分支，提交。

### Task 4: 用真实原生夹具验证结构、像素与提交可行性

**Files:** Create `frontend/e2e/component-fixture-app/home-card-capture.native.tsx`、`home-card-capture.tsx` fallback；Modify `MobileAcceptanceTests.swift`增加`testHomeCaptureFixtureParity`。
- 条件Modify：`NativeFigmaScene.native.tsx`、`nativeSceneController.native.ts`/`.ts`及其测试，仅新增提交/完成通知与输入借用，不改paint/shader。

**Interfaces:** 最小新增settlement接口如夹具证明现有publish无法表达完成：

```ts
type NativeSceneSettlement={generation:number; outcome:'composed'|'discarded'};
// createNativeSceneController options可选参数；默认行为不变
onSettled?: (event:NativeSceneSettlement)=>void;
```

`composed`只证明新图已交给Canvas shared value，不认证屏幕帧。capture是否读到它由真实snapshot验证。通知不生成额外位图，废弃/离页也必须释放Task3借用。两种controller实现类型保持一致。

夹具在本文件内用Task2/3接口建立局部原型，不提前调用尚未实现的Task5/6接口。测试构建通过现 `frontend/app.config.js` 的 `INTELLIDEPLOY_COMPONENT_FIXTURE=1` 选择fixture router root；普通App恢复为未设置该变量并核对实际bundle。两次安装保留数据，不擦除设备；iOS普通UI复验使用现runner固定UDID。

- [ ] 夹具在同一父View内画四个固定key宿主，含不透明/半透明色块、真实文字、玻璃和越界区域，保留一次实例。提供旧递归oracle和稳定宿主candidate两个独立面板；输入相同，只比较当前静止绘制顺序，不伪造原生snapshot。
- [ ] 以五种展开顺序、带区分颜色的基础/卡片/control图像、每次输入revision递增验证：前序像素一致，自身/后序颜色不出现；背景没有重复叠加，DPR3 root坐标/overflow对齐；重叠点tap落在展开卡片。
- [ ] 写XCTest关键断言和夹具自检：

```swift
func testHomeCaptureFixtureParity() throws {
    open("home-card-capture"); wait("home-capture-fixture-result")
    XCTAssertEqual(element("home-capture-fixture-result").label, "PASS")
    screenshot("home-capture-fixture")
}
```

该路由仅测试夹具构建存在；普通产品构建不得新增测试入口。构建沿用现component fixture方法并核对bundle，不误在普通首页执行不存在的路由。PASS由实际native image像素/点击/版本结果计算，不由参数清单决定。

- [ ] 运行夹具RED，保留实际失败像素/版本。逐项验证“setState→layout→Skia composition→native snapshot”；只有真实snapshot与当前revision一致才能commit Task3 fence，任意固定sleep/RAF计数不能证明。
- [ ] 若需settlement实现，在UI worklet所有成功/丢弃分支通知并处理请求在dispose后的取消。`NativeFigmaScene`将输入key、借用和completion绑定，JS回调不用复制输出image；加入controller RED/GREEN验证一次通知和释放。
- [ ] 重跑指定iPhone夹具和Android夹具，全部五顺序通过现PNG门槛，精确规则独立保留。仍有alpha/坐标/提交失败则停在Task4定位，不能进入生产接入；确需改变spec接口/架构时先提交具体差异供审查。
- [ ] 夹具完成只证明可行性，不签H3生产首页；提交本task独立改动。

### Task 5: 定义首页五种前序捕获图

**Files:** Create `frontend/features/home/homeCardCaptureGraph.ts`、`frontend/tests/homeCardCaptureGraph.test.ts`。

**Interfaces:**

```ts
export const homeCardKeys=['store','products','community','profile'] as const;
export type HomeCardKey=typeof homeCardKeys[number];
export type HomeCapturePlan={
  order:readonly HomeCardKey[];
  cards:readonly {key:HomeCardKey;slot:number;zIndex:1|10;
    inputIds:readonly string[];controlId:string;captureId:string}[];
  updates:readonly {id:string;dependencies:readonly string[]}[];
};
export function homeCardCapturePlan(
  expanded:HomeCardKey|null,baseIds:readonly string[],
):HomeCapturePlan;
```

- [ ] 写RED：展开store时order为products/community/profile/store，cards仍按store/products/community/profile、slot0/1/2/3；store的inputIds只含base和前三张完整卡片，不含`home-control:store`/自身prefix。

```ts
const plan=homeCardCapturePlan('store',['page-atmosphere','home-content-prefix']);
expect(plan.order).toEqual(['products','community','profile','store']);
expect(plan.cards.map(c=>c.slot)).toEqual([0,1,2,3]);
expect(plan.cards[0].inputIds).toEqual(['page-atmosphere','home-content-prefix',
  'home-card-prefix:products','home-card-prefix:community','home-card-prefix:profile']);
```

- [ ] 运行 `npm --workspace frontend test -- --maxWorkers=1 tests/homeCardCaptureGraph.test.ts` RED。
- [ ] 实现保持业务数组顺序的map，另建order；每张control deps=base+prior complete，complete deps=base+prior complete+own control。footer由调用方原scroll root注册，追加全部complete/control依赖，不把own control加入该卡片光学input。
- [ ] 对null和四key逐一固定预期、两两切换验证候选图无环与输入去重。未知expanded运行时拒绝，不默默选另一张卡片。
- [ ] GREEN并提交。该任务不修改展示代码，不以函数测试认证像素。

### Task 6: 稳定注册与显式 LiveGlassBackdrop 输入

**Files:** Modify `LiveGlassBackdrop.native.tsx`；Test `backdropCaptureIntegration.test.tsx`、`liveGlassBackdrop.test.tsx`。

**Interfaces:** 导出现有 `LiveBackdropContext` / `CaptureLayer` 类型及稳定 `LiveGlassBackdropInputProvider`；可选props：

```ts
input?:LiveBackdropContext; // undefined保持原继承；提供值时替代parent输入
topologyVersion?:number; // 首页scope提供；默认0，与capture revision组成PublicationKey
dependenciesManagedExternally?:boolean; // 首页scope统一批量更新
onCaptured?: (layer:CaptureLayer|null, key:PublicationKey)=>void;
onRegistrationChange?: (registered:boolean)=>void;
```

scope提供当前topology key；onCaptured只更新结果表，图像所有权在coordinator/owner，不重复dispose。props默认值必须兼容现所有调用方。

- [ ] RED：父input/nodeIds变化时mounts/注册次数不增加、image不null；explicit input只含指定前序，不意外继承同级自身；无explicit input的旧嵌套chain输出保持原样。
- [ ] 运行现integration文件保存RED，明确新增失败不是现已通过场景退化。
- [ ] 注册effect只依赖真正身份（captureId/coordinator）；capture/publish回调用refs读取最新props。单节点默认更新走Task2原子API；首页由scope管理一次batch，禁止每个子effect逐一改图。
- [ ] 初次注册即使用本次完整目标dependencies，不先注册空依赖再让capture抢跑。scope通过onRegistrationChange等待complete/control全部注册，初始缺依赖时沿用coordinator的blocked语义，全部齐备后批量确认拓扑再正常采集。
- [ ] publish在有root/image/key时adopt、通知结果表、等待Task3真实提交确认；不在依赖变更setImage(null)。捕获失败/null、真正卸载、后台仍按既有语义诊断/清理并cancel wait。
- [ ] 集成测试覆盖默认chain、显式前序、快速拓扑切换、pending publish、viewport和focus/appState；不挂无效dependency、不留后台lease。运行capturePublication/coordinator/integration/liveGlass四文件GREEN，提交。

### Task 7: 固定四卡宿主，接入真实首页捕获链

**Files:** Create `HomeCardCaptureScope.native.tsx`；Modify `OrderedHomeCards.native.tsx`、`HomeMotionBackdrop.native.tsx`；条件Modify `MobileHome.tsx`；Test identity和graph/integration文件。

**Interfaces:** `HomeCardCaptureScope`消费Task5 plan、现外层base context和Task2 coordinator；提供首页局部entries、按key的稳定输入及发布回调。`OrderedHomeCardsProps`对Web保留原签名，原生不要求调用方提供新业务数据。

```ts
export type HomeCardCaptureScopeValue={
  topologyVersion:number;
  input(key:HomeCardKey):LiveBackdropContext;
  publish(captureId:string,layer:CaptureLayer|null,key:PublicationKey):void;
  registered(captureId:string,active:boolean):void;
};
export function HomeCardCaptureScope(props:React.PropsWithChildren<{
  plan:HomeCapturePlan;
}>):React.ReactElement;
export function useHomeCardCaptureScope():HomeCardCaptureScopeValue;
```

类型分别导入Task3/5/6模块，未提供scope时hook明确报错。StableCardHost使用input/registered/publish，不定义额外未说明的全局registry。

- [ ] 增强Task1 RED覆盖50次交替操作、community内部状态、capture root与provider身份；记录实际HomeCard source motion instance IDs，不能仅测试替身Card。
- [ ] scope在所有节点已注册后执行一个批量graph更新；同一layout提交内整批切换输入topology。初次布局未注册齐不能publish缺层画面，结果表不跨页面共享。
- [ ] 用固定key同级View替换`paint(index+1)`递归结构。目标结构：

```tsx
<View style={[style,{height:cards.length*70,overflow:'visible'}]}>
  {plan.cards.map(slot => <StableCardHost key={slot.key}
    slot={slot.slot} zIndex={slot.zIndex} input={scope.input(slot.key)}>
    {cardByKey.get(slot.key)}
  </StableCardHost>)}
</View>
```

`StableCardHost`在本文件顶层定义，不能在render函数内定义组件；同父级zIndex，原top/left/right和捕获`cards.length*70+125`范围保持，cardByKey来自现children不复制业务实例。宿主尺寸以Task4实测对照确认，不随order改变slot。

- [ ] control接受正确前序provider，自己的artwork/copy仅给自己的箭头；complete捕获等待control实际提交，footer等待全部受影响结果。不同key entries缺失时保持上一版有效展示并标waiting，不能将旧图key重写成新版本。
- [ ] 运行Task1 identity GREEN，检查首次4mount/0unmount、50次仍4mount、退出正常4unmount及root身份。再跑graph/capture integration确保无环、释放正确。
- [ ] 真实首页确认重排不再产生新的motion实例。若原动画effect仍导致进度重置，先加可运行RED定位到该effect，再做最小改动；不预先改`useSourceMotion`曲线或时长。
- [ ] 自审H1/H2、展示结构和dirty-file hunk范围，提交可分离的本task改动。

### Task 8: 生产首页原生动效、触摸和视觉不变

**Files:** Modify `MobileAcceptanceTests.swift`新增`testHomeCardIdentityAndPresentation`；Create `frontend/.maestro/home-card-interactions.yaml`；条件Modify现 `mobile-home.spec.ts`/`mobile-motion-integration.spec.ts`，不改批准截图。

**Interfaces:** 原生输出 `home-presentation/manifest.json`，逐项保存source/build/bundle、平台/DPR/viewport/font、输入、capture层ID/revision、关键帧PNG和差异指标。结果只使用真实截图/动作。

- [ ] XCTest使用普通登录后首页，四卡分别展开、交替/反向，进入按钮可点击，点击重叠区响应正确。社区列表滚动后切其他卡返回，确认实际滚动/文本状态；加载/错误/空/完成由受控API响应提供，不改生产业务数据。
- [ ] 原生操作样例：

```swift
func testHomeCardIdentityAndPresentation() throws {
    app.terminate(); app.launch(); open(""); try login()
    for key in ["store","products","community","profile"] {
        tap("home-card-" + key); screenshot("home-expanded-" + key)
        tap("home-card-" + key)
    }
    wait("home-bottom-nav"); screenshot("home-final-collapsed")
}
```

补上快速反向、重叠坐标与内部滚动断言，保留原selector。只等待具体状态，不用无限重试或加大超时掩盖失败。

- [ ] 两平台保存普通动效0/25/50/75/100%展示关键帧、反向轨迹、基础/完整卡片/control/footer输入；同设备before/after相同内容/DPR，区分进度对齐与时间对齐。只记录调度progress不能代替画面。
- [ ] 对照布局/层序/字体/光学参数及原PNG规则，无新增差异；动画连续播放保留原源曲线，修复前错误跳变不要求复制。reduced motion独立检验，不能用它代替普通关键帧。
- [ ] Web受影响首页回归：

```bash
MOBILE_VISUAL_MODE=regression MOBILE_VISUAL_TARGET=product \
  npm --workspace frontend exec -- playwright test --config playwright.mobile.config.ts \
  e2e/mobile-visual.spec.ts --grep 'home page-'
```

默认approval路径为现 `frontend/artifacts/figma/mobile/product-approval.json`，先验证批准hash/fixture/browser；不使用新的空output导致缺approval，不覆盖baseline。部分运行afterAll报告INCOMPLETE是只跑8态，不伪装26态完整PASS。

- [ ] 受控long username、320/360/375/390/430pt、字号1/1.3/1.6、加载完成/内层滚动用现工具补测；几何和至少44×44交互目标不退化。系统字体需恢复原值并记录。
- [ ] 两平台生产操作及对照均通过才签H3；发现像素差异使用systematic-debugging，保持阈值/基线，修本次宿主/输入/坐标原因。提交测试与必要修复。

### Task 9: 三轮 after实际显示帧与残留瓶颈

**Files:** Task1 runner/comparison；条件Modify首页捕获链及可重现RED；产物 run根 `frames/after-1..3`、`frame-comparison.json`。

- [ ] 使用Task1同一APK/构建类型、设备、source/data/viewport配置及相同input/warmup/config hash，当前source-repo依次跑after1/2/3。任一未实际加载稳定宿主模块、source变化、driverFAIL或空trace均拒绝认证。

```bash
for HOME_CARD_ROUND in 1 2 3; do
  python3 frontend/scripts/run-home-card-frames.py --phase after --round "$HOME_CARD_ROUND" \
    --output-root "$HOME_CARD_RUN_ROOT/frames" --source-repo "$HOME_CARD_REPO" \
    --credential-root "$HOME_CARD_CREDENTIAL_ROOT" --device emulator-5580
done
```
- [ ] 三轮单独验证≥10秒实际活动覆盖、FPS≥55、p95≤33.4、max<100、无dataLoss/时钟错位；保存完整目标层和源动作区间，不只挑性能好窗口。
- [ ] 调用比较器：

```bash
node frontend/scripts/home-card-frame-comparison.mjs \
  --before "$HOME_CARD_RUN_ROOT/frames/before" \
  --after "$HOME_CARD_RUN_ROOT/frames/after" \
  --output "$HOME_CARD_RUN_ROOT/frame-comparison.json"
```

CLI读取每目录三轮manifest（runner固定将phase/round目录放对应子目录），输出两种状态及逐轮数值，非after PASS退出非零。before不足有效覆盖时quantitativeComparison=INCOMPLETE，不输出伪before FPS。

- [ ] 若after失败，用capture-started/published/discarded/failed、composition时长、lease和原生trace找到本链瓶颈，先写原因对应RED再修。优先去除重复capture/invalidation/编译/分配，不关玻璃或改动画。每次实质修复后重新采当前after三轮，保留失败，未达标则H4未完成。
- [ ] 如需要补跑before，仅使用Task1验证完整hash的before-source和实际旧bundle，明确标before replay。Metro旧源码可占同一原端口，但停/启只操作本run归属进程，完成恢复当前版本；不能把当前bundle当before。
- [ ] iPhone重查可用实际app呈现工具；不可用保留独立NOT_RUN和工具证据，禁止窗口/录屏/CADisplayLink代签。提交定位明确的修复及比较工具hunk。

### Task 10: 双平台20分钟稳定性与资源回收

**Files:** Modify `MobileAcceptanceTests.swift`新增`testHomeCardTwentyMinuteStability`；Create `frontend/.maestro/home-card-stability-cycle.yaml`、`frontend/scripts/run-home-card-stability.mjs`；Test `frontend/tests/homeCardStabilitySchedule.test.ts`。

**Interfaces:** runner CLI `--device emulator-5580 --output ABS --credential-root ABS --duration-seconds 1200`；调度纯函数 `dueHomeCheckpoints(elapsedSeconds,backgrounds,restarted)`返回到期后台次数和是否明确重启，不依赖循环耗时。

- [ ] RED验证长循环从180跳到580秒不会漏后台，五轮到期阈值190/380/570/760/950，600秒一次明确重启，过1200秒必须完成全部阶段后才成功；创建JS与Swift相同checkpoint规则。

```ts
expect(dueHomeCheckpoints(580,0,false)).toEqual({backgroundsDue:3,restartDue:false});
expect(dueHomeCheckpoints(960,3,false)).toEqual({backgroundsDue:2,restartDue:true});
```

- [ ] cycle为四卡展开/反向、community内滚动、首页滚动、正常离页再返回；按wall clock到期checkpoint，不用固定repeat次数当20分钟。不触发真实生成。
- [ ] Androidrunner用现 runAcceptance传入受保护凭证、adb普通home/activate和600秒一次force-stop后正常launch；保存App PID、系统日志、coordinator events、resources，home恢复仍按现持久会话规则。
- [ ] iOS使用现system open和checkpoint样式，每个操作阶段检查。除了唯一明确重启，不使用XCUIApplication.openURL；后台后app.activate，保存每次日志与五轮完成计数。
- [ ] iOS运行：

```bash
MOBILE_RUN_ROOT="$HOME_CARD_CREDENTIAL_ROOT" EXPO_PUBLIC_API_BASE_URL=http://127.0.0.1:9206 \
  node frontend/scripts/run-ios-acceptance.mjs \
  --device 5B9D3B60-8D3A-4A29-810A-445B00CBF19F \
  --derived-data "$PWD/frontend/.mobile-remaining-derived" \
  --output "$HOME_CARD_RUN_ROOT/ios-stability" --only testHomeCardTwentyMinuteStability
```

按当前普通构建API配置核对，保留独立result；不能复用旧冷启动驱动稳定性PASS。

- [ ] 完成两平台各≥1200秒、五后台/一次重启；检查崩溃/OOM/Metal、租约归零、图像存活回落、退出后无使用已释放image。静止10秒无无效capture/composition/RAF；RSS只辅助不代签liveImages。
- [ ] 调度测试GREEN与真实稳定性均通过才签H5；失败保留并定位后重跑完整受影响平台，提交。

### Task 11: 当前源码完整回归与原生构建

**Files:** 本次代码/测试hunk；产物 run根 `final-regression/`、`build/`。

- [ ] 固定最终source/bundle/native inputs hash，单agent串行跑：

```bash
npm --workspace frontend test -- --maxWorkers=1
npm --workspace frontend run typecheck
MOBILE_VISUAL_MODE=regression MOBILE_VISUAL_TARGET=product \
  npm --workspace frontend run test:e2e:mobile
git diff --check
```

保存真实exit code；允许既有有理由skip必须列出，新增身份/图/提交测试不得skip。最终26正式/45辅助实际报告与完整E2E一致，不能用Task8部分报告签全部。

- [ ] 默认继承捕获路径、产品、商店、广场、导航与source route受影响回归通过；如settlement改动涉及controller，执行现controller/compiledNativeScene/presentationCache测试。既有精确native规则不因PNG通过而删除。
- [ ] 从仓库可重建输入构建普通iOS/Android，使用现plugin/source-built React和RN截图适配；重用确认可用derived目录，不清用户缓存，不将生成工程当修复。Android：

```bash
npm --workspace frontend exec -- expo run:android --device emulator-5580 --no-bundler
```

iOS用现acceptance runner构建/测试普通App，至少重跑Task8 test并记录配置/包hash；夹具构建不能代签普通App。必要prebuild/Pods按现项目官方方式，任何新兼容问题先定位，不升级依赖。

- [ ] 如果最终构建更改运行APK/native inputs，Task9的旧三轮不能签最终包：绑定相同包复验相关after三轮及必要稳定性；源码未变且构建输入/包一致则不无理由重复。
- [ ] 最终hash再次确认采集期间无变化、批准截图/设计数据未变；用verification-before-completion技能依据fresh输出核对后提交本次独立hunk。

### Task 12: 审查、验收矩阵与交接

**Files:** Create `docs/superpowers/handoffs/2026-11-20-home-card-identity-acceptance.md`；Update本plan勾选和已批准spec状态/批准事实，不改历史结果。不要代签原全量移动plan。

- [ ] 逐项审查spec H1–H6，对应Task1/7、2–7、4/8、1/9、10、11的实际证据；每项记PASS/FAIL/NOT_RUN/INCOMPLETE及原因，技术夹具、普通App、Web、Android/iOS分列。
- [ ] 检查关键风险是否都有证据：同级zIndex/触摸、alpha背景重叠、真实提交、批量环、迟到结果释放、残留组合成本。不以renderer输入或fixture PASS替代生产结果。
- [ ] 保存before/after数值、覆盖/时钟/dataLoss、source/bundle/APK/input/warmup/config hash、设备/配置、20分钟日志、视觉差异与批准hash；链接原始失败和NOT_RUN，不修改时间或清理失败产物。
- [ ] 核对最终diff只修本范围，其他任务WIP未覆盖；报告未提交hunk及其原因。不泄漏凭证/私有截图，不广泛删除缓存。
- [ ] spec状态更新为“用户已批准设计，实施验收见交接”；plan标实际完成步骤，未执行项保持未勾。运行文档差异检查后只提交本次文档/可分离代码。
- [ ] 交付实际结论：H1–H3通过而H4/H5不足时写“重建已修复，性能/稳定性尚未完成”；Androidafter通过但before无有效数据时明确“after达标，完整定量对照INCOMPLETE”；iOS帧工具缺失独立NOT_RUN。不得称双平台完整性能认证或全部移动端问题闭环。

## 计划自审与实施确认

本plan映射spec §1–§10及H1–H6；接口生产者和消费者均按task定义，新增函数/文件尚未实施。Task4真实技术门禁、Task8生产视觉、Task9真实性能和Task10稳定性相互独立，不互相代签。

本轮只编写并自审plan。用户确认本plan后，继续使用既定单agent Inline Execution，不重复询问执行方式。实施需保留上面的技术/验收门禁，但不将普通实现选择变成新的人工确认流程。
