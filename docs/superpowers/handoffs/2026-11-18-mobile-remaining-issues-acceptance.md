# 移动端剩余问题 Task 9–16 验收与交接

更新：2026-11-19。本轮实施及可执行验证已收尾；整体移动端验收仍未闭环，不能宣称所有移动端问题全部通过。

本轮延续用户批准的 plan，在 main 单 agent Inline Execution 执行；前八项见 [Task 1–8 验收](2026-11-18-mobile-remaining-issues-tasks-1-8-acceptance.md)。短信接入及送达按用户要求排除，手机号登录保留。设备、邮箱及验证码操作由 agent 完成。

## 已修复的问题

- 原生共享提示父容器按源节点使用 66pt 高度；无固定尺寸的源内容使用自然高度，短屏 Mibo 输入和“继续上次应用”可滚动触达。
- Native Stack 保留页面各有捕获作用域；失焦/后台取消帧与 lease、释放图像，拒绝旧 generation/已替换视图的迟到图像与状态更新。
- 普通操作不等待源快照；源导航动作保留 readiness 要求。返回首页退回已有原生导航栈，避免反复压入 Home。
- SceneDelegate 在 React 初始化前转发 Expo Linking 的冷启动 URL/活动。Root 保留受保护 next，并在持久会话读取完成后恢复目标；等待字体和 Stack 挂载后才导航。
- 通知读取改用标准 `signal.aborted` 判断，兼容没有 `throwIfAborted()` 的 Hermes，并继续拒绝取消后的迟到详情。
- 新鲜 CNG 的 App/Pods 最低 iOS 16，由仓库插件保存；保留 source-built React 与 Fabric 截图适配。验收进程使用各自 Metro 缓存，避免清缓存干扰另一构建。

## 视觉批准与回归

用户批准原截图包 SHA-256：`09f331072020472cbdbf4a444478b347e6ffc487a0789335196ee2699a04e462`。

用户随后批准四张加载完成辅助图及包 SHA-256：`69169bf2050f9643d14972150b96a310fa505c6617ddb0b24389d78dd5027b6d`。只更新 community-notes-360/430、library-favorites-360、library-recent-320，其他 41 张辅助图与 26 张正式图沿用原批准。批准记录和四张 baseline 已提交。

产品回归为 26/26 正式图与 45/45 辅助图通过。原稿严格比较独立保留：2 PASS / 24 FAIL；MAE≤0.08、changed≤0.03、channelDelta32 和原设备边缘 mask 均未改变。产品批准不代表原稿完整属性、原生渲染或生产发布验收通过。

源收集产出完整 26 状态诊断，整体 `INCOMPLETE`；可选能力快照未选择为 `NOT_RUN`，没有回填历史文件或冒充真实生成/部署。

## 真实原生证据

iOS 普通应用使用 iPhone 17 / iOS 27.0 / `C472BFF1-AEBB-4463-942C-370C059A046F`；另创建同型号独立模拟器 `F9AA64EB-6806-478F-B2B5-F01D4D40A018` 完成内部光学、旧存储及辅助页验证。内部光学 bundle 为 `cn.elliotttzhang.intellideploy.fixture`，普通应用为 `cn.elliotttzhang.intellideploy`。

Android 使用本轮专用 `intellideploy_mobile_remaining` / emulator-5580 / API36 arm64；宿主 GPU 报错后使用官方 SwiftShader。这些是模拟器结果。

