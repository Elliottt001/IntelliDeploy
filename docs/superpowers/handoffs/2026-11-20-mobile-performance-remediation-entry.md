# 移动端性能整改：覆盖矩阵与执行入口

日期：2026-11-20。状态：REVIEW_REQUIRED，**48任务均未执行**。
分支：`docs/mobile-performance-remediation-2026-11-20`，HEAD基线 `48ec6333b0b454233100ea3b34bff1353c0547b4`。
本轮仅新增总设计、八份计划及本矩阵，不修改产品代码、不安装、不构建、不启动App、不执行整改。本文未来命令全部NOT_RUN。

## 1. 从哪里开始

先审核 [总设计](../specs/2026-11-20-mobile-performance-remediation-design.md) 与下列八份计划，再单任务授权。
**第一项实际代码任务：T0.1**，实现产品源/资源/补丁/WIP provenance快照工具与回归，解决“HEAD相同但实际版本不同”。它不是空文件任务。
**第一项产品行为整改：T1.1**，在完成阶段0验收基础后取消业务点击对截图ready的依赖。本轮不执行二者。

- [阶段0：基线、设计验收与测量基础](../plans/2026-11-20-mobile-performance-stage-0.md)，六任务 T0.1、T0.2、T0.3、T0.4、T0.5、T0.6。
- [阶段1：导航、点击与截图 readiness 解耦](../plans/2026-11-20-mobile-performance-stage-1.md)，六任务 T1.1、T1.2、T1.3、T1.4、T1.5、T1.6。
- [阶段2：公共渲染、控件、背景与文本](../plans/2026-11-20-mobile-performance-stage-2.md)，六任务 T2.1、T2.2、T2.3、T2.4、T2.5、T2.6。
- [阶段3：动画执行与首页](../plans/2026-11-20-mobile-performance-stage-3.md)，六任务 T3.1、T3.2、T3.3、T3.4、T3.5、T3.6。
- [阶段4：商店、榜单与广场](../plans/2026-11-20-mobile-performance-stage-4.md)，六任务 T4.1、T4.2、T4.3、T4.4、T4.5、T4.6。
- [阶段5：Chatbot、Mibo、文件夹与应用库](../plans/2026-11-20-mobile-performance-stage-5.md)，六任务 T5.1、T5.2、T5.3、T5.4、T5.5、T5.6。
- [阶段6：字体、资源、状态与生命周期](../plans/2026-11-20-mobile-performance-stage-6.md)，六任务 T6.1、T6.2、T6.3、T6.4、T6.5、T6.6。
- [阶段7：局部原生决策与全平台验收](../plans/2026-11-20-mobile-performance-stage-7.md)，六任务 T7.1、T7.2、T7.3、T7.4、T7.5、T7.6。

每次新对话先读 `CLAUDE.md` / 当前适用AGENTS，再读：
- [完整审计](2026-11-20-mobile-platform-performance-audit.md)、[探索记录](2026-11-20-mobile-platform-performance-exploration.md)。
- 总设计、本文、当前阶段计划、前置任务结果与 `mobile-remediation-progress.md`（执行时T0.1首次创建）。
- 任务Files当前源码/WIP diff；涉及首页再读旧 `2026-11-20-home-card-identity-design.md` 及其计划，涉及旧视觉读旧source/product合同及批准记录。
- T0.1锁定的source/resource/build/loaded-bundle manifest与Figma源hash，不从上轮对话/仅HEAD推版本。

单任务指令范例：`只执行T1.1，遵守总设计与阶段1计划，不自动执行T1.2；先检查前置验收与WIP归属。`
没有该授权，不进入executing-plans；不要因为计划存在就运行命令或重装环境。

## 2. 当前源码/WIP状态

本轮静态核查（不是测试）：首页OrderedHomeCards已有同级StableCardHost和固定slot/key/zIndex；HomeCardCaptureScope及coordinator/publication/commit/loan已有未提交实现。T3.2接续而非复制新实现。深层前序捕获/scroll失效仍在，T3.5另做材质需求迁移；身份安全、动态材质、长期资源不是同一问题。

产品ProductFolderScene已接ProductGpuCanvas，但presentation更新仍构tree/preview字形path，T5.4接续固定几何/参数。普通NativeFigmaScene仍有JSON依赖与UI Raster调用，T2代表能力先行。商店FlatList/getItemLayout已存在，T4.1只改善模型/局部更新。相关测试/夹具存在未在本轮运行。

限定447文件指纹 `34cfec3077ad25e9027aa857fc5aa2fa807e39acd35481267698b456e4bd01f3`，不包括完整资源/锁文件/native补丁，不能当包身份。重算只读命令：

```bash
node -e 'const fs=require("fs"),cp=require("child_process"),c=require("crypto");const scope=["frontend/app","frontend/screens","frontend/components","frontend/features","frontend/services","frontend/theme","frontend/design","frontend/tests","frontend/scripts","frontend/e2e","frontend/plugins","frontend/native-tests","frontend/package.json","frontend/app.json","frontend/playwright.mobile.config.ts","docs/superpowers/plans/2026-11-18-mobile-remaining-issues.md"];const paths=cp.execFileSync("git",["ls-files","--cached","--others","--exclude-standard",...scope],{encoding:"utf8",maxBuffer:20000000}).trim().split("\n").filter(p=>fs.existsSync(p)&&fs.statSync(p).isFile());const rows=paths.map(p=>[p,c.createHash("sha256").update(fs.readFileSync(p)).digest("hex")]);console.log(JSON.stringify({count:rows.length,hash:c.createHash("sha256").update(JSON.stringify(rows)).digest("hex")}));'
```

当前dirty保护：所有产品修改/未跟踪native与缓存保留；只显式强制暂存本轮新增文档（docs被忽略），不改.gitignore。后续若任务Files由另一工作占用，先停止写入协调，不偷合并对方变化。

