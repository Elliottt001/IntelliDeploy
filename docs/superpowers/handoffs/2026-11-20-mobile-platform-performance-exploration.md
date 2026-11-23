# 前端性能审计：探索过程与证据索引

日期：2026-11-20。对应 [完整审计报告](2026-11-20-mobile-platform-performance-audit.md)。

## 1. 任务与操作边界

用户要求对照完整 Figma 设计包，排查现有前端是否符合成熟 App 实践，同时保持视觉、动效一致并避免卡顿；允许探索 Swift/Kotlin 替代路线。随后明确“等一下！不改代码！只探索！”，最后授权把结论和探索过程写入文档。

本次没有修改 `frontend/`、后端、客户端契约或依赖，没有提交/切分支/安装/启动 App、迁移数据、改变测试阈值或部署。用户明确只探索后，停止新增审计文件；用户随后要求写文档，才新增本文件和完整报告。

在用户发出只探索提醒之前，已写入 `artifacts/audits/mobile-platform-performance-2026-11-20/` 的四个辅助文件：

| 文件 | 内容 |
| --- | --- |
| baseline.json | commit、Git 未提交状态、源文件/设计包哈希；1,039 个相关源码/数据文件快照，范围比本轮产品扫描更宽 |
| inspect.cjs | 只读扫描与本地纯计算基准；输出仅写在该审计目录，不执行 App |
| inventory.json | 182 个前端源码/设计数据文件的路径、大小、hash、静态模式/行号/import、源状态、字体及基准 |
| source-frames.json | 26 个正式 Figma frame 的原始节点/效果/几何清单 |

上述文件均为审计产物，未修改产品源文件。仓库当前忽略新增 docs/artifacts，文档和产物仍存在本地、可按链接读取；本轮没有修改 `.gitignore`。

## 2. 探索步骤

### 步骤 A：先确认真实 checkout 与历史约束

读取仓库 `CLAUDE.md`，使用 `git status --short --branch`、近期 `git log`，不从上一轮对话推断当前版本。初始 head 为 `48ec6333b0b454233100ea3b34bff1353c0547b4`，`main` 领先已知远端 59 commit，并有渲染/测试 WIP。

快速检索项目 memory 仅用于识别旧 Figma 合同、完整源包路径和历史证据边界；实际结论来自本轮源码/文件/命令。没有沿用旧 worktree 实现规则去切换当前 checkout。

使用 `systematic-debugging` 先追源码和证据，再提出整改；使用 `figma-download-and-extract` 的节点/组件资料解释规则，未重新导出或改动设计包；使用 `ponytail` 比较平台能力与自定义 renderer；架构探索遵循 `brainstorming`，未进入实现或把提案标为批准。

### 步骤 B：锁定 Figma 源包和正式状态

读取 `design-data/pages.json`、`frames.csv`、完整 `document.kiwi.json`，计算原 `.fig` 与 Kiwi 文件 SHA-256，对照仓库 `mobileEvidence.ts` 的 26 个正式 frame。

源包含“移动端UI”页的 6,995 个节点，以及 Internal Only Canvas 的组件/变量定义；全包其他页面不是本轮所有正式屏幕。按正式 frame 后代遍历，生成源节点、声明的 effect、字形/几何计数。计数包括隐藏后代，不将设计包数量当运行时节点数量。

读取运行时 `sourceControlMotionEvidence` 与插值代码；确认提取动效 `sourceMotions` 共 98 条。没有把“存在 98 条源记录”说成“98 条产品动画都通过了真机验收”。

直接看过原始 PNG：登录 `page-01`、首页 `page-02`、商店 `page-03`、Mibo `page-46`、产品 `page-56`、广场 `page-59`。用于确认品牌形态与视觉层级；没有以六张抽查宣称完成 26 张逐像素对比。

### 步骤 C：从根组件向下追公共路径

读取 `app/_layout.tsx` 的 auth/bootstrap/font/Stack/capture provider，追踪 `SourceRouteTransition` 的 register、revision、截图、ready、navigate 和 progress Context。

对照 `sourceRouteShared`、`sourceRouteSnapshot.native`、`presentationCache` 和 CircleAction/SourceAvatarMotion：

1. root 与共享节点需要截图/测量；
2. 某些导航控件等待全量 ready；
3. 失败不建立明确的 fallback ready；
4. 实际转场每帧 setProgress 与 Context 发布；
5. native-stack 自身动画被关闭。

