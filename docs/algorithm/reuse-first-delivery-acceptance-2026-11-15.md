# 复用优先交付接续验收

日期：2026-11-15。按交接在 main 单 agent 顺序执行，不开 worktree、不 merge/push。真实结果以对应 API 任务、实际 Worker 身份、数据库和受控 Runner 为准。

## 接手与环境基线

接手 HEAD 为 4ca5afbef491316609f792a2f5f7219958ac5cbb，工作树干净；社区和移动端合并已保留。接手记录及关键文件哈希保存在本机私有 evidence 目录，没有恢复交接中的旧 WIP 哈希。

9007/18080 起初均无监听，没有 API/Worker/排队或运行任务。识别 intellideploy_paired 为本机 55444 的受控 PostgreSQL17；备份后从 0013 升到 0014。55432 为其他移动端 fixture 数据库，未清空它。回归使用新建 55446 的隔离 intellideploy_test，数据库 pytest 串行。

账本接手时为 699 个 METERED 模型记录、1 个旧 UNKNOWN、0 个 REQUESTED。旧 UNKNOWN 请求和历史任务未删除或重放。模型调用上限仍为40。

受控 Linux Runner 当前代码035dfc615d8035da6281308da0382dd295b947b7，镜像digest sha256:823d9ab19e9b5bd189f77456ec130f491fd5fc003a9677ad01450cd8d23edca8。旧容器、配置、卷、网络与限制均保留；BuildKit v0.16.0，Compose v2.29.1，Linux AMD64。Worker与Runner版本分别记录，Worker身份由实际启动日志和任务lease绑定，不采用启动器预期版本替代。

## 已确认的故障与修复

| 提交 | 实际问题与修正 | 验证边界 |
| --- | --- | --- |
| 718a049 | 写文件路径拒绝在工具反馈前抛异常；现在拒绝并返回可纠正反馈 | parent/absolute/组件只读边界均保留，Runner真实入口回归 |
| 1c1bd4d、822f22b | 连续交付约束和外观差异接受条款误拒绝；按条款校验并指出具体事实ID | 草稿与冻结共享校验，真实业务事实仍须映射 |
| da47e3b | 交付说明被独立添加为软件CORE，造成假业务缺口 | 冻结前拒绝只有交付事实支持的新增软件检查；旧冻结要求不删除 |
| 9f50d05 | 新修复轮继承FINALIZE，只剩提交工具 | 只在新修复轮恢复IMPLEMENT，同轮恢复保持阶段与已完成工具 |
| 285d5cd | 实现一直显示retrieving，耗时尾段归给failed | 准备/实现/审阅/构建/启动/验证/发布事件及诊断耗时已接入 |
| 0072ad0 | Web交付用词挤掉真正编辑器候选 | 功能类别排序，不改变5个深读上限或丢弃UNKNOWN命中 |
| e1245f2 | PNG/字体、README注释、源码token表达式被误当危险二进制/挂载/凭据 | 真实挂载、伪装ELF、明文凭据继续拒绝 |
| 03ff135 | 官方镜像tag在digest解析前被Review拒绝 | 现有Runner先解析prebuilt镜像，保持Compose关系和卷 |
| 465fb7c | 审阅返回DEPLOYMENT非法类别直接终止 | 一次严格结构纠正，BLOCKING不能删除或降级 |
| 009c7ea | 读取不存在配置留下STARTED并HTTP500 | 已知无写入的读取错误返回COMPLETED失败反馈；未知写/命令不吞掉 |
| c4b18b9 | 官方软件就绪检查套用/api/health | 官方入口/作为就绪探针，业务与发布验证不降低 |

旧6e9bada3与当前5ac82cd6都曾提交合法Manifest，后置审阅阻塞时已用了37次调用，预留6次使下一轮为0。缺清单是最终症状，不是找不到仓库。上述修复减少不必要修复和纠正新修复轮阶段，没有提高调用上限、删冻结验收或跳过审阅。

## 本次真实API记录

使用普通POST /api/apps，未指定路线或伪造来源。每次试跑保存在新的私有文件，没有覆盖历史证据；脱敏记录见 [2026-11-15 JSON](evidence/2026-11-15-reuse-first-api-runs.json)。

