# 移动端前端：Figma 一致性与性能架构审计

日期：2026-11-20。性质：探索与审计，**没有实施整改，没有修改产品代码**。

## 1. 结论

当前实现存在多处与成熟移动 App 实践相反的选择：把设计稿中用于描述外观的复杂节点树带进运行时，把许多动效放在 JavaScript 上逐帧计算，把原生 UI 线程用于递归 CPU 光栅合成，并用整页/多节点截图是否完成来限制部分交互。问题遍及公共组件和根布局，不能只靠调整玻璃强度解决。

用户反馈是：安卓真机任何滑动、点击都很卡；本机 Device Hub 的 iPhone 模拟器也一样。源码确认的上述成本与该症状一致，但本轮没有对用户真机采集新 trace，**不能给出各瓶颈占比，也不宣称已经证明唯一根因或实现“不卡顿”**。

推荐保留 React Native 业务前端，先更换公共呈现方式：平台导航和滚动、UI 线程属性动画、静态装饰素材、原生文本、有限区域的原生材质或 GPU 效果。Swift/Kotlin 应优先用于确有需要的原生组件；目前没有证据要求整个 App 重写。将原有截图、节点与光学 oracle 保留为设计审计工具，不继续要求产品在每次交互中重演 Figma 的绘制流程。

目标是：**外观、内容层级、交互状态和动效体验对齐 Figma；每个平台采用适合它的实现；性能通过真机测量。** 使用系统模糊不是自动等于原稿，也不能直接把所有卡片替换为系统默认样式。

## 2. 审计范围与版本

- 仓库：`/Users/bytedance/Projects/my/byte-intelli`。
- 初始 commit：`48ec6333b0b454233100ea3b34bff1353c0547b4`，分支 `main`；初始存在大量未提交移动端 WIP。审计对象包括已提交代码和当时未提交实现，不只看 Git diff。
- 设计包：`/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221`。
- `document.kiwi.json` SHA-256：`378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e`。
- 原始 `.fig` SHA-256：`5951997a694f1da0a343029dfec889b81ea377e098eb94f0e4b9d61f589e949a`。
- 扫描 `frontend/app、screens、components、features、services、theme、design` 中 182 个源码/数据文件。根布局与全部 16 个路由文件均入范围；动态 library 路由包含收藏、最近使用两种行为。
- 核对全部 26 个正式源 frame、98 条提取动效。直接读取原始节点消息和内部组件状态；视觉抽查六类页面的原始 PNG。没有对 26 个页面做本轮真机逐像素复验。
- 检查了现有原生截图补丁、Skia/Animated/Reanimated 实现、网络和草稿/轮询、历史性能/视觉结果与验收工具。
- 未对独立的 `web/` Next.js 产品做全面审计。Expo 入口中共享引入的 Web 组件仅检查移动包耦合，不将桌面网页问题计成手机帧耗时。

本轮观察到另一个正在进行的首页 WIP：`backdropCaptureCoordinator.ts`、`capturePublication.ts` 等文件在审计中变化。因此判断按下列源码路径、初始快照与记录时间界定；正在开发的补丁不视为已经集成或通过验收。没有切换分支、提交、构建、安装、启动或部署 App。

基础快照与统计在 [审计数据目录](../../../artifacts/audits/mobile-platform-performance-2026-11-20/baseline.json)。具体探索顺序和限制见 [探索记录](2026-11-20-mobile-platform-performance-exploration.md)。

## 3. 什么叫“视觉语义一致、平台实现不同”

### 必须保留

- Figma 的品牌形状、图标轮廓、主色/渐变方向、透明感、圆角、内容层级、遮挡关系、布局节奏和交互目标。
- 开合、切页、拖动、按压的方向、先后次序、开始/结束状态与主要中间形态。
- 动效时长、缓动趋势、弹性感、快速反向/中断的连续性。不能为了跑分擅自缩短时长、删动画或把所有动效改成 reduced motion。
- 原生输入、可读文字、正确命中区域、屏幕适配、安全区、键盘、无障碍和真实业务数据。

### 可以换实现、需视觉复核

- 把静态噪声、柔光、复合阴影和装饰合成到局部透明素材；原生仍独立呈现文字和按钮。
- 用原生文本展示普通标题和正文；品牌字标等固定装饰允许保留矢量或导出素材。
- 普通玻璃采用原生材质加品牌 tint、描边和高光；焦点区域保留有限的定制折射。
- 将节点/路径逐帧变形改为变换、透明度、裁切或少量必要路径插值，保留看得见的形态变化。
- iOS 和 Android 分别配置原生导航/材质/手势，不强制同一离屏实现。个别定制转场可以仍采用 UI 线程组件。

