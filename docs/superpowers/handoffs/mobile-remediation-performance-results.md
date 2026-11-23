# T7.4 — 全路由真机性能与输入：NOT_RUN

T7.3 尚无合格运行收据；本轮没有批准的真机、匹配的内嵌 JS Release/profile 包、local/BOE 数据或独占采集工具。未接触任何设备或目标。私有 `T7.4-index.json` 按合同的 17 个 route 行为 × 用户安卓／中端安卓／较老 iPhone × 3 轮列出 153 个待验单元；类别标签不是设备 ID。每一单元的呈现、首触摸反馈、动态更新压力和 before/after 比较均为 NOT_RUN。

| 验收项 | 复跑要求与本次状态 |
| --- | --- |
| 实际呈现 | 每轮单独绑定 source/package/嵌入与加载 bundle、应用目标层、设备/OS、刷新率、温度/省电、数据/动作；活动 ≥10s，idle 单列。拒绝丢失/层混淆，保留失败轮，不平均；60Hz 保留 ≥55 FPS、p95 ≤33.4ms、max <100ms；实际刷新率 deadline 及 hitches/overrun 另评。本次 NOT_RUN。 |
| 输入 | 同时钟记录注入或硬件触摸及首视觉反馈；无法对齐则延迟 NOT_RUN（现有 verifier 对明确不可信的时钟 manifest 拒绝为 INVALID），不拿 RAF/截图 cadence 补值。本次 NOT_RUN。 |
| before/after | 只比较同设备、刷新/热状态、工作量及数据范围的有效成对轮次，各自绑定包和源。缺项不给百分比。本次 NOT_RUN。 |
| 动态更新与设计 | 有效窗口中保持真实更新、动态背景、完整时长及内容可见，功能/视觉/动效另签。本次 NOT_RUN。 |

`full-performance` 现要求每设备/轮次私有完整输入；仓库 Maestro wrapper 只用于人工编排，收集时按现有接口内联审核过的完整 overlay。离线测试覆盖三类 × 三轮缺 overlay 拒绝及已有 loss/clock/活动窗口哨兵；不代表已采集。恢复时先补 T7.3 运行证据及实际层/时钟适配器校准，按计划收集原始 trace 和独立收据。T7.5 未解锁运行验收。