| Job | 实际运行SHA | 结果 | 到达点/阻塞 |
| --- | --- | --- | --- |
| 493b41f0-b99a-4cd5-a218-4c914dd6d001 | 4ca5afb | FAILED，14.168秒 | 原句需求事实映射 |
| 7f6341d9-e6a9-4e78-a0f4-2f01f110f09f | 4ca5afb | FAILED，16.198秒 | 明确匿名当次用例的事实映射 |
| b03d7d34-58b7-4364-b267-7a4d52405712 | 1c1bd4d；回答后03ff135 | 先WAITING_USER，后FAILED | 人类回答需要保存且仅本人登录；B选tui.editor，最后读取不存在配置失败 |
| 5ac82cd6-a9a3-4f70-887f-fc49ee8bf130 | 1c1bd4d | FAILED，351.310秒 | leanote主体已提交清单；安全误报后修复0轮 |
| 33a3629c-df05-4a6a-bd5b-afb436170048 | 0072ad0 | CANCELLED，152.229秒 | StackEdit官方Dockerfile；确认安全误报后API取消，已计量在途响应 |
| 91134229-64cf-4781-938b-084977a454b0 | e1245f2 | FAILED，10.183秒 | 外观差异接受条款误拒绝 |
| 5a815e84-d92b-4b39-bcd3-de990c24209b | 03ff135 | FAILED，135.796秒 | StackEdit官方Dockerfile；审阅分类不合法 |
| 128edaa4-8cf2-40a0-91ad-3d2e770b4b05 | 009c7ea | FAILED，720.585秒 | RPC超时后仍在构建；后续只读核实npm Git依赖失败 |

原句与回答保留：原独立部署输入随后由用户回答“需要保存，且仅本人登录后可访问”。匿名当次编辑用例由assistant明确测试条件编写，不能冒充该原句成功。历史doocs/md官方链接成功仍保留，但不算本次独立实例或重启证据。

当前多轮真实API自动选择 https://github.com/ThisIs-Developer/Markdown-Viewer ，commit d7b51b4b42010168d5ef15c0a8576ff37127668c。沿用根docker-compose.yml和nginx Dockerfile。仅补全index.html实际引用但官方COPY遗漏的两个根JS，业务源码保持原字节，适配记录保留。该来源不提供账号和持久存储，不能充当用户“保存、仅本人登录访问”原句成功。

StackEdit 128edaa4的官方构建最终因Git来源依赖认证失败，真实失败保留，不再标记仍在构建。Markdown-Viewer d4213e7f候选全部CORE通过，但临时live访问策略阻止匿名验证；77b9aa4e候选通过且live编辑/预览通过，首次页面就绪检查失败。上述结果均未交付成功实例。

截至e28f3d0：修复已包括新修复轮FINALIZE恢复、可纠正工具错误反馈、阶段耗时、部署材料复用、平台密钥命名、隔离网络候选地址、真实HTML控件证据、浏览器输入值、临时访问权限及网关就绪。7a30ec4b候选A1/A2/A4通过，A3因列表文本多匹配失败；e28f3d0只在多匹配时按原期望文字缩小定位，重复目标仍拒绝。实际Chromium和pipeline回归26项通过。

新任务817de5cc-33d3-4c50-9cb8-e63b625059ac实际Worker b83ab326-f71e-454f-9302-a09626432f0b运行e28f3d017be2de01dc0c4f25f87b04815687fdad，54.736秒FAILED，源码准备时SSH转发已断开，Runner尚未获得工作区；仅WORKSPACE AVAILABLE、remote_uploaded=false，不盲目重放。现场重连后Runner健康ready/builder_ready/runtimes_ready均true，实际镜像与模块hash已复核。终态和报告见脱敏JSON。

## 验证与尚未通过

接手4ca5afb后端623 passed/4 skipped；03ff135后644 passed/4 skipped；009c7ea后650 passed/4 skipped。新增c4b18b9就绪专项与Runner共23项通过。当前e28f3d0完整后端679 passed/4 skipped（145.02秒），最新实际Chromium与pipeline专项26 passed。SDK10、Web27、移动端269/2 skipped；两端typecheck通过。移动端全量必须配置交接的INTELLIDEPLOY_FIGMA_SOURCE；未设置时18项源检查失败，设置后通过，未修改原设计。

