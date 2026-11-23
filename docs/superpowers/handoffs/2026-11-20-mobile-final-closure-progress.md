# 2026-11-20 移动端最终复验进度

沿用 `main`、单 agent、Inline Execution。指定 Device Hub iPhone 的 UDID 为 `5B9D3B60-8D3A-4A29-810A-445B00CBF19F`；Android 为 `emulator-5580 / intellideploy_mobile_remaining`，未擦除设备。当前整体仍为 **INCOMPLETE**，下表不把正在运行或部分测量转成完成。

本轮证据根：`.superpowers/sdd/2026-11-20-mobile-final/`。凭证及身份密钥保持在受保护目录内，本文不复制秘密。

## 已验证的变更

- 修复原节点尺寸与路径包围盒不同导致的渐变 UV 偏差：提取器保留 `sourceSize`，SVG 使用原节点坐标系的 `userSpaceOnUse`；原生组渲染采用同一原尺寸。实际 SVG 光栅回归保存了 RED/GREEN。
- 修复渐变矩阵六位小数舍入后求逆放大的偏差，保留原矩阵精度。`paint-matrix-precision-red.log` 和 `paint-matrix-precision-green.log` 保存了真实失败与修复结果。
- 原生 controller 跳过过期队列工作，更新 program 时保留已显示图像。产品文件夹在原生 Canvas 渲染线程绘制，保留原路径、GLASS shader、绘制顺序、渐变和源动画；没有隐藏玻璃或更改源时长/easing。
- Android 仓库内的 Skia 截图适配使用 RN 0.83 的公共溢出裁切接口，config plugin 将源码接入正确的 `:shopify_react-native-skia` 项目；没有编辑依赖目录。

## 验证及证据边界

| 项目 | 已取得结果 | 证据或限制 |
| --- | --- | --- |
| 全前端单测 | 416 PASS / 3 SKIP，75 个文件 | `full-units-serial-final.log`；保留缺原稿环境及并行超时的原始失败，不放宽测试门槛 |
| TypeScript | PASS | `typecheck-final-native-tests.log` |
| 完整移动回归 | 255 PASS | `mobile-regression-source-ready.log`；对应渐变矩阵精度修复前版本，之后已重新完整收集源状态，最终完整回归仍需复跑 |
| 最后源状态采集 | 26 状态全部收集，测试 PASS | `source-paint-precision-final.log`、`source-paint-precision-final/records.json` |
| 指定 Device Hub 普通迟到 401 | 旧驱动 PASS，不能认证同进程场景 | `devicehub-late-401-committed-input/`；系统打开方式的新版正在 `devicehub-live-process-late401/` 复验 |
| 指定 Device Hub 凭证撤销 | PASS，480.046 秒 | `devicehub-revocation-key-fences/` |
| 指定 Device Hub 受控交付返回 | PASS，387.608 秒 | `devicehub-delivery-current-panel/`；真实 callback exchange 200、重放 409、返回同一任务 |
| 后端边界 | 14 PASS | 本轮 `backend-guards` 日志 |
| iPhone DPR 3 GPU 光学对照 | 生产 PNG 指标 PASS；精确 RGBA FAIL | `ios-gpu-parity-native-background/`；MAE 0.0022514，changedPixelRatio 0.0001286，channelDelta 32。独立诊断不替代既有原生 fixture 的精确规则 |
| 最终普通 iOS 20 分钟稳定性 | RUNNING | `devicehub-final-stability/`，包含产品开合、滚动、草稿输入、五轮前后台和进程重启；运行完成前不签 PASS |
| iOS 呈现帧 | NOT_RUN | 官方工具尚未提供该模拟器目标应用的实际呈现事件；不使用宿主 Device Hub 窗口帧率、JS/录屏/CADisplayLink 回调代签 |

DPR 3 诊断首次失败的误差主要位于玻璃外的背景条纹：夹具把 1 倍背景上采样成 3 倍，导致背景采样策略差异。之后改为与真实捕获一致的设备像素尺寸，保留首次失败及最终原始像素摘要；没有改变阈值。

## 源属性审计

最新逐节点报告为 `property-paint-precision-final/property-audit.json`，逐字段缺项为 `full-source-field-gaps.json`，汇总为 `source-current-summary.json`。不将 renderer 输入或 source inventory 认证成实测输出。

| 实测字段 | PASS | FAIL | INCOMPLETE |
| --- | ---: | ---: | ---: |
| 渐变参数（实测 owner 坐标系） | 139 | 0 | 73 |
| 路径放置矩阵 | 1845 | 193 | 2874 |
| 纯色及总 alpha | 1824 | 0 | 3088 |
| fill-rule | 2038 | 0 | 2874 |

渐变参数与屏幕放置分开记录。原位置门槛及 193 个失败保留，不能以渐变 PASS 覆盖。完整源结构、字体元数据和完整 paint/effect stack 仍有缺观测，整体保持 INCOMPLETE；89 类原稿字段存在缺观测或不一致记录。原稿严格比较仍单独保存，历史结果为 2 PASS / 24 FAIL，原阈值及用户批准的产品基线均未改动。

## 产品呈现帧

优化前第一次实测为 6.71 FPS。之后从其 source hash 记录重建精确旧 JS 源码，保留 `before-source-reconstruction.json`；在同一当前 APK 上补做版本对照复跑。这是原版本重执行，不追改原采样时间。

