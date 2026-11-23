# T7.6 — 移动端整改证据交接（运行验收 NOT_RUN）

`release_ready=false`。本文件是离线证据索引，不是阶段出口或发布签字。计划 `9784408`；T7.6 前 HEAD `b758ac5`；本任务源码快照 `3e393e75ef9ab46301a41762a9e391598faf835a4e5ec772de453aeae36ef87c` PASS，包/构建来源/嵌入与实际加载 JS hashes 为 null。Stage 7 没有修改产品运行时代码或新增原生选择器。

## 任务和证据索引

下表 48 个独立 ID 对应本地可达交付提交；列出的提交不是运行 PASS。各任务的输入/hash、回归、历史 FAIL 和 NOT_RUN 详见 [追加式进度](mobile-remediation-progress.md) 同 ID 条目，以及其中链接的各阶段结果。未能找回或匹配原始收据时保留缺项，不从提交名推断批准，也不覆盖旧收据。

| 任务 | 范围 | 交付提交／查找方式 |
| --- | --- | --- |
| T0.1 | 锁定输入来源与 WIP 清单 | `1ceae8f` / `043d4f3` |
| T0.2 | 建立新旧分离验收合同 | `9679663` / `deb423f` |
| T0.3 | 绑定98条动效的业务语义 | `ea2c603` / `1d20d7a` |
| T0.4 | 校准真机呈现与证据验证工具 | `5d66180` / `a4e1bf9` / `d241c91` |
| T0.5 | 采集未整改全场景基线 | `d676f58` / `42e012e` / `8bd4980` |
| T0.6 | 固定安全与功能哨兵 | `0ebc2ad` |
| T1.1 | 业务点击与装饰截图就绪彻底分离 | `6926bae` |
| T1.2 | 普通路由恢复平台 Stack 与返回语义 | `6428bfe` / `d96f524` |
| T1.3 | 代表性特殊转场改为有限 live elements | `c6ac553` |
| T1.4 | 把截图捕获限制到必要装饰与审计 | `23baa23` |
| T1.5 | 补齐辅助页面输入、返回与无障碍 | `b5fb58f` / `5864008` |
| T1.6 | 导航阶段全路线回归与触摸证据 | `1687ea7` / `6724008` / `31419a7` |
| T2.1 | 以CircleAction验证轻量材质代表 | `920c7ca` |
| T2.2 | 普通标签恢复原生Text语义 | `ef54eb1` |
| T2.3 | 预合成静态氛围与登录装饰 | `104455e` |
| T2.4 | 迁移GlassCard与BottomNav普通壳 | `b797a55` |
| T2.5 | 建立有界动态材质代表并验证平台差异 | `38a7b59` / `c4c81e2` / `54c0626` |
| T2.6 | 完成登录代表与公共能力阶段验收 | `8de24ef` |
| T3.1 | 普通动效UI数值控制器先验证代表 | `edd790b` |
| T3.2 | 接续首页固定宿主WIP并验身份/命中 | `e12c0a5` / `171e825` |
| T3.3 | 首页卡开合迁有限属性且文字独立布局 | `24fba76` |
| T3.4 | 词云与头像使用可见层有限动画 | `60d012a` |
| T3.5 | 首页材质与滚动捕获图分层 | `8d3ba8f` |
| T3.6 | 首页八frame、反向和长期阶段验收 | `3013cd5` |
| T4.1 | 稳定商店轮播模型与操作局部更新 | `667a8fa` |
| T4.2 | 榜单改为单轴虚拟列表 | `76309fa` |
| T4.3 | 广场异高rail采用原生跟手与源settle | `9facb2b` |
| T4.4 | 广场正文与分页采用单轴虚拟化 | `a6b0f3c` |
| T4.5 | 迁移商店与广场普通呈现调用方 | `7fd0a53` |
| T4.6 | 商店榜单广场联合验收 | `ad94853` |
| T5.1 | 长会话虚拟化与键盘阅读锚点 | `3d43e99` |
| T5.2 | Mibo图片与11状态使用有限UI动画 | `beb17db` |
| T5.3 | 输入草稿合并写入与提交flush | `773a9bd` / `508437c` |
| T5.4 | 接续产品GPU WIP为固定几何与数值参数 | `7dde700` / `632c08b` |
| T5.5 | 产品列表、应用库与通知虚拟化 | `8013542` |
| T5.6 | Chatbot产品与真实交付联合验收 | `993e959` / `70f923d` |
| T6.1 | 字体按用途加载与授权约束 | `ff2d2c5` |
| T6.2 | 图片尺寸、解码与错误生命周期 | `828850b` |
| T6.3 | 离线源证据与产品运行数据拆分 | `df68b0d` |
| T6.4 | Native/Web入口拆分与真实包图验证 | `55cfadd` |
| T6.5 | 账号作用域局部更新与focus缓存 | `163533b` |
| T6.6 | 资源真实计数、字节预算与释放 | `47c6f5e` |
| T7.1 | 以残余真机瓶颈决定是否局部原生 | `92763d9` |
| T7.2 | 条件式单组件原生验证或保留RN | `22eb823` |
| T7.3 | 26frame与98源动效跨平台完整验收 | `37f0788` |
| T7.4 | 全route真机Release性能与输入验收 | `06eac73` |
| T7.5 | 全平台长期稳定与业务安全综合回归 | `b758ac5` |
| T7.6 | 合并证据、复核回退与最终交接 | 本交接文件的引入提交（`git log --diff-filter=A -- <此文件>`） |

