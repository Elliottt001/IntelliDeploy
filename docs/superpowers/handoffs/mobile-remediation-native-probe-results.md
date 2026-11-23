# T7.2 — 条件式单组件原生验证：NOT_RUN

T7.1 没有已测定瓶颈、候选或人工批准，也没有实测证明无需新增原生。因此两个分支均未授权：**未执行原生 A/B，也未签署保留 RN 的复验结论**。现有 RN/Skia 实现不变，无空模块、桥接、插件注册、权限或包修改。

离线检查覆盖局部输入 revision、拒绝已退休/无租约的 target、后台释放、Reduce Transparency 策略和缺少完整输入时禁止生成通用原子 flow；这些不证明 Fabric/UI props、实际触摸或可访问性、动态折射、低 API 回退或真机三轮。`native-probe` 要求按设备/轮次绑定完整私有 overlay；T7.1 决策及设计/架构批准仍由人工检查，不由 overlay 验证代替。

关闭此卡点：先取得有效 T7.1 决策。若需要局部原生且批准 FocusMaterial，先确认现有 Fabric 和 Reanimated UI props 的受控编译兼容性，保持单 view 资源所有权与 RN 手势/文字/无障碍，做同数据、源和 scope 的三轮 A/B 与光学人审；不兼容则停，不加逐帧 JS 桥。若经实测不需要新增原生，原接口不变，在匹配包上复验现 FocusMaterial 三轮。若候选不是 FocusMaterial，先修订计划文件和接口并审核。T7.3 不得把本条作为运行门通过，但可独立核对源数据和验收工具。
