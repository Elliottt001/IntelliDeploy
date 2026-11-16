# 移动端原生渲染性能修复设计

日期：2026-11-16
状态：设计已由用户分段确认，等待用户审核书面 spec 后进入实施计划阶段。

## 1. 目标

修复 Expo/React Native 原生客户端中的三个性能问题，同时保持当前视觉实现不变：

1. 首页约 11 个 `LiveGlassBackdrop` 各自持续以 30 FPS 执行视图截图。
2. 截图发布后，`NativeFigmaScene` 在 React render/useMemo 路径同步执行 CPU Raster Skia 重绘。
3. 部分源路由点击等待整页或共享节点截图完成后才执行真实导航。

本次“视觉不变”以修改前的当前实现为基线，不借机修复已有 Figma 差异。静态状态、玻璃输入、几何、字体、颜色、mask、clip、blend、z-order，以及动画从 `t=0` 到 `t=100%` 的完整时间序列都必须保持。

## 2. 已确认验收口径

- 保持当前视觉，不扩大为修复历史 `10 PASS / 16 FAIL` 像素差异。
- 动画全过程一致，不只比较起点和终点。
- 不关闭玻璃、NOISE、阴影或源动效，不降低截图分辨率，不减少动画帧，不改变 duration/easing。
- 使用 Apple `iPhone 18 Pro / iOS 27.0` 模拟器建立修改前后的原生基线。
- Android APK继续构建和自动化验证；没有 Android 真机时，Android 真机性能与逐帧视觉必须报告为 `NOT_RUN`。
- 不用 iOS 模拟器结果冒充 Android 真机证据。

## 3. 范围

### 3.1 包含

- 原生玻璃前序层的截图调度、依赖关系、generation 和资源所有权。
- 原生 Figma/Skia 场景的静态编译与动态背景合成边界。
- 页面与共享节点 presentation 的预生成、缓存和路由消费。
- 源动画、滚动、手势、布局和内容提交对截图失效的明确合同。
- 修改前后视觉、时间序列、资源和性能回归测试。
- 仅为上述能力所需的前端诊断与测试夹具。

### 3.2 不包含

- 字体体积、APK 体积、R8、resource shrink 或启动字体加载优化。
- 后端、数据库、API、共享 DTO、计费、鉴权或部署改动。
- 原始 Figma 数据、26 状态 manifest、已有 pixel mask 或阈值变更。
- 历史视觉差异修复、页面重新设计或新交互。
- 生产发布、线上配置、流量或环境操作。

## 4. 现状与根因

### 4.1 独立轮询截图

每个 `LiveGlassBackdrop.native.tsx` 都创建自己的 RAF 循环，并在前台以 `1000 / 30` 的间隔调用 `makeImageFromView`。首页由页面背景、Footer、主体、4 个有序卡片前序层和 4 个卡片控制前序层组成，约有 11 个互不共享调度的截图器。

single-flight 只约束单个实例，不能合并不同实例在同一帧的工作，也不能在静止页面停止轮询。

### 4.2 React render 中同步 Raster 合成

`NativeFigmaScene.native.tsx` 把 `layers` 作为 `useMemo` 依赖，并在 memo 计算中同步调用 `renderNativeGroupScene`。该路径会创建 Raster Surface、生成快照、执行模糊/阴影/Shader，以及为 NOISE 分配字节数组并逐像素计算。

截图图片更新会改变 context 中的 `layers`，从而触发相关场景重新合成。JS 线程被同步计算占用时，React 提交、触摸回调、滚动和导航都会延迟。

### 4.3 点击后现场截图

`SourceRouteTransition` 在 `navigate` 内执行整页或共享节点截图，只有 Promise 完成后才调用真实路由 callback。截图压力越高，点击到导航之间的不可控等待越长。

## 5. 选定架构

采用“按需采样图 + 编译场景 + presentation 缓存”。不采用集中式永久轮询，也不把整页重写成单个 Skia Canvas。

### 5.1 `BackdropCaptureCoordinator`

全局协调原生玻璃前序层的注册、依赖、失效、采样和图片生命周期。同一页面树只存在一个调度 RAF；没有 dirty 节点或 continuous lease 时不运行 RAF。

概念接口：

```ts
type CaptureNodeState = 'clean' | 'dirty' | 'capturing' | 'disposed';

type CaptureNode = {
  id: string;
  generation: number;
  dependencies: readonly string[];
  layoutRevision: number;
  contentRevision: number;
  image: SkImage | null;
  state: CaptureNodeState;
};

type CaptureInvalidationReason =
  | 'content'
  | 'layout'
  | 'motion'
  | 'scroll'
  | 'gesture'
  | 'viewport'
  | 'app-state';
```