交付前检测到其他工作继续变更：HomeCardCaptureScope.native.tsx、run-home-card-frames.py、NativeFigmaScene.native.tsx、LiveGlassBackdrop.native.tsx、MobileAcceptanceTests.swift、backdropCaptureIntegration.test.tsx；新增home-card-stability-schedule.mjs、run-home-card-stability.mjs、homeCardStabilitySchedule.test.ts及Maestro稳定流程。同限定范围450文件hash为 `228ca1a6f0c179e79d57f09b8e059d5929849be2dd6191345812d6fa73db4485`。本轮没有改这些文件，WIP继续未验收；T3.6接续而非复制稳定工具，当前10分钟schedule重启不能代20分钟连续窗口。

## 3. 审计问题矩阵

源确认代表静态代码依据，**不是运行通过**。各问题主责任任务只一个；接续/消费者不是重复重写。所有任务另依赖T0基线与T7全平台验收。

| 编号 | 当前状态（本轮） | 主任务 / 接续消费者 | 必需验收证据 |
| --- | --- | --- | --- |
| P0-1 | JS逐帧树/React仍在；Reanimated存在不等于全面迁移 | T3.1；T1.3/T3.3/T3.4/T4.3/T4.5/T5.2/T5.4 | UI实际线程trace、React提交计数、源curve/反向与真机三轮 |
| P0-2 | 公共UI Raster仍在；产品GPU局部WIP | T2.1；T2.4/T2.5/T3.5/T5.4/T7.1 | 代表壳无Raster、必要focus实际GPU/资源、局部视觉 |
| P0-3 | 全量ready/callback/JS route路径仍在 | T1.1；T1.2/T1.3/T1.4/T1.6 | ready失败仍点击、native返回深链、触摸到反馈/转场轨迹 |
| P0-4 | 固定身份已有WIP，深前序捕获/scroll失效仍在 | T3.5；T3.2/T3.6 | 有界target/捕获计数、动态输入revision/光学、idle与scroll真实呈现 |
| P0-5 | 固定同级host已有部分实现；未验收 | T3.2；T3.6 | mount/ref/局部状态、五z顺序原生命中、50次切换、视觉/性能独立 |
| P1-1 | 普通shell仍统一NativeFigmaScene，清原style | T2.4；T2.1/T4.5/T5.3 | 迁id正确背景边框/active/disabled、父更新不合成、动态光学 |
| P1-2 | 普通glyph path和品牌例外未分清 | T2.2；T3.4/T4.5/T5.1 | 普通Text无path、基线/大字体/选择/a11y；固定品牌例外明确 |
| P1-3 | 静态SVG blur/重复氛围仍在 | T2.3；T5.2 | alpha/色域/DPR来源、静态runtime filter0、动态层仍更新 |
| P1-4 | Mibo图片布局动画/previous composition | T5.2 | 固定尺寸UI轨迹、11源态/真实Job分开、旧层释放 |
| P1-5 | 广场JS PanResponder松手/position state | T4.3 | 真实跟手、300ms源settle/反向、斜向手势与内正文滚动 |
| P1-6 | 多处ScrollView+map可增长 | T4.2；T4.4/T5.1/T5.5 | 有界挂载、真实分页、阅读/输入锚点/回收、大字体 |
| P1-7 | FlatList/getItemLayout已有，局部更新不足 | T4.1 | render模型/选中/收藏计数、snap三叠卡/真实数据 |
| P1-8 | 八字体约70.6MiB源size；未测峰值 | T6.1 | 字体授权/字符形态、critical加载、包体/启动/内存真实对照 |
| P1-9 | 大源证据runtime/JSON tree键仍在 | T6.3；T4.1/T6.4 | 精简代表import、源全保留、稳定revision、实际bundle模块图 |
| P1-10 | 平台截图读回/复制兼容仍在 | T1.4；T3.5/T7.1 | 常规route零root capture、局部readback trace与生命周期 |
| P1-11 | 每键saveDraft全局queue仍在 | T5.3 | 即时输入、write计数、最新flush/失败/operationId/A-B隔离 |
| P1-12 | focus清数据/detail频繁刷新仍在 | T6.5 | 同scope保留、真实events不断、旧epoch拒/后台退避/A-B立即清 |
| P2-1 | native首页静态Web引入 | T6.4 | resolver单测、真实模块图/bundle hash与Web不退化 |
| P2-2 | filter warning忽略；系统设置fallback未全验 | T1.5；T2.6/T7.5 | a11y/大字/Reduce Motion/Transparency/省电/refresh两平台fallback |
| P2-3 | shader曲线细分/编译和条目cache成本候选 | T6.6；T2.5/T5.4/T7.1 | 简场/固定field uniforms、shader编译数、GPU profile及局部视觉 |
| P2-4 | diagnostic 0/0/0不能验无泄漏 | T6.6；T3.6/T5.6/T7.5 | retained bytes/live/unknown、借用/驱逐/释放、20min及原始GPU/CPU trace |

## 4. 正式Figma frame覆盖

26行全部从mobileEvidence/source-frames及本轮Kiwi核对；源尺寸375×812。下表“源已核对”不等于画面PASS，**本轮原生功能/视觉/动效/真机性能全部NOT_RUN**。每行需要两平台×五宽度、Android真实dp/字号、真实业务加载/空/错/长内容和适用动效轨迹；T7.3/T7.4最终签字。