同时检查已有“同 JS turn 调用导航”的旧测试语义：它只证明 cache 已 ready 时回调不再临时截图，不能证明画面 ready 很快、native transition 不丢帧或按钮不受等待影响。

### 步骤 D：查所有动效的执行线程与数据表示

检查 `useSourceMotion`、`useSourceTreeMotion`、`SourceAnimatedControl`、`sourceControlInterpolation`、ProductFolder、MiboStage、DiscoveryCard/rail 和 HomeArtwork。

静态扫描关键统计：

- 公共产品钩子一处 `useNativeDriver: false`；它被多种产品动效复用。
- 六处 progress listener 模式，其中包括公共值追踪和逐帧 setState；不能将六处都等同每帧重建整树。
- 产品源码扫描没有 `useAnimatedStyle/useAnimatedProps` 调用。
- 两处 `useNativeDriver: true` 属于 Web HeroSection，不能代表移动交互已经原生驱动。
- controller 有 `runOnUI`，但里面执行什么仍需追踪，不能仅凭函数名标为“优化完成”。

追踪到节点树中包含完整路径、mask、effect 和 raw metadata；词云一态 27 节点、138 条几何路径，序列化约 646 KiB。

### 步骤 E：本地纯计算基准

在审计辅助脚本中转译并调用当前真实 `interpolateSourceControl`，20 次预热后对三个状态对各取 120 次非端点插值，加一次 JSON serialization；没有修改实现或 mock 插值函数。

| 状态对 | p50 | p95 | max | 范围 |
| --- | ---: | ---: | ---: | --- |
| settings 248:20538→248:20537 | 0.148ms | 0.247ms | 0.311ms | Mac、纯 JS 插值+序列化 |
| reaction 228:19794→228:19791 | 0.017ms | 0.041ms | 0.112ms | 同上 |
| cloud 270:26318→188:16981 | 8.926ms | 11.581ms | 12.771ms | 同上 |

只确认数据结构和纯计算成本。**不是渲染帧率、不是用户手机耗时，也没有包含 UI/GPU/布局。** 序列化是诊断组合成本，真实每帧的具体调用次数需 native profile；不能把本表直接换算成掉帧百分比。

### 步骤 F：追 native 绘制与截图

读取 `FigmaTree.native`、`FigmaGeometry.native`、`NativeFigmaScene.native`、`compiledNativeScene.native`、`nativeSceneController.native`、`nativeGroupScene`、`sourceShellNode`、`nativeGlassShader`、`sourcePathSegments`、`nativeFrameResources`。

核对本机安装的 Skia 工厂源码 `node_modules/@shopify/react-native-skia/cpp/api/JsiSkSurfaceFactory.h`，确认 `Surface.Make` 对应 Raster，未修改 node_modules。由此纠正“公共 Skia 都是 GPU 渲染”的假设。

继续读取 `IOSViewScreenshotService.mm`、Android `ViewScreenshotService.java` 与 config plugin：iOS 的 UIKit 截图、afterScreenUpdates、CGImage 数据复制、Raster image；Android 递归视图绘制、clip、SurfaceView PixelCopy/latch。记录它们是条件性昂贵路径，不夸大成所有操作都会执行最坏等待。

读取 HomeFooter/HomeControl/OrderedHomeCards 和 capture coordinator：链式依赖与 invalidation 合并、连续 lease、图像发布、Context 更新、下游测量/合成。确认 capture 调度有合并与 idle/后台处理，不能说实现“每一帧必截图”或“后台始终占用”。

### 步骤 G：逐类页面与数据更新核对

- 首页：key 与递归父级变化、四卡、cloud、头像、onScroll/lease、footer。
- 商店/榜单：FlatList 与 getItemLayout 已存在；rear 层、模型/回调；榜单同方向 ScrollView/map。
- 广场：JS PanResponder/二端点动画、不同卡片布局、头像、内层正文滚动与下方累计正文。
- 产品/收藏/最近：folder 的 setPresentation、native GPU 新实现、list map、focus 重置与分页。
- Chatbot/应用详情：Mibo 图片/布局动画、composer、键盘、长会话、focus/轮询刷新、草稿存储。
- 登录/注册/设置/恢复/隐私/额度/通知/公开详情：页面自己的原生控件与公共背景/shell 成本分开；保留原有未设计/未验收标识。
- services：有真实 request abort、30秒 deadline、后台暂停/退避/epoch 保护；草稿 per key I/O 的全局串行队列；通知分页上限/并发上限。既记录可优化点，也记录应保留的正确机制。