确认实际 app 加载的 `BridgelessReactNativeDevBundle.js` 后，优化前三轮为 `products-before-replay-8/9/10`：7.08 / 7.56 / 8.33 FPS，p95 为 467.52 / 466.65 / 449.97 ms，最长间隔为 700.15 / 568.16 / 599.65 ms，均 FAIL；每轮实际活动呈现间隔覆盖超过 19 秒。三轮实际 JS bundle 哈希一致，明确没有 ProductGpuCanvas，APK 哈希一致。

当前源码三轮 `products-after-17/18/19` 全部 PASS：58.04 / 58.24 / 58.87 FPS，p95 为 20.77 / 20.17 / 19.84 ms，max 为 38.24 / 35.56 / 36.72 ms。每轮实际活动呈现间隔覆盖超过 28 秒，均无数据丢失。严格设备/APK/输入/预热/各版本内部源码与实际加载 bundle 一致性检查全部通过，汇总见 `products-current-three-round-comparison.json`。该 PASS 仅覆盖产品文件夹版本对照。

保留第 14/15 轮的 FAIL（53.97 / 42.66 FPS），以及第 16 轮的空 trace。记录时有并行构建/测试负载，未将它们删除或回填。恢复设备后发现 app 默认使用 `10.0.2.2:8081`，localhost reverse 不能改变该地址；错误版本尝试保留为 `INVALID_PROVENANCE`。旧版本 server 随后直接运行在默认端口，加入实际 app bundle 的哈希和渲染版本检查，拒绝错误来源和空 trace。

FPS 来自 Perfetto `actual_frame_timeline_slice` 与 SurfaceFlinger 实际呈现关联；源 User Timing 仅界定动作区间。源码在采样前后核对，数据丢失和时钟对齐检查保留。55 FPS、p95 ≤33.4 ms、max <100 ms、每轮活动 ≥10 秒的门槛不变。

首页、路由、广场、商店、Chatbot 的当前版本三轮、原生源关键帧、Android 最终稳定性及最终回归仍需完成，不能由产品或历史发现流代签。最终普通构建的原生故障复验也必须与各自驱动/构建版本绑定。

稳定性驱动更新：第一次复杂循环实测耗时 578 秒，循环开头的调度无法保证五轮前后台。原尝试保留，驱动改为各操作阶段 checkpoint、按实际时间补齐到期轮次，再运行 `devicehub-stability-stage-checkpoints/`。资源采样 `devicehub-final-resource-samples.json` 记录目标 app PID/RSS，不能把它解释成 FPS 或精确图像存活计数。

重要驱动审查：本机 SDK 的 `XCUIApplication.openURL` 明确使用 launch 语义，已运行实例会被终止；`XCUIDevice.shared.system.openURL` 才是系统 URL 打开。旧普通迟到 401 的 PASS 不能证明同进程迟到响应，旧连续稳定性也不能据其多次隐式启动签字。原始证据保留，新增瞬时登录输入/返回栈的 RED/GREEN 回归后，必须采用系统打开方式重新认证。

系统 URL 驱动修正的真实 RED/GREEN：`devicehub-warm-url-red/` 40.503 秒 FAIL（回到登录页后临时字段为空）；改为 `XCUIDevice.shared.system.open` 后，`devicehub-warm-url-green/` 106.263 秒 PASS，未保存的 `warm-stack` 输入及返回路径保留。迟到 401 的关键阶段改用普通登录页的 `login-settings` 按钮，B 字段在 arm 前填写，保持原 30 秒传输期限。

首页采样：首次启动遇到合法会话过期，按普通登录流程更新会话，`android-auth-session-renewal/` PASS，未延长 token 有效期。75 秒源动作采样的实际呈现覆盖不足 10 秒，保留 NOT_RUN；后续首页采用 300 秒/512 MiB 配置与更短动作序列，以满足实际活动覆盖要求，FPS/p95/max 门槛不变。

最新未闭环复验：同进程 `devicehub-live-process-late401/` 626.882 秒 FAIL，在 arm 前设置返回阶段停留设置页，未代签旧 401；单独 `devicehub-settings-return-pilot/` 105.947 秒 PASS。正在通过已验证的系统 URL 设置路径复验 `devicehub-late401-system-settings/`。首页 300 秒 trace 的六段源动作合计 29.26 秒，部分区间没有实际呈现，实际连续呈现覆盖不足 10 秒，保持 NOT_RUN。`known-defects/orderedHomeCardIdentity.red.tsx` 的独立失败重现确认嵌套绘制重排会重建卡片并丢失状态；这是尚待修复的真实缺陷，不通过去掉绘制顺序或前序光学输入来绕过。

最终状态补录：`devicehub-late401-system-settings/` 632.583 秒 FAIL，同样在 arm 前的设置返回阶段未找到登录字段，未执行到同进程旧 401 断言。不能沿用旧冷启动驱动的 PASS。普通设置返回小回归通过，完整历史路由/两字段变体仍需隔离。产品三轮对照与渐变修复不受此驱动失败影响，整体不标完成。

复验结束时保留的缺口：系统设置路径的完整迟到 401 仍为 FAIL（632.583 秒，arm 前返回未到登录字段），两个小型返回回归均通过，尚未缩小完整历史状态的差异。首页重排重建卡片的独立 RED 重现保存在受保护证据根，未合并未经验证的架构替代。整体仍 INCOMPLETE，不发布、不代签全部16项。
