# 给新 agent 的执行 prompt

将下方内容复制到一个新 agent。交接文档与本 prompt 都已在仓库内，不需要依赖旧聊天上下文。

```text
你接手 IntelliDeploy 复用优先交付的剩余代码修复与真实验收。

工作目录：/Users/bytedance/Projects/my/byte-intelli。
先完整阅读：
docs/superpowers/handoffs/2026-11-15-reuse-first-remaining-work-handoff.md

按照交接文档的阅读顺序，核对当前磁盘/HEAD/配置/进程，不把历史记录当当前状态。使用 Superpowers；继续在 main 单 agent 顺序执行，不开 worktree、不使用 subagent，不擅自 merge/push。当前用户已有授权，例行读取、修复、受控测试不再反复确认；只在确实缺少不可推断的关键条件时集中提问，并继续独立工作。

不要重做已完成的八项产品代码。普通 POST /api/apps 已真实交付 doocs/md 官方 https://md.doocs.org/，72.685秒 SUCCEEDED，三项 CORE 浏览器 PASS。此结果只证明官方服务交付，不证明独立部署、服务器重启或 Hybrid 默认切换。

你的首要目标是：明确要求独立部署的用户，经项目 API 自动找到合理现成来源，优先沿用受支持的官方部署材料，真正构建、启动、完成核心业务验证并发布可用实例。先做成一个，再完成原 Task5/8 剩余外部验收。

当前重要失败样本：6e9bada3-56b3-4a3e-8c32-566ab5c1d848，旧be2e24c Worker，875.821秒 FAILED，已取到 leanote/markdown-editor-v2 并走 B，但“生成未形成可验证的运行清单”。这是 RT-10 症状，不是已证明的最新版本根因，不要再说找不到仓库。先在唯一、版本可核对的当前 Worker 复验，检查真实 checkpoint/工具结果/模型账本，定位 generate_candidate → run_generation → finish_implementation → AppManifest 的断点。根因确定后写具体小修复计划，做 RED→最小修复→GREEN→相关集成回归，不能只加提示词再循环付费试跑。

必须保留：
1. 默认官方链接优先；明确独立部署时才实例化。核心满足、只差小偏好就直接交付并披露，不为细节重写业务。
2. UNKNOWN不等于MISSING；A不成立不等于B/C不可行。D需明确授权，不因检索/信息不足自动进入。
3. 所有CORE、账号/权限隔离、持久性、源码/组件写边界、Manifest/发布门禁、40次模型调用与真实账本保持严格。不通过伪造数据、实例、引用、费用或跳过检查获得PASS。
4. 交付约束与保存范围事实不强制变成软件功能验收；草稿和冻结使用同一校验。已冻结要求不能偷偷删除或降级。
5. 官方链接不申请平台login code，不计托管成功率；接口兼容和两客户端已完成行为必须保留。
6. 不恢复旧LangGraph/Celery/完整fallback运行时；不把D的技术栈强加于A/B/C。

优先执行顺序：
A. 捕获当前HEAD、WIP哈希；保护已合并的社区/移动端实现与当前脏文档。
B. 恢复可验证的受控测试环境：旧快照2a54fff已落后main，9007/18080上次检查无监听。先识别数据库与Alembic head（main已含0014社区迁移），核对API/Worker/Runner版本、健康、队列和REQUESTED/UNKNOWN调用。仅让一个目标Worker消费受控队列，记录实际Worker ID与SHA，防止旧Worker抢任务。别盲停不确定请求，别清空旧记录。
C. 修复并真实跑通独立部署/运行清单闭环；源码配置齐全的A不应无故进入完整源码生成。
D. 必要时处理RT-09：错误路径拒绝但可纠正，不放宽..、绝对路径或只读组件。处理RT-12：实现/构建阶段别一直显示retrieving，拆清耗时。
E. 完成官方镜像/Compose、实际卷重启保留、小偏差无需改业务、B/C必要缺口、无合适来源不给D等剩余用例。真实与fixture分别记录。
F. 准备19候选人工核对材料；没有真实人类反馈不能冒称human review。成功同需求配对后按原门槛评估Baseline/Hybrid，不拿不同输入或官方链接与实例对比，不提前默认Hybrid。
G. 更新原计划勾选、进度、runtime issues、新验收文档和脱敏JSON；逐项独立提交自己的文件。报告确实未完成的外部条件，不把本交接完成等同整个一期release_ready=true。

凭据只本机读取，不输出内容、不入仓库：
/Users/bytedance/.config/intellideploy/paired-api-2026-11-13/providers.env
/Users/bytedance/.config/intellideploy/paired-api-2026-11-13/runtime.env
测试账号 paired-evaluator-20261113，密码在上述根目录 credentials/test-account-password。
原始私有文件 /Users/bytedance/Downloads/1.md 仅在配置缺失时核对，不能将密钥粘贴到聊天。
测试Linux ssh zhangruizhe.elliottt@10.37.85.173，目录 /home/zhangruizhe.elliottt/intellideploy-paired-test-2026-11-13，仅测试、允许安装；模型费用无总上限，但项目调用/额度/价格约束不取消。不改企业SSH策略、不委托Kerberos。

历史全量601/4跳过是旧版本证据，当前main需建立自己的验证基线。数据库pytest串行，避免TRUNCATE互相污染。验证按实际改动范围进行，完整通过后无新增变化不要不停重跑。进展更新简短具体，先说明结果/真正阻塞，不堆术语、不空泛保证、不把实现和实测混在一起。

开始执行，持续推进上述授权范围，直到独立部署闭环和可自动完成的剩余验收完成；真实人工/第三方必要条件确实缺失时明确保留缺口，并说明你已经完成的工作和确切需要的输入。
```
