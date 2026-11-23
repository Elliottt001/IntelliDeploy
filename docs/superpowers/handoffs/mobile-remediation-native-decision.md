# T7.1 — 局部原生必要性决策

```json
{
  "candidate": null,
  "measuredBottleneck": null,
  "alternative": null,
  "boundary": "At most one measured component; RN owns text, touch, accessibility and business state",
  "approval": null,
  "status": "NOT_RUN"
}
```

没有当前包、同范围真机 trace 或光学人审。**不立项、不启用新原生，也不签署“无需原生”的结论。** 阶段 6 的离线资源计数不是驱动/GPU 内存或瓶颈证据。

静态核对：现有 `FocusMaterial.native.tsx` 只在代表夹具挂载，通过 `LiveGlassBackdrop` 取得一个局部输入，成功借用后才交给 Skia；替换、后台或卸载释放，装饰层不接管触摸。另有产品文件夹的 Skia 数值姿态路径；本次未把它当作第二个候选。Fixture 的定时输入更新和诊断日志不代表产品触摸反馈或具备原生收益。

| 路线 | 选择条件与代价 |
| --- | --- |
| 优化现有 RN/Skia | 先定位是否由局部采样、提交、UI/渲染队列或 GPU 引起；改动和回退面较小，但不能以裁去动态折射、改时长或降覆盖换性能。 |
| 单个 iOS/Android 原生组件 | 只有实测残余且有可验证收益假设、光学等价与架构人审才进入 T7.2。需额外验证 Fabric/UI props、两平台图形资源所有权、低 API 回退与维护成本；文字、触摸和无障碍继续由 RN 管理。 |
| 保持现有路径且不签通过 | 本次状态。无法归因、未达阈值、无 trace 或无批准，不猜根因，不宣称 RN 已通过。 |

重开条件：用户安卓、中端安卓和较老 iPhone 的受控 local/BOE、明确设备/数据/刷新及热状态、同源嵌入/已加载 JS 的 Release/profile 包、经校准的实际呈现/线程工具与三轮独立输入。每轮同设备、包、数据、动作和组件范围，至少 10s 有效活动，idle 另算；将应用所属呈现层与线程/GPU/readback 或触摸时钟关联，保存原始失败与丢失记录。若判断没有残余瓶颈，同样需要这些有效轮次及视觉/动效审阅。任何候选仍须保留源形态、时长、动态折射与可操作性。

`native-decision` 不再生成通用原子动作作为整轮输入。仓库 Maestro 文件仅为人工编排入口，收集器须接收审核后的每轮自包含私有 overlay，绑定来源、设备、轮次和 flow hash。无批准目标时没有执行任何采集命令；不以空收据作为证据。T7.2 不得消费上述 `NOT_RUN` 决策。