需要明确限制：静态玻璃 PNG 无法真实折射变化中的背景；缩放整张含文字的卡片会拉伸文字；系统 Liquid Glass 的形态也不等于 Figma GLASS。对有辨识度的区别，必须做设计对照，必要时保留局部定制渲染，而不是用“语义一致”豁免视觉质量。

## 4. 最高优先级发现

以下 P0 指应首先调查/整改的范围，不代表已量化单项耗时。

### P0-1：公共动效走 JS，树/路径与 React 提交参与每一帧

证据：[`useSourceMotion.ts:147`](../../../frontend/components/mobile/useSourceMotion.ts#L147) 的 `Animated.timing` 明确 `useNativeDriver: false`。`useSourceTreeMotion.ts:15`、`SourceAnimatedControl.tsx:32` 在 progress listener 中调用递归插值并 `setState`；`sourceControlInterpolation.ts` 对路径字符串做正则数字替换、匹配后代、复制 paint/effect/mask 数据。

该钩子覆盖首页词云/头像/开合、公共按压控件、广场横移、产品文件夹、Mibo 状态及自定义路由。不是只有玻璃用它。当前扫描没有找到产品路径中的 `useAnimatedStyle` 或 `useAnimatedProps` 调用；存在 Reanimated shared value/controller，不等于所有动画已经迁到 UI 线程。

**实际小基准**：首页词云两端各有 27 个节点、138 条几何路径，序列化状态约 661,511 bytes。Mac 上运行 120 次中间态的“树插值＋JSON 序列化”，p50 8.93 ms、p95 11.58 ms、max 12.77 ms。此数字不含 React、Yoga、native 传输、截图、绘制，也不是手机 FPS。它证明这种表示有不可忽略的计算成本，但不能当成用户真机的耗时。

建议：静态资源和路径预处理一次；动效通过 UI 线程上的少量数值驱动。普通 transform/opacity 用现有 Reanimated；简单可原生驱动的 Animated 路径可以单独启用 native driver。不能只将统一钩子的 `false` 改成 `true`：它还驱动 height 等不兼容属性及 JS listener。曲线应预计算或做成纯 worklet 函数；复杂 morph 仅保留必要的可见层。

### P0-2：公共 native renderer 在 UI worklet 上做 CPU Raster 离屏合成

调用链：`FigmaTree.native/FigmaGeometry.native/SourceGlassSurface.native` → `NativeFigmaScene.native` → `nativeSceneController.native.ts:101` 的 `runOnUI(composeOnUI)` → `composeCompiledNativeScene` → `renderNativeGroupScene`。

关键实现：[`nativeGroupScene.ts:73`](../../../frontend/components/mobile/glass/nativeGroupScene.ts#L73) 为各组建立同尺寸 `Skia.Surface.Make(W,H)`；本机安装的 Skia `JsiSkSurfaceFactory.h:29` 明确是 `SkSurfaces::Raster`。`paintNode` 对子组递归生成表面和图像，合并前序画面；玻璃还有 blur、shader、merge，NOISE 用 CPU 循环生成像素。

因此“用了 Skia/Canvas，所以都在手机 GPU 上”在这里不成立。公共路径是 **CPU 光栅计算占用 UI worklet，再由 Canvas 显示结果**。UI 线程拥堵可以影响原生滚动，JS 动画拥堵则额外影响点击逻辑和视觉反馈；两者叠加更符合用户的全局症状。

`compileNativeGroupScene` 目前主要包装节点数据，并没有把所有静态路径预编译成一次可复用的渲染程序。非玻璃缓存键仍包含整棵节点树、画布尺寸和 world matrix；动效改变它们时可能生成大量不同条目。

还有一条普通页面更新也能触发此工作的路径：`SourceGlassSurface.native.tsx` 在 render 中直接调用 `sourceShellNode(...)`，后者每次新建 geometry/children 对象；`NativeFigmaScene` 的 program 又依赖 node identity。即使按钮外观未变，父组件的普通状态更新也可能重新安排 shell 合成。需要稳定静态源对象和更新边界，而非只限制动画次数。

建议：普通 UI 回到原生 View/Text/Gradient；静态插画使用图片或简单 SVG；必要定制绘图让原生 Canvas 的渲染线程持有稳定几何，只更新参数。不是将当前 Raster 代码原样搬到 Swift/Kotlin，也不能随意把 `Make` 换成 `MakeOffscreen`：共享 GPU 上下文、线程和资源归属必须正确。

### P0-3：整页/共享节点截图 readiness 与用户交互耦合

证据：[`SourceRouteTransition.tsx:29`](../../../frontend/components/mobile/SourceRouteTransition.tsx#L29) 的 layout effect 在 route、nodeRevision、viewport 变化后清空当前 key、`setPresentationReady(false)`，随后并发测量/捕获 root 和全部注册共享节点；只有全部成功才变为 ready。失败分支没有明确的降级导航结果。

`CircleAction.tsx` 的 `SourceRouteAction` 将 `!ready` 转成 disabled；首页 Mibo 和部分头像也依赖该标志。不是每一个按钮都被全局禁用，但这一门槛影响多处导航操作，容易表现为等很久、按了没有反应。

`SourceRouteTransition.tsx:73` 再把每帧进度写回 React state，通过 SharedRouteContext 传播到 SourceRouteNode；切页本身仍使用 JS 属性更新。根 Stack 在 `_layout.tsx` 中 `animation: 'none'`，放弃了已有 native-stack 转场。

建议：导航与触摸逻辑立即响应，不等待为了装饰而做的截图。常规页面使用原生 Stack；定制 shared transition 限定参与元素，以 layout/transform 和 UI 线程动画驱动。截图失败时有明确降级；不丢失返回栈、表单、账号隔离，也不让昂贵 readiness 成为业务操作门槛。

### P0-4：首页背景捕获图过深，滚动持续使下游失效

证据：`OrderedHomeCards.native.tsx` 按 paint order 递归嵌套 `OrderedCardCapture/LiveGlassBackdrop`；`HomeMotionBackdrop.native.tsx` 的 footer 依赖内容层、四卡和四 control。`LiveGlassBackdrop.native.tsx` 每次发布刷新图像、revision、诊断与层数组；各 `NativeFigmaScene` 对新 layers 测量位置并重新合成。

`MobileHome.tsx:318` 附近既在 `onScroll` 每 16 ms 内容失效，又对滚动持有 continuous lease。capture coordinator 自身有 30 Hz 合并调度，**不能推断所有 invalidation 都实际截图**；但依赖传播、多组截图与 UI 呈现更新确实构成昂贵路径。

这条路径要求“背景/前一张卡片/本卡内容/箭头/下一卡/footer”逐层重新生成光学输入。它属于绘图软件式流程，常规 App 没必要用十多层 RN 截图实现四张功能卡。

建议：固定卡片宿主，区分静态装饰、动态业务内容与必要背景采样；常规卡片用已设计好的材质和局部纹理，不捕获所有前序卡片。只有确实可见的动态折射区域保留有限背景输入。采样区域/分辨率/频率改变必须重新做视觉验证，不能用 stale backdrop 的 60 FPS 冒充动态玻璃流畅。

### P0-5：首页 paint 顺序改变会重建卡片，动效/局部状态丢失

`OrderedHomeCards.native.tsx` 将展开卡排到最后，并改变递归父级结构。React key 仅保证同一父级子集合中的身份，无法保留跨父级移位的实例。现有独立 RED 和 `2026-11-20-home-card-identity-design.md` 已确认局部状态丢失、挂载次数增加。

这是实际行为缺陷，会制造动画突然重置及重复初始化，不只是潜在性能风险。审计时有新 coordinator/publication WIP，但当时页面递归结构仍在，不能把新辅助函数视为已修复。

建议：固定四卡实例和原生宿主，绘制 zIndex 与布局位置分离。保留展开卡遮挡语义与命中，不通过固定错误 paint order、复制隐藏卡或上提计数伪装“没有 remount”。

## 5. 其他跨页面发现

| 编号 | 代码确认的事实 | 影响与建议 |
| --- | --- | --- |
| P1-1 | `SourceGlassSurface.native.tsx` 对已收录 shell 普遍返回 NativeFigmaScene，且 `sourceSurfacePaintStyle` 清空原背景/border/shadow | CircleAction、GlassCard、BottomNav、ChatComposer 等普通控件被自定义合成接管。按用途选择平台材质/渐变，不能仅删除 SourceGlassSurface，否则可能出现透明/缺边的 UI。 |
| P1-2 | `FigmaText.tsx` 按每个字形生成 Path，普通标签也在使用；品牌/固定插画和普通文字未清晰区分 | 增加原生节点、路径成本；字形 path 不自动支持系统字体缩放、选择、文字语义。普通正文/标签采用原生 Text，固定字标允许素材/矢量，字体差异需对照验证。 |
| P1-3 | `MobileBackdrop.tsx` 对静态氛围图使用 SVG GaussianBlur，filter 区域为 300%；MiboComposition 还重复使用氛围层 | 静态装饰本可预合成，避免每页 runtime 复合模糊。原生 filter 的实际支持需确认；被支持/忽略都不能仅凭 XML 存在判断。 |
| P1-4 | `MiboStage` 动画使用 left/top/width/height 插值，并在必要时保留 previous composition | 可能重复布局、重采样大图、叠加旧新内容；优先稳定图像尺寸+transform/opacity，保留正确中间形态和中断连续性。不能把已有图像角色误判成实时 3D 模型。 |
| P1-5 | 广场 rail 是 JS PanResponder，松手后触发二选一目标动画；position listener 每帧 setState，部分值仅用于 dataSet | 手势与 JS 负载耦合，拖动跟手需验证。用原生横向滚动/snap 或 UI 线程手势；保留图稿的不同高度卡片组合及末态，不能擅自改成等高普通列表。 |
| P1-6 | 广场正文、榜单、产品库、通知、对话历史多处 `ScrollView + map`；加载更多后累积挂载 | 数据量增加时布局/内存/重绘增长。可增长业务列表使用 FlatList/SectionList 等虚拟化，固定四卡不需要强行改虚拟列表。避免同方向嵌套，长文/输入状态不能因回收丢失。 |
| P1-7 | 商店 PublicationCarousel 已用 FlatList/getItemLayout，native 不逐 scroll 修改选择；但 renderItem 与回调未稳定、filteredItems.map 每次构建新模型，背后还挂两张 rear card | 已有正确基础，保留轮播布局。优先减少与输入/收藏/选择无关的重复渲染，不需要从零换框架。 |
| P1-8 | 根 `useFonts(mobileFontAssets)` 等待八份字体；这八份源文件合计 74,040,534 bytes，约 70.6 MiB；字体目录全部约 207 MiB | 首屏加载和安装资源值得优化。70.6 MiB 是文件大小，不是已测峰值内存；207 MiB 也不是全量都会随包加载。去除确无引用权重、按需加载/合法子集，保留授权与中英文形态。 |
| P1-9 | sourceControlMotionEvidence 约 2.09 MB、homeRenderEvidence 约 1.26 MB，包含深层路径/rawPaint/rawPayload；NativeFigmaScene 多处 JSON.stringify 当依赖/cache key | 使用工具数据作 runtime schema，增加对象、序列化和初始资源成本。离线存全来源，运行时只导入必要 geometry/asset id/数值 token；稳定 identity 和数值 revision 代替整树序列化。 |
| P1-10 | iOS 截图补丁 drawViewHierarchy(afterScreenUpdates:YES)→UIImage→CGImage→像素数据→Raster SkImage；Android 递归 view 截图与 SurfaceView PixelCopy 路径 | 截图涉及平台 UI/同步、读回/复制。不要把此兼容路径当常规 UI 基础设施。Android 的最多 5 秒 latch 是存在的条件路径，不能声称用户每次点击都等待 5 秒。 |
| P1-11 | 草稿每个字符调用 saveDraft；workspaceStorage 用一个全局 promise 队列串行读/UUID/写 | 输入时存在不必要 I/O 和队列，不能直接证明它是全局滚动根因。可合并连续输入，退出/提交前 flush，保留幂等 operationId、最新内容和账号隔离。 |
| P1-12 | 产品/收藏/通知等 focus 时清数据和重读；AppDetail 每个有效 job poll 还读完整 detail；通知有最多 100 个 detail、并发 4 的上限 | 可能造成加载跳变/额外重绘。保留已有取消、前后台暂停、epoch 防旧响应、认证与退避，只更新有变化的区域；不能为快而跳过真实任务事件或跨账号复用缓存。 |
| P2-1 | HomeScreen 静态引入 Web 营销组件及图片，Platform 分支只控制渲染 | 推荐 `.native/.web` 入口分离。实际 bundle 收录/压缩尺寸仍需 bundle 证据，不能将静态 import 等同全部组件每帧执行。 |
| P2-2 | 原生滤镜“不支持”日志被 LogBox.ignoreLogs 屏蔽；App 配置仅 light | 抑制警告不会提高性能或补齐视觉。需要逐项平台 fallback；字体缩放/Reduce Transparency/省电/高刷新率仍需验收，已有 Reduce Motion 要保留。 |
| P2-3 | shader 按每段曲线 24 次细分产生 edge 测试，按光学参数和 paths 编译；部分缓存/资源按条目数而非字节管理 | 圆角/胶囊可用更简单的场函数；复杂形状预计算 field/geometry，变化用 uniforms。需实际 GPU profile 才能判定这一项比 Raster/截图更重要。 |
| P2-4 | nativeSceneController 的 diagnostic resource 字段返回 0/0/0；底层 finish 指标也不代表全部持续图像/cache 存活 | 不能据此认证无泄漏；shader/path/SkImage/SkSurface 的 retained 生命周期、GPU/CPU 内存需实际验证。部分辅助模块存在释放遗漏候选，但未跑长期资源 trace，不写成已证明泄漏。 |

## 6. 逐页面整改方向

这是探索建议，不是已经批准或执行的改造计划。

| 页面/范围 | 当前重点问题 | 推荐实现与必须保留的设计 |
| --- | --- | --- |
| 根布局/常规切页 | 禁用 native-stack 动画、截图 readiness、共享 Context 每帧更新 | 原生导航为基础；需要定制时 UI 线程驱动少量 shared elements，保留方向、节奏与返回栈。 |
| 登录 | 静态 hero/字标/氛围图仍走复杂矢量/模糊，受控输入带动页面 render | 按素材层缓存装饰；TextInput 保持原生和立即响应。保留猫、渐变字标、输入/隐私区域及键盘/大字体适配。 |
| 首页常态与各展开态 | 重建卡片、词云大树、capture graph、z 遮挡、动效 height | 稳定四宿主；前景内容与材质分离；少量属性驱动开合。词云只更新必要字词/整体态，不逐帧插值所有字形。保留交叠与目标触摸区。 |
| 商店与轮播 | 公共控件 Raster、复合卡片、模型/回调不稳定 | 保留现有 FlatList 基础；稳定 item、原生 snap，独立轻量操作栏。保留三层叠卡及封面比例。 |
| 榜单 | 同方向嵌套 ScrollView+map，分页累积 | 单个虚拟列表容纳 header/rows/footer。仍按真实更新时间排序，不能伪造热度、评分或计数。 |
| Chatbot/Mibo 11 源态 | UI/JS 重合成、图像尺寸动画、完整对话重绘、草稿每键 I/O | Mibo 已有图片可复用；用 transform/opacity、局部视图更新，长对话虚拟化，原生输入及键盘时序。真实 Job 事件决定业务状态。 |
| 产品开合 | 新 GPU Canvas 有局部改善；仍每帧 JS setPresentation/重建参数 | 保留文件夹轮廓、前后挡板、preview 顺序与开合节奏；固定路径、UI 数值动画。焦点文件夹可保留定制 GPU 光学。 |
| 收藏/最近使用 | 与产品共用 scene，focus 时重置、增长列表 map | 原生列表+稳定 folder header，按账号缓存与刷新，保留恢复/分页和可用性标签。 |
| 广场两个 rail 态 | JS 手势、多个 complex avatar/shell、嵌套文字滚动、下方全正文 map | 原生横向滚动/手势保留卡片组合；Avatar 导出或简单属性动画；正文虚拟化。保留互动目标，未实现的点赞/评论不能生成假功能。 |
| 应用详情/管理面板 | Mibo+长会话+完整 detail 轮询刷新 | 业务状态与展示动画分开更新；文本/输入/管理组件保持原生。保留取消、恢复、交付、分享、账号隔离。 |
| 注册/设置/恢复/隐私/额度/通知/公开详情 | 许多是普通原生控件，但共用 AppBackground/GlassCard/CircleAction 的重合成 | 轻量共享底图/平台材质；通知和可增长记录用列表。缺正式 Figma 设计的页面维持 VISUAL_PENDING，不杜撰“已与原稿一致”。 |

### 26 个正式源状态的核对记录

下表为原始 frame 后代清单，包含隐藏后代；效果统计仅统计各节点声明为可见的 effect，不展开外部/内部组件继承。因此**节点数和 effect 数不等于屏幕实时绘制数量或实际耗时**。全部详细统计在 `artifacts/audits/mobile-platform-performance-2026-11-20/source-frames.json`。

| 家族 | Frame ID | 原始节点数 | 核对重点 |
| --- | --- | ---: | --- |
| 登录 | 119:76618 | 112 | 静态 hero/模糊字标、输入与键盘 |
| 首页 | 270:26263 | 295 | 默认词云、四卡、footer |
| 首页 | 188:16287 | 200 | 源变体中的头像/氛围/组件继承 |
| 首页 | 188:16759 | 203 | 源变体中的头像/氛围/组件继承 |
| 首页 | 266:21147 | 295 | 默认/交互态与 route shared 元素 |
| 首页 | 268:22904 | 295 | 开合态的高度、变换和 z 顺序 |
| 首页 | 268:23238 | 295 | 开合态的高度、变换和 z 顺序 |
| 首页 | 268:23572 | 295 | 开合态的高度、变换和 z 顺序 |
| 首页 | 268:23906 | 295 | 开合态的高度、变换和 z 顺序 |
| 商店 | 270:26597 | 180 | 轮播叠卡、搜索/操作栏 |
| 商店 | 825:6804 | 296 | 榜单/更多卡片、正文与滚动 |
| Mibo | 845:3479 | 45 | 初始状态、角色和 composer |
| Mibo | 846:3544 | 45 | 起始动作、角色转场 |
| Mibo | 849:3608 | 70 | 任务态，由实际业务事件驱动 |
| Mibo | 849:3705 | 70 | 任务态，由实际业务事件驱动 |
| Mibo | 849:3794 | 70 | 任务态，由实际业务事件驱动 |
| Mibo | 849:3883 | 70 | 任务态，由实际业务事件驱动 |
| Mibo | 849:3972 | 70 | 任务态，由实际业务事件驱动 |
| Mibo | 852:4061 | 70 | 任务态，由实际业务事件驱动 |
| Mibo | 852:4150 | 95 | 回复/长内容与角色区关系 |
| Mibo | 852:4242 | 80 | 回复/长内容与角色区关系 |
| Mibo | 852:4391 | 100 | 回复/长内容与角色区关系 |
| 产品 | 168:6299 | 31 | 收起文件夹、前后挡板和标语 |
| 产品 | 380:147 | 31 | 展开形态、预览排列与反向 |
| 广场 | 168:6358 | 218 | rail 初态、不同尺寸卡片 |
| 广场 | 825:6452 | 221 | rail 末态、拖动、indicator |

## 7. Figma 特效的实现选择

| 内容 | 首选 | 保留精细定制的条件 |
| --- | --- | --- |
| 静态柔光/噪声/复合阴影/装饰字标 | 提前合成到局部带 alpha 的素材；简单图形用 native/SVG | 背景确实需要实时变化或形状明显 morph |
| 普通按钮/输入栏/导航材质 | 原生控件，平台 Blur/Material，加品牌 tint/边线/高光 | 系统材质显著偏离品牌且无法校准 |
| 重复列表卡片 | 轻量材质、静态纹理、单层阴影；业务文字与图像独立 | 焦点卡的真实背景折射有明确设计价值 |
| 焦点产品文件夹/首页局部主视觉 | 少量固定 geometry 的 Canvas 或原生组件，UI/render 线程参数动画 | 正式设计对照需要曲面/折射，并通过目标真机性能预算 |
| 大量卡片叠加折射/色散 | 不作为默认产品实现 | 实测证明最差目标设备仍稳定达标，且额外效果值得成本 |

平台差异：

- iOS 16–25 优先原生 Blur/Material；支持新 API 的 iOS 可以评估 Liquid Glass，但它不是 Figma 的同一 shader，依然需要校准。
- Expo 有 `expo-glass-effect` 原生 wrapper，官方说明 iOS 26+ 才可用，其他平台退为 View；当前项目未安装。无需为了接入系统玻璃直接重写整页 Swift。应选择与本项目 SDK 55 兼容的版本，不安装本次检索到的 latest SDK 58 包。
- Android API 31+ `RenderEffect` 可以模糊 View/RenderNode 的内容，**不会自动模糊任意后方兄弟视图**。背景材质需使用正确的背景目标/原生库或定制渲染；旧系统要有明确 fallback。Compose 的 blur 同样不能视为现成任意 backdrop blur。
- Apple 官方文档和 CNN 的官方分享均提醒限制同时可见的玻璃效果，尤其滚动/频繁更新区域。平台原生也不是无限成本或自动不卡顿。

## 8. React Native、原生组件、双原生前端的选择

| 路线 | 适用范围 | 本项目判断 |
| --- | --- | --- |
| 优化现有 RN：native-stack、列表、文本、UI 线程动画、资源预合成 | 常规业务 UI 与当前多数页面 | **优先**。现有客户端已用原生 TextInput/ScrollView/FlatList，也安装了 Reanimated；问题是呈现策略，而非“React只能慢”。 |
| RN 保留业务层，Swift/Kotlin 提供局部原生组件 | 平台材质、特殊 folder/hero、少数复杂转场/手势 | **第二选择**。在 profile 明确显示某一边界仍昂贵时使用。组件边界传静态资源和数值参数，避免每帧传节点树。 |
| iOS SwiftUI/UIKit + Android Kotlin Compose/Views 两套完整前端 | 团队愿意长期维护两套 UI，或优化后仍无法满足关键产品指标 | **尚无必要性证据**。须重做认证、导航、表单、草稿、任务状态、支付/分享/生命周期及无障碍；原生同样会被整页截图/巨型路径/过度重组拖慢。 |

不以某框架品牌作性能保证。SwiftUI/Compose 可以做出相同品牌设计，但同样需要限制 body/recomposition 范围、重用资源、避免主线程阻塞和过度离屏。对本项目，先拆掉不必要的 runtime Figma 绘图流程比“换语言”更直接。

## 9. 已有性能结果的真实边界

- 2026-11-16 的 PASS 包含 30 个 fixture 关键帧、idle work=0、capture cadence 改善。`compare-native-render-baselines.mjs:44` 只要求 active capture cadence 不低于 before（1.8 FPS），after 约 3.86 FPS。**这是截图发布频率，绝不是屏幕稳定 60 FPS。**
- 本轮读取的产品三轮报告是 Android **模拟器** `emulator-5580` 上同 APK 的 JS 版本对照：before 7.08/7.56/8.33 FPS，after 58.04/58.24/58.87 FPS。实际呈现来自 Perfetto/SurfaceFlinger，但运行依赖开发 JS bundle，且只覆盖产品文件夹。它是有价值的局部证据，不是用户真机 Release 性能。
- iPhone 18 Pro / iOS 27.0 / UDID `5B9D3B60-8D3A-4A29-810A-445B00CBF19F` 是 `simctl` 确认的模拟器。旧记录自身也将 iOS 实际呈现帧列为 NOT_RUN，不能用 Device Hub 宿主窗口 FPS 代签。
- 当前 adb 只列出 `emulator-5580`，本轮没有连接用户所说的安卓真机；型号未知。没有启动/录制模拟器或更换其正在运行的版本。
- 原始 source 属性报告 26 frame 总体仍 INCOMPLETE；渐变 139 PASS/0 FAIL/73 INCOMPLETE，路径位置 193 FAIL、2874 INCOMPLETE。历史严格原稿比较 2 PASS/24 FAIL，由既有文档记录，非本轮新跑。
- 在本轮没有新运行完整 E2E、构建或像素比较。源码/节点审计完成不等于画面和帧率验收完成。

## 10. 后续应怎样验收“与 Figma 一致 + 不卡顿”

先绑定实际代码/资源 hash、build、加载 bundle、设备与输入序列。Dev 性能用于定位，不用于最终签字；主要验收使用内嵌 JS 的 Release/profile 构建，记录温度/省电/刷新率与测试数据量，禁止并行重型构建污染比较。

### 视觉与动效

- 26 正式状态按五个宽度 320/360/375/390/430pt 复核；另测目标安卓实际 dp/字体缩放。源 frame 覆盖不因实现改变而减少。
- 用真实业务数据的布局/空/错误/长内容场景验证；源对照夹具只证明设计，不伪装产品数据。
- 关键动作在 0/25/50/75/100% 取样，同时看连续录屏、快速反向、中断、第二次点击、滑动/键盘并行和返回栈。
- 形状、布局、文字和命中区域单独验收；平台材质差异用局部视觉对照与明确的设计判断，不用一个放宽全屏阈值掩盖所有变化。
- 历史严格原稿/旧 renderer fixture 结果原样保留；新平台实现建立单独的验收边界，不能将历史 FAIL 改写为 PASS。

### 性能

- 用户安卓真机是首个必要目标；再选中端 Android、较老且在支持范围内的 iPhone 真机。模拟器辅助定位，无法替代这三类。
- 首页开合/词云/滚动、普通切页、商店轮播/搜索、榜单长列表、广场横纵混合滑动、产品开合、Mibo 状态/输入/长会话、通知、恢复/设置分别采集，不能用产品 PASS 代签全部。
- 实际呈现/FrameTiming/Android frame overrun/iOS hitches 与触摸到视觉反馈分别测；区分 JS、UI、render thread 和 GPU，不用 RAF 或截图回调作为 FPS。
- 原有 60Hz 门槛（≥55 FPS、p95≤33.4ms、max<100ms、每轮活动覆盖≥10秒）可以保留为最低回归线，**不足以完整定义“不卡顿”**。还应按实际刷新率看 missed deadline/overrun、停顿分布、输入反馈延迟和主观连续体验。120Hz 单帧预算约 8.3ms，60Hz 为 16.7ms；统计目标需与设备刷新率绑定。
- 建议按每场景重复至少三轮、真实活动段与长列表压力段分别测；20分钟操作后检查发热、内存是否稳定、前后台/页面退出资源是否回落。
- idle 后无持续无效捕获/动画；真实内容变化仍应正确更新。通过冻结画面、抹掉动画或缩减有效活动段取得的“高 FPS”无效。

### 不可因性能优化破坏的行为

认证/账号隔离、迟到401保护、真实 Job 事件、取消/恢复/前后台轮询、草稿和幂等、支付/交付安全、实际错误及未实现项、无障碍、原生返回与键盘。它们需要独立功能回归，而不是为了跑分快捷绕过。

## 11. 建议优先顺序

1. 先确立新验收原则，并把旧计划的逐像素/不许预合成限制作为历史契约保存。当前用户明确要求按平台实践探索新实现，不能让旧 oracle 成为继续用 CPU Raster 的理由。
2. 去除业务交互对全量截图 readiness 的依赖；常规导航恢复原生实现。
3. 公共动画迁移为 UI 线程的有限属性；固定首页实例，区分几何/静态装饰/动态文本。
4. 普通 shell、头像/词云、背景、字标改用轻量的平台组件或预处理资源；保留焦点定制效果。
5. 长列表、输入、更新/存储范围与首屏资源优化。
6. 在以上每步做设计和真机对照。只有仍然阻塞的明确组件才评估 Swift/Kotlin，不先开双原生全量重写。

上述是决策建议。本轮没有把它改写成已执行计划，没有修改旧阈值、渲染器或页面。

## 12. 官方实践依据

- [React Native Performance Overview](https://reactnative.dev/docs/performance)：native-stack 转场独立于 JS 动画；原生 ScrollView 自己滚动；开发模式性能不能代表 Release；图像尺寸动画应优先 transform。
- [Reanimated 4 Performance](https://docs.swmansion.com/react-native-reanimated/docs/guides/performance/)：优先非布局属性、限制同时动画组件；UI 线程同样可能因过多工作拥堵。实验性 feature flags 不是本轮建议的直接修补。
- [Apple Applying Liquid Glass to custom views](https://developer.apple.com/documentation/swiftui/applying-liquid-glass-to-custom-views)：限制同时可见效果与 container 数量，系统效果也要做性能优化。
- [Apple Liquid Glass showcase: CNN](https://developer.apple.com/videos/play/meet-with-apple/256/)：在官方分享中明确将效果限制在 Tab Bar/Toolbar 等顶层区域，避免高频列表/动画区域过度使用。
- [Expo GlassEffect](https://docs.expo.dev/versions/latest/sdk/glass-effect/)：原生 iOS wrapper、iOS 26+ 与可用性判断；当前官方 latest 与本仓库 SDK 不同，不能直接套版本。
- [Expo BlurView](https://docs.expo.dev/versions/v55.0.0/sdk/blur-view/) 与 [SDK 55 blur 改进说明](https://expo.dev/changelog/sdk-55-beta)：背景目标和 Android 版本边界。该页本轮直连发生 TLS 超时；此条依据检索到的官方摘要，具体集成时须重读对应版本全文。
- [Android custom drawing/RenderEffect](https://developer.android.com/develop/ui/views/layout/custom-views/custom-drawing)：API 31+ 在 View/RenderNode 上施加 effect，并明确设备能力差异。
- [Android Macrobenchmark](https://developer.android.com/topic/performance/benchmarking/macrobenchmark-overview)：以真实启动/滑动等操作评估性能，而不只测单个绘图函数。