从现有 TS runtime imports 作静态 native 依赖近似，确认 HomeScreen 同文件引入 Web 页面和资源；这不是 Metro 产物尺寸测量，不作最终包体结论。设计目录全体约 7.96MiB，也包含离线审计数据，不能直接当实际运行包大小。

核对根 `mobileFontAssets` 实际八份 require，源字体合计 70.6MiB；目录全部约 207MiB，明确这两个统计不同，亦不等于字体峰值内存。

### 步骤 H：审查既有性能“PASS”能证明什么

读取：

- `docs/superpowers/handoffs/2026-11-16-native-render-performance-baseline.md`。
- `docs/superpowers/handoffs/2026-11-16-mobile-native-render-performance-acceptance.md`。
- `docs/superpowers/handoffs/2026-11-20-mobile-final-closure-progress.md`，包括末尾补录，避免以中途 RUNNING/PASS 代替最终失败。
- `.superpowers/sdd/2026-11-20-mobile-final/products-current-three-round-comparison.json`。
- `.superpowers/sdd/2026-11-20-mobile-final/source-current-summary.json`。
- `frontend/scripts/compare-native-render-baselines.mjs`，实际发现旧 active cadence 门槛仅要求超过 before 的 1.8 FPS。
- `docs/superpowers/specs/2026-11-20-home-card-identity-design.md`，核对独立 RED、当前身份缺陷及其修复尚未完成的边界。

执行只读命令 `xcrun simctl list devices booted`、`adb devices -l`。本机可见 iPhone 18 Pro 模拟器及 Android emulator-5580；用户安卓真机不在 adb 清单内。没有对设备发送输入、截屏、改变登录状态或清理后台任务。

用户确认真机和模拟器均全局卡顿后，将全局 JS/UI/render 路径列为第一调查对象；没有假设只是低端 GPU，也不把开发版表现直接当 Release 成绩。

### 步骤 I：核对成熟平台实践

读取/检索 RN 官方 performance、Reanimated 4、Apple Liquid Glass/custom views、Apple CNN 分享、Expo 原生 GlassEffect、Android RenderEffect/Macrobenchmark。

RN/Reanimated/Android 相关正文直连成功。Apple custom-view 页面 HTML 依赖客户端渲染，没有直接正文；限制玻璃数量的说明来自官方检索摘要，并辅以 Apple 官方 CNN 分享。Expo GlassEffect 正文直连成功，明确 iOS 26+、native UIVisualEffectView wrapper 和平台 fallback。

Expo BlurView 的对应版本/最新版直连 TLS 超时，未反复请求；报告注明依赖官方检索摘要，具体集成仍需重新核对 SDK55 完整 API。未安装任何包，未把 SDK58 latest 当 SDK55 可用版本。

对照源码后形成三个路线：保留 RN 优化、RN 加局部 Swift/Kotlin、完整双原生。结论是先前两者；没有找到必须全量重写的证据。

## 3. 本轮明确未执行

- 用户安卓型号/SoC/刷新率/温度未知；用户真机本轮未连接或 profile。
- 没有新跑全部页面的原生实际帧 trace、iOS Instruments、Release/performance 包、GPU trace、能耗或20分钟稳定性。
- 没有新跑完整单测/E2E/截图比较；历史 PASS 均附原范围。
- 没有验证系统材质与原 Figma GLASS 已达到新的视觉标准；这还是后续比较任务。
- 没有对任何整改方案做实现性承诺或声称已解决卡顿。

## 4. 并发变化与结论适用性

本轮未启动 subagent。共享 checkout 中仍有其他工作在推进：期间读回发现 `backdropCaptureCoordinator.ts`、`capturePublication.ts` hash 改变，Git 状态又新增首页夹具/测试。

这不是本审计的产品修改。公共 JS 动画、Raster renderer、转场 readiness 和所读页面结构仍有直接代码依据；对于正在变的 coordinator/publication，报告只记录该阶段结构和未完成验证，不给新 WIP 签 PASS。后续实现/性能对照应重新锁定完整 working-tree hash，不能只用 HEAD 识别版本。

## 5. 最终交付与核对

只新增完整报告与本探索记录。交付前对文档执行本地链接/26源frame覆盖/统计一致性检查，核对快照和当前源码变化；没有为文档工作运行产品测试或改动测试参数。

完整报告给出了公共瓶颈、页面矩阵、平台实现选择、React Native/原生迁移边界及后续真机和视觉验收建议。两份文档共同构成本次探索结果，不构成产品已修复或性能已通过的证明。