协调器按依赖拓扑顺序采样。后序玻璃看到的仍是源绘制顺序中已经完成的前序内容；当前 optics 和前景不能进入自己的 capture root。

### 5.2 `CompiledNativeScene`

把当前原生场景处理拆为两部分：

- 静态编译：几何、Path、mask、clip、gradient、NOISE 纹理、阴影图、Shader 和不依赖背景的 SkPicture/资源。
- 动态合成：只消费新的前序 `SkImage`、布局矩阵和已有编译资源。

动态图片通过 SharedValue/Skia native render path 更新。React 负责注册、布局和源参数变化；React render/useMemo 不得调用 `Surface.Make`、逐像素 NOISE 或完整 `renderNativeGroupScene`。

当前 `renderNativeGroupScene` 在迁移期保留为测试 oracle。新实现必须在相同输入下与其输出一致，达到门禁后生产消费者才切换。

### 5.3 `PresentationCache`

保存页面根和 SMART_ANIMATE 共享节点最近一次已提交的 presentation：

```ts
type PresentationKey = {
  route: string;
  nodeKey: string;
  generation: number;
  viewportWidth: number;
  viewportHeight: number;
  dpr: number;
  layoutRevision: number;
  contentRevision: number;
};
```

缓存条目同时保存 `SkImage` 和实际 measured bounds。条目只能被匹配相同 route、generation、viewport、DPR 和 revision 的转场消费。

## 6. 失效合同

### 6.1 React 内容与布局

- 前序内容完成 React 提交后递增该 capture boundary 的 `contentRevision`。
- `onLayout` 尺寸或位置变化递增 `layoutRevision`。
- 当前节点失效后，只传播到依赖它的后序节点。
- 一帧中的重复提交合并为同一 revision 的一次采样。

### 6.2 源动画

- `useSourceMotion` 开始时为受影响 capture boundary 申请 continuous lease。
- lease 存续期间，协调器沿用当前 30 FPS 采样时间轴。
- 完成、取消、反向替换、进入后台或卸载时释放 lease。
- 动画进度、duration、easing 和当前 `useNativeDriver=false` 行为不在本次改变。

### 6.3 滚动与手势

- `onScroll`、拖动和按压状态变化只失效实际受影响的节点。
- 惯性滚动期间按事件更新；滚动结束后停止持续采样。
- 页面滚动不能使相对内容没有变化的局部卡片前序层重新采样；只更新坐标或实际依赖滚动结果的节点。

### 6.4 全局环境

viewport、Safe Area、DPR、字体布局或 AppState 变化递增 generation。旧 generation 的异步结果无论成功或失败都只能释放，不能发布。

## 7. 采样调度

协调器只在下列条件之一成立时请求下一帧：

- 存在 dirty 节点。
- 至少一个 continuous lease 仍有效。
- 有待安全释放的上一帧资源。

每帧必须满足：

- 单节点最多采样一次。
- 同一 revision 不重复采样。
- 不相关节点不因全局 context identity 变化而重算。
- capture 仍是 single-flight；busy 期间的新失效合并到下一次更新。
- 后序节点在所依赖的本帧前序图片可用后再合成。

页面稳定后，RAF、截图和动态合成均停止。

## 8. 路由时序

可执行源转场的页面在布局已提交且可交互时，已经缓存页面根与需要的共享节点 presentation。

点击时：

1. 原子 retain 当前匹配的缓存条目。
2. 同一 JS turn 执行现有真实路由 callback。
3. incoming 页面提交后，继续使用现有 `SourceMotion`、`sourceRouteOffsets`、duration 和 easing。
4. 转场结束、取消、替换、进入后台或卸载后释放冻结条目。

稳态点击路径不得调用 `makeImageFromView`。缓存缺失、过期或 key 不匹配是程序错误，必须在测试中失败并记录诊断；不允许静默改为无动画、不同动画或点击后现场截图。

瞬时 pressed 状态不覆盖最后一个稳定 presentation。路由使用当前实现截图所对应的 released/stable 状态。时间序列比较从 transition `t=0` 开始；消除的是点击前不可控等待，不修改源动画自身时间轴。

## 9. 视觉不变量

以下数据和算法不允许因性能修复改变：

- Figma source node/effect 数据和 source evidence hash。
- GLASS/NOISE raw 参数及可见性。
- Shader 源码、光学模型、颜色和 alpha 处理。
- DPR、矩阵、Path、mask、clip、blend、opacity 和源绘制顺序。
- 文字内容、字体、字号、行高、字重和 baseline。
- 源动画起止属性、duration、easing、方向和层级。
- reduced-motion、取消、反向、快速替换和 AppState 语义。

不允许通过以下方式获得性能收益：

- 关闭或简化效果。
- 降低截图尺寸、DPR 或帧率。
- 使用固定页面图片替代实时内容。
- 扩大 pixel mask 或放宽比较阈值。
- 改变页面业务数据或交互语义。

