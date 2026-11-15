# 复用优先交付：剩余工作交接

日期：2026-11-15。本文件供新 agent 直接接续代码修复与验收，不要求重新实现已经完成的八项代码。

## 1. 接手目标

先让明确要求独立部署的用户，通过项目 API 得到真正可用的现成软件实例，再完成原复用优先计划剩余的 Task 5/8 外部验收。

产品目标是找软件、优先使用现成软件。默认交付满足核心用途的官方服务链接；明确自托管、独立部署或平台管理时才部署。必要缺口才改源码，小偏好差异允许直接交付并披露。从零生成必须用户明确授权，不能因为信息不足或 A 不成立就转 D。

## 2. 当前仓库事实

- 工作目录：`/Users/bytedance/Projects/my/byte-intelli`；分支 `main`。
- 本次交接检查时 HEAD：`49f4dee`，社区数据提交。移动端工作也已合并进入 main。
- 上轮复用优先收口提交 `50d6721` 已包含在当前 main 中；本次检查 `50d6721..HEAD` 的 `backend/app/agent`、`backend/app/jobs`、`backend/app/runtime` 没有后续改动。
- 当前已有未提交修改：`docs/superpowers/handoffs/2026-11-13-mobile-frontend-current-design-differences.md`。不要覆盖、回滚或纳入自己的提交。
- 该文件本次检查 SHA256：`34d970b2f1648e56e724626fc137d820803e56dab0c86467a87772ba86a2d2e2`。接手重新计算，若不同，以接手时版本为准，不恢复这个旧哈希。
- 原来保护的社区 WIP 文件已经提交：`backend/alembic/env.py`、`backend/app/community/models.py`、`backend/alembic/versions/0014_community_posts.py`、`scripts/seed_development_content.py`、`tests/phase1/test_development_content_seed.py`。保留这些现有实现，不按旧交接把它们删掉或恢复到旧版本。
- 继续在 main 单 agent 顺序修改，不开 worktree、不使用 subagent，不擅自 merge/push。用户新指令优先于本约定。

先运行 `git status --short`、`git log -8 --oneline`，记录接手基线；本文快照不代替当前磁盘事实。

## 3. 阅读顺序

1. `CLAUDE.md`
2. `docs/PRD.md`
3. `docs/superpowers/specs/2026-11-13-reuse-first-delivery-design.md`
4. `docs/superpowers/plans/2026-11-13-reuse-first-delivery.md`，重点看 Task 5/8 未勾选项与执行记录。
5. `docs/algorithm/reuse-first-delivery-acceptance-2026-11-14.md`，先读“试跑版本隔离纠正”“最终交付结论”。
6. `docs/algorithm/evidence/2026-11-14-reuse-first-api-runs.json`
7. `docs/algorithm/runtime-issues-2026-11-13.md`，重点 RT-09/10/12。
8. `docs/一期实施进度.md`

修复生成闭环时再读 `docs/superpowers/plans/2026-11-13-runtime-reliability-repair.md`。接触包装/组件时再读 `docs/superpowers/plans/2026-11-12-phase1-algorithm-packaging-and-composition.md`，不要把旧计划未更新的措辞当成当前实现不存在。

使用 Superpowers：先 `using-superpowers`，按已有方案用 `executing-plans`；发现问题先 `systematic-debugging`，定位后写具体修复步骤，用 TDD 实现，最后 `verification-before-completion` 和 `finishing-a-development-branch`。执行方式已确定，不再询问是否建 worktree、使用 subagent 或 merge。

## 4. 已完成与真实证据

需求策略、CORE/PREFERENCE、官方入口识别、能力证据评估、A/B/C 独立判定与 D 门禁、官方部署适配、外部链接持久化、Web/Expo 卡片及分类统计均已实现。不要重新恢复旧 LangGraph、Celery/Redis 或完整 fallback 求解器。

**真实官方服务交付已经通过：**

| 项目 | 记录 |
| --- | --- |
| API | 普通 `POST /api/apps`，未指定算法模式或路线 |
| Job | `713d0041-7baa-4516-b61f-0f3339aff719` |
| 实际 Worker 版本 | `2a54fff`；Worker ID `f4d68040-f347-4948-bee3-5a386a0f8299` |
| 结果 | `SUCCEEDED`，观察 72.685 秒；API 记录 71920ms |
| 交付 | `EXTERNAL_LINK`：`https://md.doocs.org/` |
| 来源 | `https://github.com/doocs/md`，commit `ef72ea2d9d1581a4db383bf3f1a848fd60bc2f57` |
| 验证 | 免注册进入、当次输入、实时预览三项真实浏览器 CORE 均 PASS |
| 小差异 | 微信文章样式优化、可选云同步已披露，未因此重写业务 |

