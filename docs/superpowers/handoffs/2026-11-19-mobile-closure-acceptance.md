# 2026-11-19 移动端剩余验收续验

本轮闭环了 iOS 真实凭证撤销、两平台迟到旧账号 401、两平台受控交付浏览器回调及返回。完整源属性和完整显示帧性能仍未通过，整体移动端验收保持未闭环。

执行方式为 main、单 agent、Inline Execution。证据根：`.superpowers/sdd/2026-11-19-mobile-closure/`。本轮只使用受保护的本地 `intellideploy_test` 数据库、独立账号和拥有的应用；未启动 Worker、模型生成或生产部署。

## 原生故障与返回

| 检查 | iOS | Android | 证据 |
| --- | --- | --- | --- |
| 真实凭证撤销、重登、返回原 queued job | PASS | 既有 PASS | `ios-revocation/result.json` |
| A 请求挂起，切换 B，释放 A 的真实 401 | PASS | PASS | `ios-late-401-confirmed/runner-result.json`、`android-late-401-ready/runner-result.json` |
| B 的 SecureStore token 保留、B me 正常、B 不出现 A 应用 | PASS | PASS | 同上；两平台各自 `*-late-401-state.json` 的 `upstreamStatus=401` |
| 浏览器真实 callback，返回同一交付任务 | PASS | PASS | `ios-delivery-return/result.json`、`android-delivery-complete/runner-result.json` |

迟到 401 由内部原生测试页调用真实 API、真实原生 HTTP transport 和 SecureStore；未用 mock token 或模拟响应。普通 iOS UI 的早期尝试因设置页返回后丢失预填登录页而失败，失败日志保留于 `ios-late-401/`，实验源码保留于证据根，不能称该普通 UI 流程通过。维护的回归流程为 `frontend/.maestro/mobile-native-session-faults*.yaml`，仅供内部 fixture。

交付夹具监听回环 9208，真实消耗平台一次性登录码、验证 RS256 身份 JWT 的 audience/issuer/user/instance，确认重放返回 409。`delivery-callback-result.json` 记录 exchange=200、replay=409；页面不回显 token/code。Android Chrome 首次初始化导致旧码过期的失败保留，重新从原生发起的新码回调和返回已通过。受控交付记录不是模型生成或生产部署结果。

## 显示帧采集范围

Perfetto 旧配置放在设备临时目录被系统拒绝读取；改用标准输入和 `/data/misc/perfetto-traces` 后取得真实 FrameTimeline。应用 surface slice 的结束时间是 buffer 就绪，归一化工具按 display token 关联 SurfaceFlinger display slice 的呈现结束时间，只接受 Early/On-time/Late Present，排除 dropped/未结束帧并去重。

同一 `emulator-5580`、Android 16/API36、320×640、density160、60Hz、SwiftShader、同一 Debug APK 上采集三轮 before/after 发现流往返。before 是从 `82ce8ef` 重建的历史源码，after 是 `01599f3` 加本轮工作区；原生壳不变。源码、APK、trace 和输入都有 hash/身份记录。第一轮 after 与全量单测重叠的版本单独保留，补跑版本用于对照。


| 轮次 | before 呈现样本 | after 呈现样本 | 完整性能验收 |
| --- | --- | --- | --- |
| 1 | 651 | 652 | NOT_RUN |
| 2 | 649 | 656 | NOT_RUN |
| 3 | 650 | 648 | NOT_RUN |

这些 trace 包含离散手势和自然静止期。原始呈现间隔及整段 cadence 可以用于诊断，不能用整段平均值代替连续源动效 FPS。也未覆盖首页、路由、产品、商店、Chatbot 的全部三轮动作和 0/25/50/75/100% 原动画采图。因此完整显示性能门槛保持 `NOT_RUN`，Task 10/11 和 Android Task 13 Step 4 不勾选。

iOS 当前可连接设备全部是模拟器，已有 Animation Hitches 不支持模拟器的结果及宿主 Metal 表归属限制保留。没有完整的目标应用呈现事件，不计算或捏造 iOS FPS。

## 源属性

新增逐节点属性审计，保留未知 source 字段为缺项，避免白名单遗漏 IMAGE/UV、向量、字形及组件覆盖。源 frameMaskDisabled 与实际 clipsContent 做语义归一化；同一节点的 group 和 path 片段分别计数，多个 path 不再直接判为 group 绑定歧义。effect 复用已有归一化并保留未知 raw 字段。

观测改为正式状态在 375px 时采样，随后才执行动作；每个 viewport 同时保留实际 DOM attributes/style 和 renderer input。输入参数相同不能证明实际呈现或专有光学相同。仍缺完整的唯一节点绑定、层级、适配、字形/字体、paint/effect、动作、数据逐项结论；完整源验收继续 `INCOMPLETE`。

最终审计为 26 帧、4047 节点，103 个节点有 group 输入绑定，完整节点结论为 0 PASS / 0 FAIL / 4047 INCOMPLETE。未观测字段逐节点保留于 `source-property-results-reference/property-audit.json`，分布见 `source-property-gap-summary.json`。布尔操作枚举与 renderer 布尔标记、路径圆角与 clip radius 的表示差异没有伪装成实际像素缺陷，也没有填入源值作为实际值。

原稿严格比较保持 2 PASS / 24 FAIL；MAE≤0.08、changed≤0.03、channelDelta32 和原 mask 保留。两次具体产品基线批准及 hash 不变。

## 后续闭环条件

- 完整源属性：逐项关联缺项清单中的实际节点/片段/祖先变换、有效组件覆盖和真实数据；不能把缺绑定改成 PASS。
- 完整显示性能：记录真实连续动效窗口，完成所有规定场景三轮同设备同构建类型对照及源关键帧；iOS 还需要支持目标应用呈现事件的实际采集条件。

最终测试、六份 trace 计数及属性审计结果由本轮最终 manifest 汇总；任何诊断采集成功均不改变上述验收边界。

## 最终验证与清理

- 前端单测：392 PASS / 3 SKIP；后端受影响验证：8 PASS；TypeScript 检查通过。
- 最新源收集专项：1 个用例通过，内部循环收集 26 正式状态；源汇总仍 INCOMPLETE。
- 原稿严格比较实际重跑：2 PASS / 24 FAIL，退出码 1 为保留差异的真实结果。
- 原生故障与受控返回测试实现提交 `3442a6e`；源属性与呈现事件审计工具提交 `a8032ec`。
- `final-manifest.json` 保存 21 份关键证据 hash。文本凭据扫描为零匹配；私有输入保持0600，证据根0700，截图只保留本地。
- 本轮 API9202、故障代理9206、交付夹具9208 和 Metro8087 已停止；反向端口、设备临时 trace 清理。iOS Debug 偏好恢复，普通应用停止，已有未跟踪构建目录保留。

本 agent 执行 Inline 复核，未称独立审查。普通 UI 迟到 401 尝试的失败和完整源/性能缺口保留，不以底层测试或采集成功替代整项验收。