| page | frameId | 源名称 | 当前状态 | 实现/验收任务 |
| --- | --- | --- | --- | --- |
| page-01 | 119:76618 | 登录页design | 源已核对；运行NOT_RUN | T2.3/T2.6 |
| page-02 | 270:26263 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-29 | 188:16287 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-30 | 188:16759 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-31 | 266:21147 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-32 | 268:22904 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-33 | 268:23238 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-34 | 268:23572 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-35 | 268:23906 | 主界面 | 源已核对；运行NOT_RUN | T3.2/T3.3/T3.4/T3.5/T3.6 |
| page-03 | 270:26597 | App Gallery | 源已核对；运行NOT_RUN | T4.1/T4.5/T4.6 |
| page-40 | 825:6804 | App Gallery | 源已核对；运行NOT_RUN | T4.1/T4.5/T4.6 |
| page-46 | 845:3479 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-47 | 846:3544 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-48 | 849:3608 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-49 | 849:3705 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-50 | 849:3794 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-51 | 849:3883 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-52 | 849:3972 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-53 | 852:4061 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-54 | 852:4150 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-55 | 852:4242 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-58 | 852:4391 | chat bot对话界面 | 源已核对；运行NOT_RUN | T5.1/T5.2/T5.3/T5.6 |
| page-56 | 168:6299 | 我的产品 | 源已核对；运行NOT_RUN | T5.4/T5.5/T5.6 |
| page-57 | 380:147 | 我的产品 | 源已核对；运行NOT_RUN | T5.4/T5.5/T5.6 |
| page-59 | 168:6358 | 广场 | 源已核对；运行NOT_RUN | T4.3/T4.4/T4.5/T4.6 |
| page-60 | 825:6452 | 广场 | 源已核对；运行NOT_RUN | T4.3/T4.4/T4.5/T4.6 |

26源frame覆盖之外：设置/注册/恢复/隐私/额度/通知/库/详情等不是新正式Figma状态，不伪造frame编号；45张辅助批准图和既有VisualPending未设计项保留，按路线功能/品牌辅助合同独立验。

## 5. 98条源动效账本

本轮已核对sourceMotionEvidence原始导出，SHA-256 `bbf0028c032eb5302264955b68e7145524cfc946023274e6145c7049a50a96e4`，并用Kiwi nodeChanges.guid/parentIndex向祖先追所属正式frame（slash实例node先追root）。M001–M098是此hash的行号别名；稳定身份是node/interaction/event/navigation/target的完整tuple，不按interactionId去重。C曲线完整值如下：

| 曲线 | easingType | easingFunction原值 |
| --- | --- | --- |
| C1 | IN_CUBIC | [0.41999998688697815,0,1,1] |
| C2 | GENTLE_SPRING | [1,100,15,0] |
| C3 | GENTLE_SPRING | [1,256,24,0] |
| C4 | CUSTOM_SPRING | [1,145,11.399999618530273,0] |
| C5 | INOUT_CUBIC | [0.41999998688697815,0,0.5799999833106995,1] |
| C6 | CUSTOM_SPRING | [1,29030,240,0] |
| C7 | null | [] |
| C8 | GENTLE_SPRING | [1,64,12,0] |
| C9 | SPRING_PRESET_THREE | [1,80,20,0] |
| C10 | CUSTOM_SPRING | [1,9054,24,0] |
| C11 | CUSTOM_SPRING | [1,1182,24,0] |

下表毫秒显示到六位小数只为阅读；**源原精度仍在原文件，实施不得把显示取整当曲线新值**。原始transition全部保留，不因为类别名相同就视为完成。每行当前状态统一且明确：`source=READ_CONFIRMED; function=NOT_RUN; visual=NOT_RUN; motion=NOT_RUN; realDevicePerformance=NOT_RUN`，不是98个PASS。

每条证据要求：T0.3语义/触屏/真实业务映射；主任务实际组件动作（非仅参数）、两平台0/25/50/75/100%+连续/中断/反向录屏、对应时长/curve轨迹、所在场景三轮真机Release性能。共享Symbol的M094–098除了sourcefixture还要列所有产品实例消费记录；同一个source动画可复用实现，但每source入口映射不能漏。跨页源NAVIGATE若实际是同页状态由T0.3批准映射，不能凭target词面判断业务导航。