这条输入由 assistant 编写，明确匿名、当次使用、不要求跨会话保存；不是原句无追问成功，也不是 Baseline/Hybrid 配对。它没有实例/版本/源码包，不能算托管成功、重启验证或 Hybrid 默认切换证据。

历史本地检查：`2a54fff` 全量 **601 passed / 4 skipped**；`d6a6e8d` 浏览器清理专项 **12 passed**；SDK 9、Web 27、Expo 116/9 skipped，类型检查、生成稳定检查及 Web build 已通过。这些是历史结果；main 已有后续提交，接手需建立当前基线，不能原样宣称现在仍是同一测试数量。

## 5. 剩余工作与通过条件

| 顺序 | 工作 | 必须取得的结果 |
| --- | --- | --- |
| 1 | 唯一 Worker、运行版本、测试环境核对 | 进程、代码快照 SHA、Worker ID、数据库/schema 与测试记录对应；旧进程不抢新任务 |
| 2 | 独立部署闭环与 RT-10 | 自动选出的现成来源形成合法 AppManifest，实际构建/启动/核心验证/发布成功，返回真实实例 URL |
| 3 | RT-09 错误路径反馈 | 越界写操作仍拒绝；可纠正的工具错误返回反馈，不直接打断整个任务；实际再遇到时能恢复 |
| 4 | RT-12 状态与耗时 | 检索、准备源码、实现、构建、验证阶段可区分，不能实现阶段一直显示 retrieving |
| 5 | 官方部署与持久性 | 支持的官方镜像/Compose 沿项目 API 执行；需要数据的用例写入、服务重启后保留，清理仅处理登记测试资源 |
| 6 | 复用正反例 | 小偏差不改业务源码；明确核心缺口合理 B；组件组合 C 保留已满足能力；未确认合适来源不给 D |
| 7 | 人工核对、分类报告与可比评测 | 19 候选材料/算法结论可审阅；真正的人类反馈单独记录；同需求成功的 Baseline/Hybrid 配对和既有门槛核对 |

第 2 项先完成一个清晰、可控制的实例案例，然后再扩大范围。依赖登录、真实用户账号、收费或未支持平台条件的案例，保留 WAITING_USER/NOT_RUN；不要把缺这些条件的案例做成假 PASS。

601 项本地通过或一次外部链接成功不能关闭上述实例验收。完成本交接也不自动等于整个一期 `release_ready=true`；一期还有其他范围的真实验收。普通用户当前仍默认 Baseline，Hybrid 默认切换必须满足原有配对门槛。

## 6. 首要失败：是运行清单闭环，不是找不到仓库

历史独立部署 Job：`6e9bada3-56b3-4a3e-8c32-566ab5c1d848`，875.821 秒后 FAILED，错误 `生成未形成可验证的运行清单`。它实际运行在 **旧 be2e24c**，取到了 `leanote/markdown-editor-v2` 并走 B，不能说它证明最新代码仍有同一根因。它是诊断样本，应先在当前唯一 Worker 上复验。

已找到的关键边界：

- `backend/app/jobs/execution.py`：`JobExecution.generate_candidate()` 调用 `run_generation()`；当 `output.manifest is None` 且额度没耗尽时抛这个错误。这是症状出口，尚不是已证明的根因。
- 同文件 `generation_round_budget()`：总上限 40，为后置检查保留 6 次；已有收到但未 checkpoint 的模型轮需按当前实现核对。不得简单提高上限绕过问题。
- `backend/app/agent/loop.py`：`run_generation()`、`finish_implementation` 工具、FINALIZE、最后一轮/成功生产构建后的收尾。
- `backend/app/core/types.py`、`backend/app/runtime/manifest.py`：AppManifest/BuildSpec 与验证条件。
- `backend/app/runtime/official_deployment.py`：`plan_official_deployment()`、`can_execute_official_plan()`、`compose_manifest()`、`execute_official_deployment()`。

先从旧 checkpoint、工具记录和模型账本核对：最后阶段、总调用数、pending_calls、工具结果、是否提交 finish_implementation、返回参数是否合法、是否已有生产构建、是否反复自测/安装/生成、何时开始 FINALIZE、是否走了本可直接使用的官方材料。只看必要字段，别把完整私有对话和源码输出到日志。

根因确认后才写一个小修复计划，记录触发条件、拟改边界、回归测试、实际通过标准。若属于运行可靠性修复，明确与复用选路的边界，不能靠放宽 Source/Manifest/权限/预算/发布校验收口。

相关测试：`tests/phase1/test_agent_loop.py`、`test_default_execution.py`、`test_official_deployment.py`、`test_candidate_pipeline.py`、`test_runner_protocol.py`、`test_packaging_plan.py`、`test_gap_plan.py`。避免只测试一个内部 helper，必须包含实际执行入口的接线回归。