真实独立实例、官方Compose沿用与最终CORE已在72a456b2通过，实例URL为 https://759ee98f-a111-46b3-ac82-2b722ff9ca64.apps.intellideploy.test 。其软件用例为匿名当次编辑，平台默认实例归属所有者：实际无平台登录403，所有者通过项目API登录码访问后编辑/实时预览PASS。不能写成公开匿名URL或原句保存/本人要求完成。服务器卷写入重启、原句持久化与本人访问、B/C完整交付仍待验收。19候选材料已准备 [人工核对表](reuse-first-human-review-2026-11-15.md)，没有真正的人类逐项反馈仍WAITING_USER。没有同需求同交付同环境的成功Baseline/Hybrid配对，不切换普通用户Hybrid默认。

费用保存实际token及父账本单位；没有供应商权威账单时不把本地单位冒充人民币发票。旧UNKNOWN费用不计免费。最终状态仍 release_ready=false、hybrid_default_ready=false。

接续修复：fcfd913保存可核对的构建结果，仅在POST结果丢失后读取一次已完成结果，未完成/未知不重放；07b0b4e识别真实WTFPL分发许可；18e3446保留脱敏的Git来源依赖失败；4c84312接受明确放弃的保存/恢复/账号范围列表，不放宽真正权限验收。Runner已更新到18e3446镜像sha256:ecaea45f0d745646a8db5943f8f4407780a1c9afcc7ef619ed30c72e01a8e20d。镜像标签和运行中service.py哈希核实该版本；旧容器配置的revision label仍为009c7ea，不能当实际代码版本。

新增接续证据：f1a47a10在a77889f上通过普通API自动选中Markdown-Viewer/d7b51b4b42010168d5ef15c0a8576ff37127668c，沿根Compose完成真实镜像构建，未进入实现模型循环；候选启动前因平台密钥引用下划线校验失败，67.052秒FAILED，CORE仍NOT_RUN。9b847ba修复该平台契约，54项回归通过，Runner对应镜像sha256:74e4416d9ef7a70043700a8d3cdce89c018a9b5c788f55af55c6ca6586b68837，实际运行模块hash与源码一致。测试浏览器代理仅放行两个登记CDN，公网解析及固定IP仍校验；marked/CSS真实200，私网/未登记主机403，完整CDN预检不冒充业务验收。

## 最新启动时序回归与真实复验

7fad7f9b-7466-423c-9936-2ca1d51a0454在e28f3d0上真实沿官方Compose构建、启动；A1匿名编辑PASS，A2第二段文本接在恢复内容后而失败，API取消后123.738秒CANCELLED，在途模型响应全部计量（15次），没有强行停止Worker。源index.html/script.js与前次保留字节hash一致；保留源码本地重复10次通过，不能据此宣称实际API成功或上游功能缺失。

源码异步初始化末尾明确设置data-app-ready=true，但旧检查只等待页面load。6e2afe3为入口真实引用的安全本地脚本识别该就绪声明，在每次导航后加等待前置条件，原动作/actor/期望文字全部保留；实际JobExecution与Chromium延迟恢复回归RED→GREEN，59项相关回归及4项外部/绝对/parent/未引用脚本边界通过。新普通API任务19e2c166-2a23-473a-b867-7f3531771434实际Worker d5265f75-da4a-4f6b-909e-b234f107cde6运行6e2afe32292772065b423132c692d29c75eb1cd1，正在复验，未计PASS。

19e2c166的候选A2连续编辑和粗斜体实时预览PASS；A1在输入前把textarea的placeholder当正文值，未执行后续业务动作。API取消保留样本。c45cd9c保持request-only检查不加浏览器就绪前置；b7523da在编译阶段纠正实际placeholder与value混用，输入后的同字面值仍合法。66项相关回归通过；6e2afe3全量684 passed/4 skipped；SDK重新生成并build通过，生成文件无漂移。最新版本全量与普通API任务仍在执行。