| 编号 | 源frame | nodeId | interactionId | event / navigation | raw target | transition | duration / delay ms | curve | 主任务 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| M001 | 188:16287 | 188:16337 | 180:14868 | ON_CLICK / NAVIGATE | 164:6118 | SMART_ANIMATE | 600.000024 / 0.000000 | C1 | T1.3 |
| M002 | 188:16759 | 188:16805 | 180:14868 | ON_CLICK / NAVIGATE | 164:6118 | SMART_ANIMATE | 600.000024 / 0.000000 | C1 | T1.3 |
| M003 | 188:16759 | 188:16806 | 188:16753 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M004 | 266:21147 | 266:21193 | 180:14868 | ON_CLICK / NAVIGATE | 164:6118 | SLIDE_FROM_RIGHT | 600.000024 / 0.000000 | C1 | T1.3 |
| M005 | 266:21147 | 266:21194 | 188:16753 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M006 | 266:21147 | 266:21221 | 188:17009 | ON_PRESS / NAVIGATE | 188:16759 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M007 | 266:21147 | 266:21248 | 268:24331 | ON_HOVER / NAVIGATE | 268:22904 | SMART_ANIMATE | 638.808608 / 0.000000 | C3 | T3.3 |
| M008 | 266:21147 | 266:21339 | 268:24332 | ON_HOVER / NAVIGATE | 268:23238 | SMART_ANIMATE | 638.808608 / 0.000000 | C3 | T3.3 |
| M009 | 266:21147 | 266:21373 | 268:24333 | ON_HOVER / NAVIGATE | 268:23572 | SMART_ANIMATE | 638.808608 / 0.000000 | C3 | T3.3 |
| M010 | 266:21147 | 266:21480 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M011 | 266:21147 | 266:21480/248:20524 | 268:24335 | ON_CLICK / NAVIGATE | 168:6258 | SLIDE_FROM_BOTTOM | 300.000012 / 0.000000 | C5 | T1.3 |
| M012 | 266:21147 | 266:21493 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M013 | 266:21147 | 266:21500 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M014 | 266:21147 | 266:21507 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M015 | 266:21147 | 268:22898 | 268:24334 | ON_HOVER / NAVIGATE | 268:23906 | SMART_ANIMATE | 638.808608 / 0.000000 | C3 | T3.3 |
| M016 | 268:22904 | 268:22950 | 180:14868 | ON_CLICK / NAVIGATE | 164:6118 | SMART_ANIMATE | 600.000024 / 0.000000 | C1 | T1.3 |
| M017 | 268:22904 | 268:22951 | 188:16753 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M018 | 268:22904 | 268:22978 | 188:17009 | ON_PRESS / NAVIGATE | 188:16759 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M019 | 268:22904 | 268:23006 | 268:24337 | ON_CLICK / NAVIGATE | 168:6258 | SLIDE_FROM_BOTTOM | 300.000012 / 0.000000 | C5 | T1.3 |
| M020 | 268:22904 | 268:23013 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M021 | 268:22904 | 268:23099 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M022 | 268:22904 | 268:23147 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M023 | 268:22904 | 268:23189 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M024 | 268:23238 | 268:23284 | 180:14868 | ON_CLICK / NAVIGATE | 164:6118 | SMART_ANIMATE | 600.000024 / 0.000000 | C1 | T1.3 |
| M025 | 268:23238 | 268:23285 | 188:16753 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M026 | 268:23238 | 268:23312 | 188:17009 | ON_PRESS / NAVIGATE | 188:16759 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M027 | 268:23238 | 268:23347 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M028 | 268:23238 | 268:23426 | 268:24337 | ON_CLICK / NAVIGATE | 168:6299 | SLIDE_FROM_BOTTOM | 300.000012 / 0.000000 | C5 | T1.3 |
| M029 | 268:23238 | 268:23427 | 825:5826 | ON_CLICK / NAVIGATE | 168:6299 | SLIDE_FROM_BOTTOM | 300.000012 / 0.000000 | C5 | T1.3 |
| M030 | 268:23238 | 268:23433 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M031 | 268:23238 | 268:23481 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M032 | 268:23238 | 268:23523 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M033 | 268:23572 | 268:23618 | 180:14868 | ON_CLICK / NAVIGATE | 164:6118 | SMART_ANIMATE | 600.000024 / 0.000000 | C1 | T1.3 |
| M034 | 268:23572 | 268:23619 | 188:16753 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M035 | 268:23572 | 268:23646 | 188:17009 | ON_PRESS / NAVIGATE | 188:16759 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M036 | 268:23572 | 268:23681 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M037 | 268:23572 | 268:23767 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M038 | 268:23572 | 268:23789 | 825:6803 | ON_CLICK / NAVIGATE | 168:6358 | SLIDE_FROM_BOTTOM | 300.000012 / 0.000000 | C5 | T1.3 |
| M039 | 268:23572 | 268:23815 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M040 | 268:23572 | 268:23857 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M041 | 268:23906 | 268:23952 | 180:14868 | ON_CLICK / NAVIGATE | 164:6118 | SMART_ANIMATE | 600.000024 / 0.000000 | C1 | T1.3 |
| M042 | 268:23906 | 268:23953 | 188:16753 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M043 | 268:23906 | 268:23980 | 188:17009 | ON_PRESS / NAVIGATE | 188:16759 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T3.4 |
| M044 | 268:23906 | 268:24015 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M045 | 268:23906 | 268:24101 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M046 | 268:23906 | 268:24149 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M047 | 268:23906 | 268:24191 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M048 | 270:26263 | 270:26353 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M049 | 270:26263 | 270:26439 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M050 | 270:26263 | 270:26487 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M051 | 270:26263 | 270:26529 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M052 | 270:26597 | 270:26760 | 228:19806 | ON_CLICK / SWAP_STATE | 228:19793 | SMART_ANIMATE | 63.307904 / 0.000000 | C6 | T4.5 |
| M053 | 168:6299 | 280:26959 | 382:202 | ON_CLICK / SCROLL_TO | null | null | 0.000000 / 0.000000 | C7 | T5.4 |
| M054 | 168:6299 | 280:26962 | 386:137 | ON_CLICK / NAVIGATE | 380:147 | SMART_ANIMATE | 1277.617216 / 0.000000 | C8 | T5.4 |
| M055 | 380:147 | 380:190 | 382:201 | ON_CLICK / SCROLL_TO | null | null | 0.000000 / 0.000000 | C7 | T5.4 |
| M056 | 380:147 | 380:196 | 386:138 | ON_CLICK / NAVIGATE | 168:6299 | SMART_ANIMATE | 1277.617216 / 0.000000 | C8 | T5.4 |
| M057 | 168:6299 | 825:5828 | 825:5844 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M058 | 380:147 | 825:5849 | 825:5867 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M059 | 168:6358 | 825:5869 | 825:5885 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M060 | 168:6358 | 825:5887 | 825:6693 | DRAG / NAVIGATE | 825:6452 | SLIDE_FROM_RIGHT | 300.000012 / 0.000000 | C5 | T4.3 |
| M061 | 168:6358 | 825:6080 | 825:6099 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M062 | 168:6358 | 825:6100 | 825:6119 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M063 | 168:6358 | 825:6133 | 825:6152 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M064 | 168:6358 | 825:6153 | 825:6170 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M065 | 168:6358 | 825:6434 | 825:6451 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M066 | 825:6452 | 825:6488 | 825:6694 | DRAG / NAVIGATE | 168:6358 | SLIDE_FROM_RIGHT | 300.000012 / 0.000000 | C5 | T4.3 |
| M067 | 825:6452 | 825:6491 | 825:6099 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M068 | 825:6452 | 825:6532 | 825:6119 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M069 | 825:6452 | 825:6588 | 825:6170 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M070 | 825:6452 | 825:6606 | 825:6152 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M071 | 825:6452 | 825:6640 | 825:6451 | ON_HOVER / NAVIGATE | 188:16287 | SMART_ANIMATE | 1022.093773 / 0.000000 | C2 | T4.5 |
| M072 | 825:6452 | 825:6672 | 825:5885 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M073 | 825:6804 | 825:6884 | 228:19806 | ON_CLICK / SWAP_STATE | 228:19793 | SMART_ANIMATE | 63.307904 / 0.000000 | C6 | T4.5 |
| M074 | 825:6804 | 825:6984 | 825:6784 | ON_CLICK / NAVIGATE | 270:25363 | SLIDE_FROM_LEFT | 1022.093773 / 0.000000 | C2 | T1.3 |
| M075 | 845:3479 | 845:3503 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M076 | 845:3479 | 845:3539 | 852:4336 | ON_CLICK / NAVIGATE | 846:3544 | SMART_ANIMATE | 1250.122905 / 0.000000 | C9 | T5.2 |
| M077 | 846:3544 | 846:3544 | 852:4337 | AFTER_TIMEOUT / NAVIGATE | 849:3608 | SMART_ANIMATE | 1250.122905 / 300.000012 | C9 | T5.2 |
| M078 | 846:3544 | 846:3568 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M079 | 849:3608 | 849:3608 | 852:4338 | AFTER_TIMEOUT / NAVIGATE | 849:3705 | SMART_ANIMATE | 1250.122905 / 300.000012 | C9 | T5.2 |
| M080 | 849:3608 | 849:3632 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M081 | 849:3705 | 849:3705 | 852:4339 | AFTER_TIMEOUT / NAVIGATE | 849:3794 | SMART_ANIMATE | 1250.122905 / 300.000012 | C9 | T5.2 |
| M082 | 849:3705 | 849:3729 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M083 | 849:3794 | 849:3794 | 852:4340 | AFTER_TIMEOUT / NAVIGATE | 849:3883 | SMART_ANIMATE | 1250.122905 / 300.000012 | C9 | T5.2 |
| M084 | 849:3794 | 849:3818 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M085 | 849:3883 | 849:3883 | 852:4341 | AFTER_TIMEOUT / NAVIGATE | 849:3972 | SMART_ANIMATE | 1250.122905 / 300.000012 | C9 | T5.2 |
| M086 | 849:3883 | 849:3907 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M087 | 849:3972 | 849:3972 | 852:4342 | AFTER_TIMEOUT / NAVIGATE | 852:4061 | SMART_ANIMATE | 1250.122905 / 300.000012 | C9 | T5.2 |
| M088 | 849:3972 | 849:3996 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M089 | 852:4061 | 852:4061 | 852:4343 | AFTER_TIMEOUT / NAVIGATE | 852:4150 | SLIDE_FROM_BOTTOM | 800.000012 / 300.000012 | C5 | T5.2 |
| M090 | 852:4061 | 852:4085 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M091 | 852:4150 | 852:4150 | 852:4364 | AFTER_TIMEOUT / NAVIGATE | 852:4391 | SLIDE_FROM_BOTTOM | 800.000012 / 1000.000000 | C5 | T5.2 |
| M092 | 852:4150 | 852:4174 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M093 | 852:4391 | 852:4415 | 392:4025 | ON_CLICK / NAVIGATE | 266:21147 | SLIDE_FROM_TOP | 1022.093773 / 0.000000 | C2 | T1.3 |
| M094 | 内部Symbol | 248:20538 | 248:20540 | ON_HOVER / SWAP_STATE | 248:20537 | SMART_ANIMATE | 1287.339211 / 0.000000 | C4 | T3.1 |
| M095 | 内部Symbol | 228:19794 | 228:19806 | ON_CLICK / SWAP_STATE | 228:19793 | SMART_ANIMATE | 63.307904 / 0.000000 | C6 | T4.5 |
| M096 | 内部Symbol | 228:19793 | 228:19805 | AFTER_TIMEOUT / SWAP_STATE | 228:19791 | SMART_ANIMATE | 585.619032 / 1.000000 | C10 | T4.5 |
| M097 | 内部Symbol | 228:19791 | 228:19807 | ON_CLICK / SWAP_STATE | 228:19792 | SMART_ANIMATE | 63.307904 / 0.000000 | C6 | T4.5 |
| M098 | 内部Symbol | 228:19792 | 228:19808 | AFTER_TIMEOUT / SWAP_STATE | 228:19794 | SMART_ANIMATE | 602.030158 / 1.000000 | C11 | T4.5 |