## 7. 必须保留的修正

- 新来源在 `algorithm.retrieval`；源码工具兼容旧顶层记录，严格绑定真实 commit。不要退回只查顶层 retrieval。
- `leanote/markdown-editor-v2` 的 `4b72a7679c5853f21d83271e5fadbdccf4ea5b38` 是 **commit**；tree 是 `b8b659c90a993c13ddab2fff90d118ec9a0e0535`。
- 原 `plan path must be relative` 是 write_file 使用 `../tmp/...` 或 `/workspace/...` 被拒绝，不是已确认的 Dockerfile/PackagingPlan 故障。不要允许 `..`/绝对路径，也不要破坏组件只读保护。
- 不要求保存不是禁止保存；交付/保存范围事实和真正业务验收分开；草稿和冻结阶段复用相同校验，真实功能/数据/权限仍必须映射。
- 查询保留功能类别词；新入口每轮最多补全 5 个唯一候选，保留其他命中为 UNKNOWN/PARTIAL；同任务最多两轮检索。
- 完整 `repo@commit:path` 引用必须匹配实际文件/quote；不能用虚构引用补 coverage。
- 外部候选的 UNKNOWN 访问条件可以实际验证，但不能假设 PASS；最多再验证一个候选，模型操作 ID 按 URL/来源区分；实际结果使用 `execution.app_id()` 并绑定实际来源。
- 官方材料优先根目录，不能让嵌套许可证挤掉 Web Compose，也不能把桌面构建文件当 Web 部署。
- 官方浏览器走受控公网连接、独立上下文、CORE 动作断言，关闭前清理路由；不传平台 token/code，不把 HTTP 200 当业务成功。

## 8. 私有配置与运行环境

用户已授权真实模型测试、没有模型费用总上限，Linux 主机只用于测试且允许安装组件。保留项目的 40 次调用和账本约束，不部署生产。授权持续有效，不为例行读取、测试或受控安装反复确认；缺失必要条件时集中提出具体缺项。

配置位置，只能本机读取，不能打印内容或写进仓库：

- 原始凭据文件：`/Users/bytedance/Downloads/1.md`。
- 私有配置根：`/Users/bytedance/.config/intellideploy/paired-api-2026-11-13/`。
- `providers.env`：供应商/GitHub 配置；`runtime.env`：测试 API/Worker/Runner/数据库配置。
- 测试账号：`paired-evaluator-20261113`；密码文件 `credentials/test-account-password`，相对上述配置根。
- 旧启动器：`scripts/start_runtime.py`，参数 `api`/`worker`；`scripts/start_external_final_worker.py` 曾用于唯一 Worker 验证，启动会记录 Worker ID 和 SNAPSHOT_REVISION。
- 原 API 地址：`http://127.0.0.1:9007`。
- 本次交接检查 **9007 和 18080 没有监听进程**，原 `.venv/bin/python` 测试进程也未发现。接手现场重新查进程/端口，不沿用旧会话 ID或 PID。
- 旧 `build/code-external-final/SNAPSHOT_REVISION` 仍为 `2a54fff0ab421464e44a690be38a7c64c78aa0ef`，明显落后于 main。不要直接启动旧 launcher 后声称测试了 HEAD。
- 当前 main 已包含 Alembic `0014_community_posts.py`。先识别受控测试数据库、核对 schema head；旧环境可能需要升级，不能 create_all、降级或迁移未识别的数据库。

Linux：`ssh zhangruizhe.elliottt@10.37.85.173`；远端测试目录 `/home/zhangruizhe.elliottt/intellideploy-paired-test-2026-11-13`。不修改企业 SSH/Kerberos 策略，不委托 Kerberos 凭据。地址、权限和健康需现场核对。

历史转发：本地 14443→远端443、19443→9443；远端19000→本地9007、15000→本地15500。浏览器代理旧监听 18080，对应 `scripts/test_site_proxy.py`。依赖代理、TLS registry、BuildKit 和 Runner 都需实际检查，不能只恢复 API 即认定部署就绪。

上次 Runner digest：`sha256:f8ec3d303f2af187b228243348fb43e57036b644113df8bf01ec39b3edf5bcba`，这是历史值，不保证包含当前全部运行时修改。比较镜像代码/协议与本次修改后再决定是否更新；更新受控 Runner 要保留原配置与回滚副本，不能覆盖挂载数据或凭据。

## 9. 复验操作顺序