最新b3a7b28完整后端688 passed/4 skipped（145.17秒），文本断言schema正式加入minLength=1，合法fill空串保留，SDK生成稳定且Web/移动端类型检查通过。43b93ec0在检索前FAILED（12.183秒）：实际草稿把明确外观让步标为FUNCTION，未映射被拒；该样本不证明部署失败。新小修复接受FUNCTION/EXTERNAL中的精确视觉让步句，混有账号/权限/真实业务的句子仍拒，冻结与草稿共享同一规则。

9981cfeb在475679e上67.007秒FAILED，尚未启动候选：两次检查计划先返回无依据的空白正文断言，再改成placeholder正文断言。a0c5e2d只对匿名、全部非私有且没有初始/默认/空白业务事实的控件，使用同actor/同selector已有的非空测试输入，替换为实际fill及值断言；其余业务动作与冻结CORE保持，readonly实际Chromium仍失败。私有/初始值要求保持原严格路径；checkpoint保留转换前后，原模型响应和费用不改。71项相关回归及真实Worker入口audit存储回归1项通过。新普通API任务0917b977-97f0-4cf8-832a-d9a623fc89e3实际Worker15947440-c95c-4be8-af63-45d297ad1bc0运行a0c5e2d4d0097e7706050b5ba950228772481071，正在复验。

## Linux发布阶段新证据

0917b977候选A1/A2全PASS；生产Compose实际启动nginx与platform-gateway，但release.json/候选URL未形成，live浏览器未执行，API取消103.376秒CANCELLED。原发布异常被包装，无法从该旧记录证明其具体异常类。独立登记的受控诊断（不算API验收）在同一失败实例的网关重启期间实际复现urllib的ConnectionResetError；远端脚本回归复现RemoteDisconnected未被捕获。d321391补有限只读就绪重试，11项Linux回归通过。

该诊断还观察Docker自动发布端口10002→10003，旧端口探测失败；登记Host在新端口返回403，服务恢复。acfbad9先固定实际分配的127.0.0.1端口到持久Compose，再仅重新应用入口服务，环境与卷保留；脚本和命令顺序回归通过。当前Linux目标CLI Docker20.10.24+dfsg1、Compose5.4.0；不能把旧工具版本写成现场事实。有效SSH配置gssapidelegatecredentials=no，未改变策略。

新普通API任务72a456b2-8664-4514-a500-d0c21a54cffd，实际Worker2ef38d39-d98c-4851-8c7e-03d97f6c7237运行acfbad9e300b92762935fe138327111dd34a3d51。当前全量和真实交付在执行，未计SUCCEEDED。

公开报告绑定修复1fd22d4：候选checkpoint与最终release的attempt_id不同；现在只接受同job/app/version、相同instance/URL/operation/report及真实Manifest哈希的SUCCEEDED release。30项接口/发布回归通过；对同一真实72a任务重新GET报告已A1/A2/A3全PASS，无模型重跑。原NOT_RUN接口快照保留。

原句后续15f26c64在1fd22d4上101.753秒WAITING_USER；无source选中、无D、软件报告NOT_RUN。保留真正用户的保存/本人回答与assistant操作续句。4195eed保留同来源已验证的能力和B/C引用，只把无证据声明保持UNKNOWN；c7b3ef0保留真实GitHub topics，避免Jetpack Compose被当Docker提示。34项检索/评估/路线回归通过，SDK生成稳定且两端类型通过；原句通过正常消息API继续、无强制路线/新业务回答，Worker ee986050-c7b3ef0认领原job新lease generation2。

受控实例STOP de27e2bb成功，初始START因PRICE_UNAVAILABLE拒绝。仅已识别paired测试库补入既有fixture标准非零1/1000运行参考价格，实际供应商托管费用仍UNKNOWN；模型价格未改。后续START 5b75c093成功，实例保持原URL，实际固定回环10004；额外浏览器复核与存储范围分别记录。此参考价格不构成真实人民币成本或Hybrid费用门槛PASS。