## 10. 资源所有权与失败处理

- `SkImage` 在发布后由协调器持有，消费者 retain 后拥有明确引用。
- 新图片被消费者接管后，旧图片才能释放。
- Shader、Picture、Surface 和临时图片在替换、取消、后台和卸载后必须归零或回到有界缓存数量。
- 迟到结果、旧 generation 和已取消任务产生的图片立即释放。
- 捕获失败、空图片、尺寸异常或 Shader 编译失败保持当前错误语义，不伪造成功画面。
- 诊断只记录节点 ID、route、generation、revision、尺寸、耗时和阶段，不记录用户文字、截图像素、Token 或业务敏感数据。
- 测试环境可以并行使用旧 oracle 和新实现；生产包不得同时运行两套渲染路径。

## 11. 修改前基线

实施代码前，使用未修改的当前实现收集基线：

- git commit/diff 指纹。
- iPhone 18 Pro 模拟器 UDID、iOS runtime、viewport 和 DPR。
- 字体、Figma source、资源和 evidence hash。
- 26 状态 source acceptance 记录。
- 页面静态截图和原生 component fixture 输出。
- 动画 `0%、25%、50%、75%、100%`、反向、取消和快速替换帧。
- 10 秒静止窗口、动画窗口和路由点击窗口中的 capture/composition/RAF/资源指标。

动态账号数据、时间和系统状态栏只使用已有授权 mask；不增加新 mask。

## 12. 测试策略

所有实现按 TDD 执行：先写能复现当前多调度、同步 render 和点击等待的失败测试，再实施最小修复。

### 12.1 调度单元测试

- 多节点同帧失效只各采样一次。
- 依赖顺序稳定，循环依赖直接失败。
- clean 且无 lease 时不请求 RAF。
- busy 期间多次失效合并到下一帧。
- generation 变化拒绝旧结果并释放资源。
- 局部节点变化不使无关节点变 dirty。

### 12.2 原生场景一致性

- 旧 oracle 与新编译场景对同一输入输出完全相同 RGBA 字节。
- 覆盖 GLASS、NOISE、阴影、blur、gradient、mask、clip、blend、嵌套 group 和多个前序层。
- 覆盖 DPR、滚动坐标、尺寸变化和动态文本/颜色输入。
- 资源创建/释放计数在重复帧后保持有界并最终归零。

### 12.3 路由测试

- 稳态点击不调用 `makeImageFromView`。
- 路由 callback 在同一 JS turn 执行。
- 缓存 key/revision 不匹配时明确失败。
- outgoing 整页和 shared-node bounds 使用点击前的稳定 presentation。
- completion、cancel、rapid replacement、AppState 和 unmount 释放快照。

### 12.4 视觉与时间序列

- 纯 Skia fixture 使用 RGBA 字节相等。
- 26 状态重新收集，source 字段和覆盖数量不得减少。
- 原生页面在同一模拟器和数据下做修改前后截图比较。
- 动画固定采样 `0%、25%、50%、75%、100%`，并覆盖反向、取消和快速替换。
- 比较 pixels、bounds、opacity、z-order、duration 和 easing；不得修改已有 mask 或阈值。

### 12.5 完整回归

- frontend unit。
- frontend typecheck。
- 原生 component fixture。
- 移动 E2E 与现有 source/motion/glass suites。
- 26 状态 acceptance。
- iOS export/build 和模拟器运行。
- Android APK build、Manifest/bundle/ABI 静态检查。

## 13. 性能门禁

- 页面稳定 10 秒后：`makeImageFromView = 0`、动态 Skia composition = 0、协调器 RAF = 0。
- 单节点单帧最多采样一次。
- 无依赖节点不因其它区域变化重采样。
- 稳态路由点击：`makeImageFromView = 0`，callback 同一 JS turn 执行。
- 活跃动画保持修改前 30 FPS 采样时间轴，实际发布频率不得低于修改前基线。
- React render/useMemo 不执行 `Surface.Make`、`renderNativeGroupScene` 或逐像素 NOISE。
- 替换、取消、后台和卸载后临时资源计数归零，长期缓存保持明确上限。

这些指标首先证明架构行为。模拟器耗时数据只用于修改前后同机比较，不宣称等价于 Android 真机性能。

## 14. 交付边界

实施完成时必须分别报告：

- 当前视觉基线是否保持。
- 动画完整时间序列是否保持。
- 三个性能问题的结构性指标是否通过。
- iOS 模拟器原生验证结果。
- Android 构建与自动化验证结果。
- Android 真机视觉/性能为 `NOT_RUN` 的剩余风险。

不得仅凭测试、export 或 build 成功宣称 APK 真机问题已完全验证。
