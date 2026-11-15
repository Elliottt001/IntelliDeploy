# 移动端修复合入 main

日期：2026-11-15。用户明确授权完成收尾并合入 main。

## 合并结果

- 实现提交：`68a17f5`，48个文件；包括移动端源组件修复、公开帖子API和共享客户端、回归测试及交付文档。
- 本地合并提交：`22b4938`，合入 `main`，没有冲突。
- 保留 main 上并行产生的 `a94a185` 及其两份复用交付文档。合并结果相对实现提交仅增加这两份文档，产品和测试代码一致。
- 合并前 main 上的移动端差异文档与实现分支原始交付副本逐字一致，先存档，再由本次提交中的更新版本接替。没有丢弃其他工作。
- 没有推送远端、发布服务或操作开发库；保留既有移动端worktree及原始采集资料。

## 本次重新执行的检查

| 位置 | 检查 | 结果 |
| --- | --- | --- |
| 实现分支 | 完整后端 `tests/phase1` | 623通过，4跳过，无失败 |
| 实现分支 | 完整移动端非截图回归 | 199/199通过，6.7分钟 |
| 实现分支 | Web浏览器回归 | 30/30通过，包括原有Web截图检查 |
| 实现分支 | Web生产构建 | 通过 |
| 实现分支及main | 前端源数据/真实DTO单测 | 均268/268通过，无跳过 |
| 实现分支及main | 前端类型、Web类型、共享客户端构建 | 均通过 |
| 实现分支及main | API客户端单测、Web单测 | 均10/10、27/27通过 |
| main | 帖子、应用详情、发布、实例操作及计量关联后端回归 | 70/70通过 |
| main | 广场、首页、字体、商店控件及逐页适配回归 | 39/39通过，2.0分钟 |
| main | 独立组件、完整源动效 | 15/15、8/8通过 |
| main | Expo Web/iOS/Android导出 | 全部通过，三平台各1个bundle |

后端4项跳过分别依赖专用构建仓库、明确的Kubernetes验收目标、固定本地验证镜像、沙箱执行镜像；没有把跳过算作通过。测试使用专用 `intellideploy_test` 数据库。

OpenAPI重新由FastAPI内存模型生成并逐字比较，和提交中的schema完全一致。28个本轮产品文件的SHA-256与此前冻结验证版本一致，且暂存区、实现提交和main合并结果均已核对。没有改动移动端截图基线、比较mask或阈值。

## 证据和边界

本轮日志保存在[集成验证目录](/Users/bytedance/Projects/my/byte-intelli/.worktrees/intellideploy-mobile-figma/.superpowers/sdd/2026-11-15-main-integration)：`backend.log`、`units.log`、`mobile.log`、`web-build.log`、`web-e2e.log`、`main-units.log`、`main-backend.log`、`main-mobile.log`、`main-component.log`、`main-motion.log`、`main-export.log`及`main-merge-manifest.json`。最终导出在[main三平台导出](/Users/bytedance/Projects/my/byte-intelli/frontend/artifacts/main-integration-2026-11-15/export)。检查完成后，28个产品文件hash保持不变；本轮8086/9199/8187/3100/9100测试服务均已退出，未重启用户9000服务。此前完整26状态采集和真实开发库→HTTP→页面验证记录仍见[实现交付说明](2026-11-15-mobile-content-and-component-delivery.md)。

本次完成的是已批准的实现与本地集成，不是生产发布或全部设备验收。严格全源属性一致仍为 `INCOMPLETE_SOURCE_PARITY`；真机字体、动态字号、键盘、安全区、GPU与长期稳定性，以及Figma专有光学算法一致性仍未认证。原生导出不能替代原生编译或真机运行。没有相应业务数据/接口的排行、奖项、通知等控件保持明确不可用，不虚构功能或数据。详细边界见[当前差异文档](2026-11-13-mobile-frontend-current-design-differences.md)。