2026-11-15最新核对：463f1cd后端全量709 passed/4 skipped（157.42秒），无随后产品代码变化。原句后续15f26c64最终FAILED，合法generation_manifest已提交但登录/隔离/实际存储代码没有形成，候选审阅正确拒绝；38次METERED，预留后修复没有可用轮数，最终“无运行清单”是症状。旧失败与追加操作消息分别保留。明确服务器保存的待办独立测试b589fc65为WAITING_USER，仍无确认合适来源、无D；不得记服务器卷重启或私有持久化PASS。72a独立实例与API STOP→START同URL编辑/预览PASS，平台所有者登录可访问、未登录403；原句保存/本人要求、服务器卷、C实际组合、19候选人类反馈及成功同条件Baseline/Hybrid pair仍未完成。运行参考价格只用于受控测试预算和账本，供应商实际托管费UNKNOWN。release_ready=false、hybrid_default_ready=false。

## 2026-11-16 人工基线后的 A 候选复核

人工已对 19 个候选完成标注，标注只用于测试和评估，没有进入 `CandidateAssessment` 或 `ReuseDecision` 等运行时模型。曾尝试的能力加权排序在该私有笔记样本上将两个 A 候选提到前 2，但对文件、博客、搜索等其他需求有明显过拟合风险，已由 `fd379cb` 完整撤回。因此 Top-5 recall 1.0、precision 0.4 只是已撤回方案的历史重放结果，不代表当前算法。

`editinghero/AstralNotes-Android` 固定在 `7b9150cbba8146fa940dc94324eb6a73c7ef4dab`，仓库 README 明确给出官方 Web 入口 `https://astralnotesweb.pages.dev/`，本次公开只读检查返回 HTTP 200。源码中有 IndexedDB 本地持久化、Firestore 同步、Google 登录、按 `user/{uid}/notes` 存储、创建/更新/删除及私密保险库证据。但官方页允许未登录的本地使用；“登录后不同账号隔离”和服务端重启后的真实行为仍需真人账号/真机验证，当前只能记 `WAITING_USER/NOT_RUN`。

`Nisheet-Patel/NOTE-IT-APP` 固定在 `ef24b419439d2e6f092dd4a50b6ca6647fd2f15d`，源码存在 Flask-Login、密码哈希、按 `user_id` 查询和校验、笔记新增/修改/删除、SQLAlchemy 提交证据。但最后提交时间是 2023-05-23，依赖锁定 Flask 2.0.2，数据库固定为本地 SQLite，只提供 Procfile 而没有当前可验证的自托管材料，README 中的 PythonAnywhere 演示已返回 HTTP 404。因此它是有改造价值的源码候选，不是当前可直接交付的 A 成功样本。

本轮未启动普通 API 真实任务：本机 API/Worker/Runner 端口均未监听，专用测试 PostgreSQL 也未启动，Docker daemon 不可用。这不是算法失败，但也不能记真实 API `SUCCEEDED`；证据保持 `NOT_RUN: CONTROLLED_LOCAL_SERVICES_UNAVAILABLE`，不使用强制候选、强制路线或历史任务替代。

## B/C/无解分类验收准备

已固定三个互不冒充的案例：B 要求在私有笔记主体上只补每日摘要，并保留登录、CRUD 和账号隔离；C 要求真实绑定私有笔记与联网检索两个来源；无解案例明确禁止从头生成，找不到时必须保留最接近候选和缺口。

验收器现在要求 B 必须有带 40 位提交的实际主体来源且完成托管交付；C 必须有两个不同 URL、不同角色、固定提交的来源且完成托管交付；路线不匹配不再被记为真实交付成功。无解记录必须处于 `WAITING_USER`、无来源/无交付结果、`allow_generation=false`，并保留检索候选或缺口证据；它可以通过分类验收，但不计入“已交付成功”。

三条普通 API 真实记录尚未执行，原因与上节相同：受控本地服务未启动，当前仍是 `NOT_RUN: CONTROLLED_LOCAL_SERVICES_UNAVAILABLE`。B/C 没有产生真实产品结果前，不向人工索要“是否保留已有能力”的结论；待两条交付产生后，只需人工审核 B 和 C 各一条产品结果。