| 实际检查 | iOS | Android | 证据范围 |
| --- | --- | --- | --- |
| 仓库输入重建、安装、启动 | PASS | PASS | source-built React / CNG / linkage |
| 登录、导航、筛选、搜索、产品和隐私返回 | PASS | PASS | XCTest / Maestro 实际触达 |
| 持久与内存会话、匿名详情登录后返回、同任务恢复 | PASS | PASS | 真实 API，受控 QUEUED job，无 Worker |
| 账号 B 无 A 应用/任务，重启清理内存会话、恢复 A | PASS | PASS | 不修改 ownership/JWT/grant 规则 |
| 旧 AsyncStorage → 普通产品启动 → SecureStore 检查 | PASS | PASS | 同一原生 sandbox 三步证据，不以单测代替 |
| 系统大字号、隐私底部、恢复输入/键盘可达 | PASS | PASS | iOS 两档、Android 1.3/1.6，已恢复字号 |
| 通知已读、收藏/最近空态 | PASS | PASS | 通知原生兼容缺陷修复后操作 |
| 系统公开分享取消 | PASS | PASS | 不选择联系人、不发送，不显示成功提示 |
| 最终启动导航修复后的 20 分钟 | PASS | PASS | 五次后台与一次进程重启 |
| 登录失效后回原受控任务 | PASS | PASS | iOS 续验使用本轮真实 auth_version 撤销、重登并恢复原 queued job；Android 既有结果保留 |
| 迟到旧账号 401 | PASS | PASS | 内部原生测试页，真实 HTTP 401、SecureStore 新会话保留和 B 应用隔离；普通 iOS UI 尝试的失败保留 |
| 受控交付浏览器回调并返回同任务 | PASS | PASS | Safari / Chrome、真实一次性身份交换 200、重放 409、原生返回同一受控交付任务 |

原生 UI 读取/触达验证不等于实际听取 VoiceOver/TalkBack 音频。失败截图、原始原因和后续修复均保留在本轮证据目录。

## 性能与资源边界

iOS Animation Hitches 明确不支持当前模拟器；Metal 显示表属于宿主显示，目标 app 的 presented handler 为零。旧 Android 探测的 FrameTimeline 为零；续验修正 Perfetto 配置读取方式后已取得应用关联的真实呈现事件。旧 SurfaceFlinger actualPresentTime 三次采样分别 0/20/30 事件，未达到连续 10 秒，且 buffer fence 不证明 compositor 变换帧完整性。续验三轮 Debug 发现流往返 trace 的实际范围和限制见 [续验交接](2026-11-19-mobile-closure-acceptance.md)。完整场景、连续动效窗口和两平台显示性能门槛仍保留 `NOT_RUN`。

独立内部光学包实际采集 6 场景 × 5 进度，共 30 图；31 次捕获吞吐约 2.2287 次/秒。静态 10 秒新增 capture/composition/RAF 均为 0。该结果仅验证内部光学/静态行为；不是显示 FPS，也不是普通产品全部场景三轮 before/after 验收。原先被系统确认框遮挡的失败采集单独保留。

初次 Android 稳定性失败保留：284 秒，PSS 665754→841211→1016965 KiB。修复后 20 分钟完成，后续最终导航版本再次复测。已通过一轮 1237 秒 / 22 轮 / 5 次后台 / 1 次重启；PSS 首次549619、峰值989739、末次828181 KiB，重启后回落但仍有增长，不能称完全无泄漏。iOS 最新版本循环1334秒、7轮、5次后台与一次重启通过，XCTest用例总计1456秒；Android最新启动导航版本循环1225秒、25轮、5次后台和一次重启通过。iOS晚段RSS只覆盖相应采样窗口，未称全程物理内存分析。

## 恢复与受控真实投递

Mailpit 1.34.0 固定 digest，仅回环 18025/19125；必须 STARTTLS，验证本轮 CA 并保留系统根证书，私钥0600。真实收件、重置204、旧 JWT401、旧密码401、新密码200、验证码 replay400、用户/额度数量不变均通过。另一个受控账号真实等待61秒重发，旧码400、新码成功。未配置真实 API503、收件器拒绝503及 challenge 回滚也有实际结果。

密码与验证码不进入 CLI/bundle/公共证据；验证码仅在内存，凭据仅0600文件与子进程环境。XCTest 输入整行脱敏。结论为“受控本地 SMTP/TLS 真实收发”；互联网/生产投递为 `NOT_RUN`，SMS 为 `EXCLUDED`。

## 最终检查及交接矩阵

源码实施提交：`bbae91f`（启动路由/字体挂载、Hermes通知、Metro缓存隔离及辅助原生流程）；此前`83d1453`提交测量与自动化、`54dc2eb`提交四张具体批准图。完整日志和SHA-256目录见本轮 `final-manifest.json`，包含28份证据文件及17份关键源码hash。