1. 保存 HEAD/status/脏文件哈希。检查配置文件是否存在，只显示脱敏的环境身份。
2. 查 API/所有 Worker/端口/队列和 MODEL_CALL 的 REQUESTED/UNKNOWN。不要用 `pkill python`，不要盲停正在处理不确定上游或工具副作用的 Worker，不删除旧任务/账本来清空问题。
3. 使用明确隔离的干净代码快照，记录实际 SHA。API/Worker/Runner 的版本和数据库 schema 必须匹配；一次受控队列仅保留一个目标 Worker，防止旧 Worker 抢任务。记录 Worker ID 与实际 job 对应关系。
4. 当前专用本地 PostgreSQL 上做基线；数据库测试串行运行。上次同时运行两个 pytest，fixture 的 TRUNCATE 造成支付/实例测试误报，不能重复。
5. 先复现 RT-10 并定位，再 RED→最小修复→GREEN→相关集成回归。不要轮番猜测补提示词并重新付费跑完整任务。
6. 确认 Runner/Builder/运行目标健康后，通过 API 创建独立部署任务，不指定或伪造路线。记录 prompt、预算、实际 Worker SHA、来源/commit、官方资产、状态/阶段耗时、所有调用数量/费用状态。
7. 一个实例真正通过后，再执行数据持久性、小差异、B/C 和无合适来源案例。负向 fixture 与真实结果分开；检索不足只能表述未确认，不能宣布不存在合适仓库。
8. 人工核对材料准备好后标待真实人工反馈。没有人类输入，不冒称审核完成。
9. 只有同一句、同交付要求、同环境的成功任务才做 Baseline/Hybrid 对比；优先串行运行，补重复/交叉顺序，遵循现有 `summarize_pairs` 门槛。官方链接与实例任务不是耗时配对。
10. 更新原计划勾选、进度、runtime issues、新验收文档和脱敏 JSON，保存旧失败记录。独立提交自己的文件，不纳入用户 WIP，不 push。

建议复验输入，分别记录，不互相冒充：

- 原独立部署输入：`我要独立部署一个现成 Markdown 编辑器，可以编辑并实时预览 Markdown。外观不同可以接受，优先用仓库自带的部署方式，不要从头生成。`
- 明确匿名当次用例：`独立部署一个现成 Markdown 编辑器，只需要匿名的当次编辑和实时预览，不要求文档保存、跨会话恢复或应用账号。外观不同可以接受，优先仓库官方的Web部署方式，不要从头生成。`
- 已成功官方服务输入：`找一个在线 Markdown 编辑器，能直接编辑和预览 Markdown。只需要当次编辑和预览，不需要跨会话保存；优先给免注册的官方服务链接，不需要自己部署。`

不能偷偷替用户回答保存/权限追问来把原句做成成功案例；可单列明确条件的测试用例并注明作者和范围。

## 10. 证据与验证命令

私有证据根：`/Users/bytedance/.config/intellideploy/reuse-first-2026-11-13/`，旧系列另在 paired 配置根的 `reports/`。`old-worker-audit.json`、`original-19-audit.json`、`self-hosted-minimal-final.json`、`official-external-final.json` 与历史 attempt 目录均已存在。旧 19 候选核对是 assistant audit，不是 human review。

`run_minimal_acceptance.py`、`run_official_final.py`、`export_evidence.py` 是旧测试辅助脚本。先读后用：其中含旧快照标签、输出文件名、测试账号和预算约定，直接复用可能覆盖记录。为新试跑创建唯一目录/文件，保存实际版本，不让脚本的预期 SHA 覆盖实际 Worker SHA。

常用检查，在确认专用测试数据库之后执行：

```bash
PYTHONPATH=backend .venv/bin/pytest -q tests/phase1/test_agent_loop.py tests/phase1/test_default_execution.py tests/phase1/test_official_deployment.py tests/phase1/test_candidate_pipeline.py --disable-warnings
PYTHONPATH=backend .venv/bin/pytest -q tests/phase1 --disable-warnings
npm --workspace @intellideploy/api-client test
npm --workspace web test
npm --workspace web run typecheck
npm --workspace frontend test
npm --workspace frontend run typecheck
git diff --check
```

按改动范围选相关回归，所有数据库测试串行。修改 API schema 后运行 `npm run api:generate`，检查重复生成稳定及两端类型。Ruff 本机之前用 `uvx ruff check --select F <本次实际修改的文件>`；不要借修复展开仓库全量格式化。全量通过后没有新增变化/失败/未决问题就不要不断重复宽泛测试。

## 11. 最终交付标准

给用户简短、可核对的结果：修改了什么；实际来源和交付方式；成功实例 URL 和核心验证/持久性证据；哪些真实案例 PASS、哪些 WAITING/FAILED/NOT_RUN；已知/UNKNOWN 费用；当前默认算法及是否满足配对门槛；提交与文档路径。

不要把“代码已写”“找到仓库”“工具执行完成”“Docker build 成功”“官方链接成功”任一单点等同整个独立部署闭环。完成可自动推进的剩余工作后，把真实人工/外部条件缺口明确交给用户，不能虚构完成。