## 21 项审计责任

完整问题、消费者和验收要求见 [入口 §3](2026-11-20-mobile-performance-remediation-entry.md#3-审计问题矩阵)。所有行均有责任任务；本次未关闭真机运行验收。

| 审计编号 | 主责任 |
| --- | --- |
| P0-1 | T3.1 |
| P0-2 | T2.1 |
| P0-3 | T1.1 |
| P0-4 | T3.5 |
| P0-5 | T3.2 |
| P1-1 | T2.4 |
| P1-2 | T2.2 |
| P1-3 | T2.3 |
| P1-4 | T5.2 |
| P1-5 | T4.3 |
| P1-6 | T4.2 |
| P1-7 | T4.1 |
| P1-8 | T6.1 |
| P1-9 | T6.3 |
| P1-10 | T1.4 |
| P1-11 | T5.3 |
| P1-12 | T6.5 |
| P2-1 | T6.4 |
| P2-2 | T1.5 |
| P2-3 | T6.6 |
| P2-4 | T6.6 |

## 综合维度及 scope

| 维度 | 本次结果 |
| --- | --- |
| Unit / typecheck | PASS：前端 114 文件、735 tests PASS / 3 既有跳过，typecheck PASS；T7.6 定向 8/8。 |
| 源覆盖 | PASS：26 frame / 98 唯一 tuple / 17 route 行为及五宽度范围；合同引用和固定源字节校验 PASS。合同及逐 tuple 语义仍 REVIEW_REQUIRED。 |
| 功能 | 离线缺证据拒绝通过；完全 mobile E2E、原生输入和真实 API/支付/交付 NOT_RUN，分别保留。 |
| 视觉 | Web 对图与两平台 260 个正式 frame/宽度单元、45 辅助图、实际 dp/大字、动态材质人审 NOT_RUN；旧 oracle 2 PASS / 24 FAIL 保持不变。见 [设计](mobile-remediation-design-results.md)。 |
| 动效 | 98 条实际轨迹、反向/中断、高帧率 reaction、独立 Web/native 验收 NOT_RUN。 |
| 模拟器性能 | NOT_RUN；历史局部模拟器结果不扩大。 |
| 真机性能/输入 | 153 route/设备类别/轮次单元 NOT_RUN，before/after 同样 NOT_RUN。见 [性能](mobile-remediation-performance-results.md)。 |
| 稳定性 | 两平台连续窗口、五前后台、独立重启、资源/能耗及真实业务保护 NOT_RUN。见 [稳定性与业务安全](mobile-remediation-stability-results.md)。 |

复现离线验证（仓库根、已安装依赖、只读本地设计源；输出用新建 0700 私有目录，勿覆盖旧结果）：

```sh
INTELLIDEPLOY_FIGMA_SOURCE=/Users/bytedance/Downloads/IntelliDeploy-design-2026-11-10-2221 npm --workspace frontend test
npm --workspace frontend run typecheck
node frontend/scripts/mobile-remediation-snapshot.mjs --output "$PRIVATE_DIR/source.json"
node frontend/scripts/mobile-remediation-contract.mjs --check --output "$PRIVATE_DIR/contract.json"
node frontend/scripts/mobile-remediation-motion-ledger.mjs --check --output "$PRIVATE_DIR/motions.json"
git diff --check
```

快照/合同/ledger 当前退出 2 是包缺失或待审，不是运行 PASS。原始离线日志在 `/private/tmp/intellideploy-stage7-tail.Nh7voh`。完整 Web mobile E2E（含独立完整动效配置）、对图、设备、API 和阶段出口没有执行。实际采集须用已批准的私有环境/设备/root、匹配内嵌 Release/profile、完整每轮输入 overlay 和经校准的原始证据工具。App 与业务数据、签名构建、商户/交付均按各自审批范围执行，未知环境按生产处理且不得操作。

## 恢复与回退（仅审查）

1. 先补 T0.2 合同与 T0.3 逐条审批、T0.4 真实采样/校准、T0.5 有效基线（缺失的比较仍 NOT_RUN），并重锁当前源码和设备/包身份。字体再分发证明及受控真实交付仍需独立批准。
2. 按 T7.1 实测决策 → T7.2 有效处置 → T7.3 设计 → T7.4 性能/输入 → T7.5 功能/稳定 → T7.6 汇总的依赖顺序补收据。通用 verifier 还缺实际设备维度校准，不能从输入 manifest 自签 PASS。任何 FAIL 回对应责任任务，独立保存失败和新 run。
3. 若需回退，先停消费者及采集，再按 T7.6 → T7.5 → T7.4 → T7.3 → T7.2 → T7.1 的逆依赖逐项审阅各自提交。共享 registry/进度只回各自 hunk，保留历史收据、原设计以及无关 WIP。历史代码任务按计划中的真实依赖另行复核；无新增 native A/B 切换需要回收。不在本工作树演练 reset/revert，不合并、不推送、不发布。
4. 等待阶段出口指令；没有全部必要运行证据和人工批准，不签阶段出口或发布就绪。
