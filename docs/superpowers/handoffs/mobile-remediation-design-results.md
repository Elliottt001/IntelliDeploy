# T7.3 — 全量设计验收：源范围已复核，运行 NOT_RUN

| 范围 | 源覆盖 | Android / iOS | Web（不代签原生） |
| --- | --- | --- | --- |
| 26 个正式 frame × 320/360/375/390/430 | PASS：唯一 frame ID、宽度集合与合同一致 | 260 个平台/宽度单元的运行、功能、视觉、动效均 NOT_RUN；实际 dp、大字体和局部材质人审也未跑 | 本任务 NOT_RUN |
| 98 条源动效 | PASS：完整源身份与参数；源 ledger 的映射状态为 67 REVIEW_REQUIRED、31 NOT_RUN | 98 条 × 2 平台的实际映射/播放、功能、视觉、动效均 NOT_RUN | 本任务 NOT_RUN |
| 17 个具体 route 行为及 45 张辅助批准图 | 保留既有合同；不计入正式 26 帧 | 功能、安全哨兵及辅助视觉 NOT_RUN | 本任务 NOT_RUN |

离线 ledger 逐条保存 `nodeId`、`interactionId`、event、navigation、raw target、transition、duration、prototype delay、easing type/function。源覆盖：CLICK 36、HOVER 45、PRESS 5、DRAG 2、AFTER_TIMEOUT 10；五种非空 easing type 加 null，共 11 个 easing type/参数组合。四条 63.307903707ms 短 reaction 为 M052/M073/M095/M097。合同引用校验 PASS；合同及 ledger 全局审核仍为 REVIEW_REQUIRED。旧严格 source oracle **2 PASS / 24 FAIL** 不覆盖、不转签；批准产品图结果与旧严格源图结果继续分列。

本次的逐 frame、逐 tuple、逐 route 私有状态索引：`/private/tmp/intellideploy-stage7.5fKG4l/T7.3-matrix.json`，SHA-256 `76f0021adc0797e2034d9daa07edbc37bf5e2367570bb1fab3024a302e6f6724`。其中源 ID 可从仓库 `frontend/design/sourceMotionEvidence.ts` 和 `mobile-remediation-acceptance-contract.md` 复算；原始逐 tuple 源明细由 `node frontend/scripts/mobile-remediation-motion-ledger.mjs --check --output <私有绝对路径>` 生成（当前退出码 2 表示审核待定，不是运行结果）。状态索引不包含任何伪造的运行收据。

要关闭运行矩阵，先取得有效 T7.2 处置、第 0 阶段合同/逐 tuple 批准、受控设备与包、完整输入及校准。每个 frame 分别收源/批准产品截图，独立审核动态局部材质；每个 tuple 收 0/25/50/75/100% 和连续轨迹，复核时长、方向、弹性/overshoot、快速反向与中断，短 reaction 须高帧率和源进度双证据。触屏 hover 逐项审核；Job prototype 仅证明设计演示，真实事件/取消恢复与账号安全另证。Web 与 iOS/Android 分开签字。

`full-design` 明确要求每轮 hash 绑定的完整私有 overlay。仓库 Maestro 文件只是人工编排入口，不是收据；通用 route tap、空 manifest、合成轨迹、Web 或静态图都不能代签。现有通用 verifier 尚没有经实际设备校准的维度 PASS 路径，也不校验完整的 260/98 细胞级缺项；要签字必须逐项复核原始收据并由责任任务补齐校准。未经批准未运行收集、应用、浏览器或外部服务。T7.4 不解锁，`release_ready=false`。
