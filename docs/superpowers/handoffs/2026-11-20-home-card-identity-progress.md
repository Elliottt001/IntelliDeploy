# 首页卡片重建修复执行进度

执行约束：main、单 agent、Inline Execution。用户已授权实施12个Task，不开subagent。当前为 **执行中 / INCOMPLETE**，不能据本进度标记全部完成。

Spec：`../specs/2026-11-20-home-card-identity-design.md`。
Plan：`../plans/2026-11-20-home-card-identity.md`。
证据根：`.superpowers/sdd/2026-11-20-home-card-identity/`，0700权限；凭证沿用受保护的前轮配置，不复制或公开。

## 当前变更

- 四个卡片固定在同一父级的稳定宿主中，保持原业务槽位、70pt间距、405pt捕获范围和展开层级。绘制顺序与捕获依赖独立更新。
- 新增首页有序前序图和局部结果表，不采样当前卡片或后序卡片，控制层与完整卡片捕获分别管理。
- coordinator支持原位原子更新依赖；候选图先校验，不通过注销重注册或清空有效画面完成更新。
- 捕获图像采用保留/借用/退役协议，已有借用可继续服务异步读者；退出和后台释放首页缓存的前序输入。
- 仅提交感知的首页画面采用Skia已有PictureView提交路径，展示原渲染器输出；默认页面保留Canvas路径。保持Canvas原p3属性，不改源shader/paint/动画参数。
- 待提交的场景和缺少完整有序输入的场景不进入新捕获。真实native视图与异步UI提交分别验证。

## 已取得结果

| 验证 | 实际结果 | 证据 |
| --- | --- | --- |
| 原身份缺陷 | RED：展开后局部值1→0 | `identity-red.log` |
| 修复后身份 | GREEN：250次切换，4挂载、0操作期卸载，局部值保留 | `stable-host-green.log` |
| 真实Scope集成 | 前序层、实例和图像释放验证通过 | `real-scope-integration.log` |
| 后台图像释放 | RED后修复，相关19项PASS | `background-capture-red.log`、`background-capture-green.log` |
| 全前端单测 | 444 PASS / 3 SKIP，81文件 | `units-integrated-current.log`；之后新增后台/调度检查，最终套件需再绑定最新源码 |
| TypeScript | PASS | `typecheck-integrated-current.log`、`background-typecheck.log` |
| 已批准Web首页状态 | 8 PASS | `home-web-regression.log` |
| 全移动Web回归 | 255 PASS，10.6分钟 | `mobile-regression-current.log`；之后只改原生后台/资源链，Web实现未修改 |
| 指定iPhone普通首页 | PASS，665.567秒；四卡展开、进入按钮出现、收起 | `ios-stable-home-pilot/result.json`；之后原生背景/颜色空间变更仍需新版本绑定 |
| iPhone提交夹具 | 一次五种顺序PASS | `ios-fixture-picture-commit/result.json`；夹具只证明可行性，不代签生产视觉 |
| Android普通启动/登录 | PASS，92秒 | `android-normal-launch-pilot/runner-result.json` |
| 原版本回放来源 | 实际bundle与服务器输出、精确首页source-map内容均匹配原快照，stable marker=false | `frames/before/round-1/identity.json` |

捕获测试、单测、夹具、Web截图和原生普通操作不互相代签呈现帧。原稿严格比较2 PASS/24 FAIL、原阈值和已批准截图hash不变。

## 原生诊断中的失败

首次原生夹具确认React layout effect不等于Skia内部渲染树提交；Canvas自身像素可仍为透明。直接PictureView路径后通过一次实际像素检查。

后续“取消额外快照栅栏”的夹具使用同步Metal快照诊断发生崩溃，保存在 `ios-fixture-direct-commit/`；该同步读取发生在夹具，不是生产首页提交代码。诊断已改回异步快照并移到实际根视图捕获之后，完整复验仍待执行，不能忽略或覆盖原FAIL。

Android早期采集失败包括：离屏profile未滚动、隔离目录缺API client dist、隔离NativeWind样式使登录控件不可见、启动就绪前分支/深链触发日志遮罩，以及Maestro设备服务中断。均保存在 `invalid-attempts/` 和独立pilot输出。已补真实滚动、完整依赖、正常启动等待和登录；同一Android设备重启恢复服务，未擦除或更换设备。

## 仍需完成