类别源覆盖：ON_CLICK=36、ON_HOVER=45、ON_PRESS=5、DRAG=2、AFTER_TIMEOUT=10，合计98；SWAP_STATE/SCROLL_TO/NAVIGATE，SMART_ANIMATE与四向SLIDE/null均保留。T3.1公共控制器不自动签全部实例；T4.5验证reaction及社区头像消费；T5.2验证真实Job与prototype不同。未核准的164:6118、168:6258、270:25363与NULL scroll目标仍是映射审核项，不给它们猜正式frame。

## 6. 所有现有移动路由

根布局另计，不作为第17个路由文件。16个route文件，library两kind展开为17具体行为。普通路由导航均由T1.1–T1.6承接；T7.3–T7.5逐条最终回归。**本轮全部运行NOT_RUN**。

| route文件 | 实际路径/行为 | 页面承接 | 验收证据（除共同视觉/呈现外） |
| --- | --- | --- | --- |
| frontend/app/index.tsx | / 首页 | T3.2–T3.6 | 四卡/词云/头像/内外scroll/身份与命中 |
| frontend/app/login.tsx | /login | T2.6/T6.1 | 认证next、输入键盘/隐私/401/字体 |
| frontend/app/register.tsx | /register | T1.5 | 账号字段/返回/错误/原不可用状态 |
| frontend/app/password-recovery.tsx | /password-recovery | T1.5 | 输入/返回/未实现提示不伪成功 |
| frontend/app/privacy.tsx | /privacy | T1.5 | 长文/大字/阅读器/键盘返回 |
| frontend/app/settings.tsx | /settings | T1.5/T7.5 | 来源返回、退出隔离、系统能力差异 |
| frontend/app/store.tsx | /store | T4.1/T4.5/T4.6 | 三叠卡snap、搜索/收藏真实状态 |
| frontend/app/store/ranking.tsx | /store/ranking | T4.2/T4.6 | 长list/真实排序/分页/锚点 |
| frontend/app/community/index.tsx | /community | T4.3–T4.6 | 异高rail/正文/搜索/头像/notifications |
| frontend/app/community/[id].tsx | /community/:id | T4.5/T6.2/T6.5 | PublicationScreen真实详情/不可用/外链返回 |
| frontend/app/chatbot.tsx | /chatbot | T5.1–T5.3/T5.6 | Mibo/真实Job/草稿/幂等/键盘 |
| frontend/app/app-detail/[id].tsx | /app-detail/:id | T5.1/T5.3/T5.6/T6.5 | 真实events、取消恢复、detail更新、交付 |
| frontend/app/app-gallery.tsx | /app-gallery | T5.4–T5.6 | 产品开合/列表/真实可用状态 |
| frontend/app/library/[kind].tsx | /library/favorites | T5.5/T6.5 | 收藏排序/隔离/分页/锚点/公开分享 |
| frontend/app/library/[kind].tsx | /library/recent | T5.5/T6.5 | 最近行为独立、真实顺序/不可用/隔离 |
| frontend/app/notifications.tsx | /notifications | T5.5/T6.5 | 真实Job更新、已读/并发上限/返回 |
| frontend/app/billing.tsx | /billing | T1.5/T5.6/T7.5 | 真实额度/服务端价格/幂等/sandbox支付，不自动线上支付 |