| 最终验证 | 结果 | 范围 |
| --- | --- | --- |
| 完整移动专项 | 255 PASS | 正式26图、辅助45图、交互和源状态诊断 |
| 前端单测 | 387 PASS / 3 SKIP | 68文件，跳过项未升级为通过 |
| 前端类型检查 | PASS | 当前源码 |
| 后端契约和真实TLS | 58 PASS | 统一认证、恢复、帖子及受控环境/SMTP |
| 共享API client | 12 PASS | 请求与DTO契约 |
| 完整源动效专项 | 8 PASS | fixture配置，与业务配置分开 |
| 三平台导出 | PASS | 不是原生安装/使用的替代证据 |
| 原生使用、存储和稳定性 | 上表 | 真实API+受控QUEUED数据；没有Worker/模型/实际部署 |

通知读取缺陷、持久冷启动路由竞态均有失败复现、共享修复及后续原生通过结果。Mibo连续性回归固定时钟并等待源时长与最后一个RAF，连续三轮6/6通过；曲线、原阈值与产品动效未改变。

| A编号 | 实施/本地验证 | 设备/视觉/投递 | 剩余边界 |
| --- | --- | --- | --- |
| A1 | 确认缺陷修复、26新证据 | 产品26 PASS且具体批准 | 原稿2 PASS/24 FAIL，完整属性INCOMPLETE |
| A2 | 辅助适配和共享容器PASS | 45图及原生字号/键盘/触达PASS | 未声称读屏音频或所有物理设备 |
| A3 | 真实状态映射和DTO PASS | 原生受控QUEUED/任务恢复PASS | 真实生成部署独立NOT_RUN |
| A4 | 批准/hash/回归门禁PASS | 26+45产品回归PASS | 原稿比较独立 |
| A5 | 可移植26状态诊断PASS | 源汇总INCOMPLETE | 可选能力快照未选择NOT_RUN |
| A6 | iOS构建/修复/自动化PASS | 主要操作、存储、账号隔离、分享和20分钟PASS | iOS撤销/迟到旧账号401及完整交付返回未全执行 |
| A7 | Android构建/修复/自动化PASS | 操作、真实撤销重登、存储、分享和20分钟PASS | 迟到旧账号401、完整交付返回未全执行 |
| A8 | 捕获/资源修复和测量工具PASS | 内部30图/10秒idle、两平台20分钟PASS | 三轮同设备显示帧before/after NOT_RUN；资源仍有增长 |
| A9 | 兼容来源/源码CNG/linkage PASS | 双平台重建/安装启动PASS | 不以建议补丁号触发升级 |
| A10 | 页面/服务约束PASS | 本地SMTP/TLS真实恢复PASS | SMS EXCLUDED；生产投递NOT_RUN |
| A11 | 本轮矩阵/原报告入口同步 | 日志/hash/边界记录 | release_ready=false |

本轮API9202/9204、Metro8087/8088和专用Mailpit已停止；专用Android AVD已关闭，字体恢复1.0、Gboard手写设置删除以恢复原null；iOS原设备恢复large字体，新建独立模拟器关闭。保留已有用户服务、原设计包与原五个未跟踪原生输出。私密凭据和日志只在本轮受限目录，不提交；本轮邮件CA/服务器私钥已移除，独立模拟器的临时Metro地址已恢复；测试库最终契约检查会按现有fixture清理测试数据，重跑原生时须新建run目录并重新prepare，不能复用旧账号状态。

完整证据目录：`.superpowers/sdd/2026-11-18-mobile-remaining-issues/tasks-9-16/`。整体 `mobile_acceptance_complete=false`，平台 `release_ready=false`。尚未取得的显示帧、完整源属性和逐项原生验收保留在plan，不能把本轮代码/测试收尾写成“剩余问题全部验收通过”。没有push、MR、远端CI或独立reviewer。

2026-11-19 追加续验：证据根 `.superpowers/sdd/2026-11-19-mobile-closure/`；原生撤销、迟到 401 和受控交付返回已补齐。源属性及完整显示性能验收未关闭，详见 [续验交接](2026-11-19-mobile-closure-acceptance.md)。