- 完成原版本三轮before回放；当前首轮启动及来源已验证，预热/采集未结束。没有有效≥10秒实际活动覆盖时保持NOT_RUN，不能生成before帧数值。
- 恢复当前源码Metro8081，完成Android原生夹具、首页操作和原生前后像素/关键帧对照。
- 完成当前版本三轮after实际FrameTimeline，逐轮55FPS、p95≤33.4ms、max<100ms及无数据丢失；残留瓶颈按实际trace定位。
- iPhone20分钟首页稳定性正在执行；Android20分钟未执行。必须包含五轮前后台和一次明确重启，记录真实图像/租约释放，不用RSS代签图像计数。
- 运行绑定最终源码/包的回归与原生构建，审查本次hunk和既有WIP，形成H1–H6矩阵。

当前没有实现commit、MR或发布。NativeFigmaScene、controller和native-tests已有前轮WIP，不能整体暂存提交。开始时源码hash与副本位于 `start-state.json` 和 `before-source/`；当前进程与步骤状态位于 `active-work.json`，续作前核对真实状态。

## 最新验证与安全回退

- 最终安全生产路径是 **raster**。`nativeSceneController.native.ts` 已移除首页GPU启用调用；`ui-gpu`选项仅保留为隔离原生夹具的实验入口，JS执行仍会明确拒绝。
- 安全路径当前全前端单测 **447 PASS / 3 SKIP，83文件**：`units-safe-raster-final.log`；TypeScript PASS：`raster-restored-typecheck.log`；`git diff --check`通过。
- 输入缓存失效已通过独立RED/GREEN定位：原实现把借用后的副本与原始base层引用比较，缓存一直失效。现在保留原始base引用，并验证同卡片发布不改变自己的输入。证据：`input-cache-red.log` / `input-cache-green.log`。
- NOISE局部纹理由原 `evaluateGlassField` 算法生成，按API、尺寸、完整源effect缓存，最多24张/API；源seed变化和逐像素输出保持原规则。缓存通过像素回归，退出时由原缓存清理函数释放。
- 三轮before回放的UI操作、实际bundle、精确首页source-map及源码不变验证通过；全部实际活动呈现覆盖不足10秒，保留NOT_RUN，没有伪造before数值。
- CPU after多轮也保留NOT_RUN；实际窗口内出现749–1150ms间隔，属于尚待消除的停帧，不能通过延长采样或改变窗口筛选获得PASS。
- UI线程GPU离屏原算法夹具 **PASS，15.458秒**，textureBacked=true，DPR3，MAE约0.001183，changedPixelRatio=0，最大channel误差4；精确RGBA不等同没有改成PASS。
- GPU普通首页第一轮真实FrameTimeline **FAIL**：28.7966FPS，p95=179.264ms，max=439.519ms，实际覆盖17.1895秒，driver=0。这是有效失败，不能描述为性能已经达标。
- GPU普通iPhone长期运行 **FAIL，636.311秒**，`GrResourceCache::refAndMakeResourceMRU`崩溃，证据 `ios-home-gpu-stability/`。小夹具PASS没有代签长期稳定。发现后立即停用了生产GPU路径，没有关闭源玻璃、改时长或更新截图基线。
- 原生两次顶部点击的短复验使用官方 `waitForNonExistence` 后PASS，106.334秒。此前nil对象/AX frame等待失败，截图实际已收起；对应错误驱动的FAIL保留。
- 普通iOS20分钟运行在计划的600秒重启后进入登录页，FAIL，684.317秒，保存实际截图。不能把它当新账号隔离或卡片崩溃；最终稳定性需要在新的普通持久登录后计时并完整复跑。

## 当前未闭环的任务

| Task | 状态 | 尚缺证据 |
| --- | --- | --- |
| 1 | 代码/三轮before尝试完成 | before定量数值不可用，按原设计保留NOT_RUN |
| 2–3 | 代码与回归通过 | 最终原生长期资源检查仍属于Task10 |
| 4 | iOS夹具部分通过 | Android夹具、GPU生命周期安全方案完整验证 |
| 5–7 | 身份、前序图、稳定注册实现与回归完成 | 不以这些结果代签实际性能 |
| 8 | Web批准截图及普通iPhone操作通过 | 最新源码的完整原生前后像素与中间帧、Android故障/交互覆盖 |
| 9 | INCOMPLETE | 稳定渲染路径三轮after达到55FPS/p95≤33.4ms/max<100ms |
| 10 | FAIL/NOT_RUN | iOS与Android各20分钟、五后台/一次重启及资源计数完整通过 |
| 11–12 | 仅本地回归/进度交接完成 | 最终受影响原生构建、来源绑定、审查与完整H1–H6验收 |

目前不能说“12个Task全部完成”，也不能说“卡顿已修复”。可以确认的是：React卡片重建与状态丢失的原失败重现已修复；剩余原生帧性能和稳定性仍是实际阻塞，原门槛、源效果和用户批准hash均未修改。