PublicationScreen没有新的独立重写任务：公共呈现变化靠已有组件接续，T6.5只做必要scope/更新一致性；T4.6/T7验收详情路由。若其单页源码独有缺陷不在现审计，先修改计划经审核，不能临时扩大公共任务。

## 7. 任务进度、提交和失败

执行时创建 `docs/superpowers/handoffs/mobile-remediation-progress.md`，每条不可变run追加，不覆盖历史：
```json
{
  "task": "T1.1", "status": "NOT_RUN", "commit": null,
  "sourceHash": null, "buildHash": null, "bundleHash": null,
  "device": null, "scenario": "navigation-click", "round": null,
  "unit": "NOT_RUN", "function": "NOT_RUN", "visual": "NOT_RUN",
  "motion": "NOT_RUN", "simulationPerformance": "NOT_RUN",
  "realDevicePerformance": "NOT_RUN", "stability": "NOT_RUN",
  "evidence": [], "failure": null,
  "requiredConditions": ["approved single-task execution", "scoped built package and device evidence"]
}
```
RUNNING只在真实执行时；IMPLEMENTED表示局部代码存在但不代验收；PASS分维且带scope；FAIL保存失败run与定位；NOT_RUN列缺设备/工具/包/数据/授权等条件和实际验证方法。无原生必要经T7.1有效证据签NO_NATIVE_REQUIRED，不能拿NOT_RUN当不需要。条件任务T7.2按RN再验或局部probe交付，不造空文件。

当前所有48任务结果未执行。历史2/24原稿、source INCOMPLETE、产品模拟器三轮局部PASS、首页/iOS NOT_RUN原范围不变。只追加新版本，不重命名旧结果、不改失败阈值、不抹原始trace。产品功能/视觉门FAIL不开放消费者；设备条件NOT_RUN需明确用户是否接受只继续不依赖该证据的工具工作，不能默认性能通过。

独立提交：任务Files只是allowlist。先识别原有WIP片段，逐hunk暂存自己的变更，检查staged diff只属于该task再commit；共享产品文件的旧WIP不得顺带纳入。每次commit记录父commit/前置接口版本；有消费者的失败回退按逆依赖暂停，禁止dirty tree上整文件checkout/reset/clean。

## 8. 单写者与依赖

本轮单agent，未派子agent。未来除用户另选委派外默认单任务单写者。公共文件分组锁：
- root/SourceRouteTransition/sourceRouteShared/presentationCache：阶段1单写者。
- MaterialRecipe/SourceGlassSurface/FigmaText：阶段2公共能力单写者，阶段4/5仅消费者；配方新增先协调。
- SourceAnimatedControl/usePlatformMotion/sourceMotionPolicy：T3.1拥有控制器；T1.3只route adapter，不重写公共hook。
- 首页Ordered/Scope/Graph/MobileHome：T3.2身份，T3.3卡动画，T3.4词云，T3.5材质图依次串行；coordinator/publication WIP不由多个任务并发改。
- draft/workspaceStorage：T5.3拥有flush；T6.5不重复建草稿机制。
- ProductGpuCanvas/productGpuScene：T5.4数值化，T6.6资源/场优化；不同问题串行，不同时编辑。
- _layout.tsx后期字体T6.1串行继承阶段1导航/鉴权，不覆盖。
- 进度文档/覆盖矩阵只有整合者追加。
- remediation-scenarios.json输入注册表只有当前task整合者更新自己的行；并行设备只写私有run/device/round子目录，不能竞争根索引。

执行前在进度中声明task/Files/owner/baseHash；检测文件hash在锁后变化，先停止写入请协调。不能靠“每个AI一个分支”消除同共享checkout冲突，也不spawn多个AI同时改公共层。真要并行须用户授权、隔离工作树、互斥文件组、一次合并一条并跑集成。

依赖图仅指向前面的任务，48项各1–3行为结果，无循环。阶段0先工具/合同/映射/采样/安全；阶段1导航；阶段2代表公共；阶段3首页；阶段4市场；阶段5会话/产品；阶段6资源/状态；阶段7证据/可选原生。除计划明确跨阶段前置，不让后期优化成为前期空接口的隐性依赖。

## 9. 实际命令与环境合同（未来执行）

本节不授权运行。必须确认：本地/BOE API、设备serial/UDID、App包id、包/内嵌JS来源、私有数据、所需工具已安装。未知远端默认为线上，涉及生产/灰度/发布/回滚实际操作二次授权。禁止借性能测试批量调用线上RPC/HTTP或执行生成线上SQL。Release是本地内嵌包，安装/构建/分发另需用户批准，不安装依赖来凑环境。

`MOBILE_RUN_ROOT`为用户指定私有绝对目录；`credentials.json` mode0600，目录0700；脚本输出必须脱敏。不要把用户名密码/Token写文档或仓库，原图/trace含用户内容私有保存。每task的manifest是该设备全部round的索引，各原始文件在device/round子目录，不被第二设备覆盖。

### 9.1 新工具精确CLI，由所属任务产出
- T0.1：`mobile-remediation-snapshot.mjs --output PATH`，自动创建父目录，仅读取声明scope，不运行App。
- T0.2：`mobile-remediation-contract.mjs --check --output PATH`，校验新合同/历史hash/人审状态，未审批exit2。
- T0.3：`mobile-remediation-motion-ledger.mjs --check --output PATH`，核98tuple/26frame/语义映射，不演示业务。
- T0.4：`mobile-remediation-evidence.mjs collect --task ID --scenario NAME --device SERIAL --round 1|2|3 --run-root ABS`；读根下approved-environment.json、source-manifest.json、package-manifest.json、credentials.json、T0.3账本与T0.2合同。环境manifest明确platform/serial/appId/process/OS/refresh/data mode、允许本地/BOE target与scenario输入flow。缺字段/设备/预装包/源hash不符拒绝，不装包/启动服务/安装工具。允许已批准设备上执行输入与采集；平台模板/processor已校准才使用。collect为五维创建或追加证据索引，但没有截图、review、trace、真实API功能证据的维度写NOT_RUN，绝不自动人审。
- T0.4同时创建 `frontend/native-tests/remediation-scenarios.json`，每别名绑定可执行现有testID动作、平台/数据前置、活动与idle窗口、关联源tuple；不只是本表文本描述。collect可在私有run目录生成输入flow并调用既有runner，先核目标存在。后续任务更改动作时修改其registry行并补回归，不扩为全新测试框架。
- T0.4：`verify --task ID --kind function|visual|motion|performance|stability --input PATH --output PATH`，校验manifest/原证据hash/维度scope，exit0该维PASS、1FAIL/INVALID、2NOT_RUN/待审。五维不能相互推断。报告原始scope、synthetic、actual device、loaded bundle、activity window、loss及requiredConditions。missing input仍产NOT_RUN报告，不假装已采。
- visual manifest：每frame/width/platform原图与新图hash、source/product两合同、几何/文字/材质局部diff、人审意见；未签材质不是PASS。
- motion manifest：全tuple身份/触屏映射、source演示与真实Job mode、time/clock、关键帧/连续/中断/反向录屏、curve判定与审阅。
- performance manifest：三轮原始trace/实际呈现、活动segment、build/bundle/target层/clock、refresh/热/省电、overrun/hitches/输入延迟，simulation另字段；RAF/capture cadence不能入actualDisplay。
- stability manifest：20min连续segment、五foreground/background、一独立restart、崩溃/ANR/Metal/lease/bytes/unknown及真实安全功能证据。

这些是实现接口，文件本轮尚不存在；任务计划明确创建它们，不误称现有工具已经支持真机/所有源动作。

### 9.2 原生采样工具实例（T0.4校准后）
Android FrameTimeline配置由T0.4创建并绑定实际app进程，可用如下受控命令：
```bash
adb -s "$MOBILE_DEVICE" shell perfetto --txt -c - -o /data/local/tmp/intellideploy-remediation.pftrace < frontend/native-tests/android/remediation-frame-timeline.pbtxt
adb -s "$MOBILE_DEVICE" pull /data/local/tmp/intellideploy-remediation.pftrace "$MOBILE_RUN_ROOT/display.pftrace"
node frontend/scripts/normalize-android-frame-timeline.mjs --trace "$MOBILE_RUN_ROOT/display.pftrace" --processor "$MOBILE_TRACE_PROCESSOR" --identity "$MOBILE_RUN_ROOT/identity.json" --spans "$MOBILE_RUN_ROOT/spans.log" --output "$MOBILE_RUN_ROOT/frames.json"
```
processor是已安装的Perfetto Python wrapper绝对路径，当前normalizer内部用python3调用，并有固定app layer query，T0.4必须确认目标包匹配。normalize本身只归一化，原脚本acceptance=NOT_RUN保持，新工具必须另验证全scenario/活动门。源span不足以覆盖input/list场景，需native输入活动窗口，不能强造source span。

iOS受控工具：
```bash
xcrun xctrace list templates
xcrun xctrace record --template "Animation Hitches" --device "$MOBILE_DEVICE" --attach "$MOBILE_PROCESS" --time-limit 30s --output "$MOBILE_RUN_ROOT/hitches.trace"
xcrun xctrace export --input "$MOBILE_RUN_ROOT/hitches.trace" --toc --output "$MOBILE_RUN_ROOT/hitches-toc.xml"
```
`MOBILE_PROCESS`是manifest确认的已运行目标进程名/PID；模板必须在当前Xcode真实存在。若Animation Hitches/实际呈现事件不可导出，由T0.4指定确切可用模板并修订合同，缺条件NOT_RUN，不以模拟器/宿主窗口/CADisplayLink代签。持续Metal/GPU/内存用已校准Instruments工具另收据；命令存在不等于trace具有正确范围。

原生功能既有命令（只未来确认设备和本地/BOE目标后）：
```bash
node frontend/scripts/run-native-acceptance.mjs --device "$MOBILE_DEVICE" --flow "$PWD/frontend/.maestro/remediation-safety.yaml" --output "$MOBILE_RUN_ROOT/safety-input"
```
既有runner的自动结果dataMode固定为controlled-job-fixture-real-api，T0.4新索引必须交叉核实际环境/Job，不能仅信标签。run-ios-acceptance会构建/安装测试，run-home-card-frames绑定模拟器并操作JS版本，禁止在本轮调用，不当通用真机命令。

### 9.3 场景输入表
动作至少每轮10s有效活动，不靠idle凑，三轮完整重复；below names与48task计划collect参数一致。局部task以其测试输入为主，综合task扩全表。

| scenario | 动作/数据和必要证据 |
| --- | --- |
| provenance/contract/motion-ledger/tool-calibration | T0.1–T0.4工具回归+源hash；不声称产品运行通过 |
| baseline | 全下列场景before、cold/warm、各三轮、20min基线 |
| safety | 双账号迟到401、Job取消恢复/旧event、幂等、受控交付/支付、返回键盘 |
| navigation-click/navigation-stack/navigation-live/navigation-capture/navigation-integration | 冷/未ready/capture失败点击，全部route push/back/深链，25/50%中断/反向/双击，input/scroll并行 |
| auxiliary-accessibility | 注册/恢复/设置/隐私/额度，320–430、大字/键盘、VoiceOver/TalkBack、未设计状态 |
| material-circle/text-header/background-login/ordinary-shells/material-focus/login-common-integration | 圆壳、Text基线、alpha/DPR背景、Nav active/disabled；焦点移动文字/彩条；100字符原生输入 |
| motion-control | 设置代表正反/中断、source spring/overshoot、JS负载并行动画 |
| home-identity/home-cards/home-cloud-avatar/home-backdrop/home-integration | 四卡50次切换/五z、词云/头像/长用户名、scroll/最新帖子更新/动态材质、八frame、20min |
| store-carousel/store-ranking | 搜索/空/错、收藏busy、三rear/snap、真实分页、长榜单锚点 |
| community-rail/community-feed/market-rendering/market-integration | 异高双向拖动/斜向意图、长正文/分页、头像/reaction四态、失效封面、公开详情返回 |
| chat-conversation/mibo-states/chat-input-draft/workspace-integration | 真实长消息/阅读锚点、键盘中文输入粘贴、flush失败、11源态/真实Job取消恢复、交付返回 |
| product-folder/library-notifications | 产品两态/preview/反向/scroll-to、库两kind/不可用/通知长页 |
| font-startup/image-decode/design-runtime/bundle-startup/focus-polling/resource-lifecycle | 冷暖首交互/罕用字、图片错误换图/DPR、实际包图、focus/epoch/401、20min借用字节/GPU |
| native-decision/native-probe | 一个残余候选同scope三轮RN/替代A-B，动态光学/a11y及资源 |
| full-design/full-performance/full-stability/final-integration | 全26/98/17，三类真机三轮，全业务保护/20min/五前后台/明确重启，完整回归 |

源对照fixture和压力假数据只能用于布局/压力归因，收据必须dataMode明确；真实功能和真实Job另跑，不以1000合成行伪业务完成。

## 10. 阶段集成与最终签字

每阶段六任务后执行（未来、本地已装依赖、不升级/安装）：
```bash
npm --workspace frontend test
npm --workspace frontend run typecheck
npm --workspace frontend run test:e2e:mobile
npm --workspace frontend run visual:compare:mobile
git diff --check
```
现mobile Playwright启动本地9199/8086 fixture/Web，标Web/fixture证据，且忽略mobile-complete-motion；不能代native全动效。不得updateSnapshots。旧source属性报告按已有records归一，旧严格失败留原范围；新平台结果独立gate。

每阶段受影响native源/公共组件需要受控内嵌JS包后跑该stage场景collect/五维verify；没有重建正确包就NOT_RUN，不拿旧安装包当新代码。阶段6还要同已授权包图/bundle对照；未来仅包图分析可用：
```bash
npm --workspace frontend exec -- expo export --platform android --output-dir dist-remediation-android
npm --workspace frontend exec -- expo export --platform ios --output-dir dist-remediation-ios
```
export不是APK/IPA构建或真机性能。实际原生Release构建/签名/安装必须另授权，在不覆盖WIP的执行工作区使用现有平台脚本/配置，工具缺依赖记录NOT_RUN，不自动安装。所有任务计划collect不会替工程师隐式构建。

最终签字须T7.3设计、T7.4真机性能、T7.5功能/稳定独立结果与T7.6整合；`release_ready=false`直到真实交付/外部平台门与人工批准成立。本规划不授权上线/流量/生产配置。未来分发：内部受控小范围灰度→同平台真机/安全回归→人工扩面；每关键卡点等待，不自动发布。回退检查只审已记录commit/interface逆依赖，不在当前dirty树演练破坏操作。

## 11. 文档交付自查

- 8阶段×6任务=48，任务唯一目标、Files/前置/实现/保真/禁止范围/命令/环境/回退/提交/输出接口逐项具备。
- 21审计编号（P0五、P1十二、P2四）全承接；主责任与消费者分开，不重复造公共架构。
- 26正式frame、98源tuple及五event类别、全部16route文件/17实际行为已列；source确认与runtime验收分别列。
- 依赖仅向前；T1.3 route adapter不重复T3.1公共motion；T3.2 WIP身份接续不重复T3.5捕获需求；T5.3 flush不重复T6.5缓存；T5.4数值化不重复T6.6资源。
- WIP只标部分实现/未验收，不将标记或测试文件存在当完成；历史PASS/FAIL及NOT_RUN不改。
- 新工具均标未来创建接口，旧脚本模拟器/normalizer边界明确；缺工具/设备/包条件有拒绝与NOT_RUN规则。
- 本轮不运行产品单测/E2E/构建/原生采样；仅文档结构/链接/范围/依赖与产品源不变静态自查。

## 12. 阶段 7 实施交接（2026-11-23）

上文是 `9784408` 的原始规划快照，历史状态描述不作为当前源码/运行结果。当前状态以 [进度](mobile-remediation-progress.md) 和 [T7.6 综合交接](mobile-remediation-final-results.md) 为准。T7.1–T7.6 已提交可独立审阅的离线结果；原生决策、跨平台设计、真机性能、真实业务功能与稳定性均未完成运行签字。`release_ready=false`。

按综合交接补齐审批、匹配包和设备与真实收据，再获明确阶段出口指令后执行 §10。未进行合并、分发或生产操作。
