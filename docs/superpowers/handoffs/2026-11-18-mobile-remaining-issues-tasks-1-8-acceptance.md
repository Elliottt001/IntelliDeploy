# 移动端剩余问题：Task 1–8 实施交接

日期：2026-11-18。Inline Execution，单 agent 串行，仓库主目录 main。基线 167b641，代码交付 008d1bc。只执行用户指定的前八项；Task 9–16 未实施。release_ready=false。

Spec：../specs/2026-11-18-mobile-remaining-issues-design.md。
Plan：../plans/2026-11-18-mobile-remaining-issues.md。

## 前八项交付

| Task | 实际结果 | 验收边界 |
| --- | --- | --- |
| 1 | 补完整 schema-valid 公开帖子/用户/额度夹具，采集模式及 provenance；page 47 实际停在提交态；26 状态采集无页面错误 | fixture，不是线上数据或批准基线 |
| 2 | 显式可选 capability 输入、字段/时间/hash/路径验证、错误正文脱敏；缺历史文件仍产出完整 26 状态汇总 | 未选择真实 API 快照，保持 NOT_RUN；源严格汇总 INCOMPLETE |
| 3 | submitting/queued 分开；源 frame 与 fixture 共用映射；保持真实阶段、取消/回答/暂停/交付门禁 | 不按定时器推进任务，不伪造生成/发布 |
| 4 | collect/approve/regression 及原稿/product 分离，批准绑定 26 个状态、hash 与输入；实际缺批准时拒绝回归 | 没有创建 product-approval.json 或正式产品基线 |
| 5 | 修记住我换行，窄屏/大字号分行与实际增高，独立点击区与可访问名称；保留主视觉并核对首页/字体/源动效 | 浏览器适配和源样本通过；真实系统字号/键盘仍属于后续设备验收 |
| 6 | 修商店胶囊文字换行/裁切，保持源字形起点、字号和表面；核对产品/广场源布局、内容及分享行为 | 原稿严格比较仍有差异；保留完整属性未验证状态 |
| 7 | 辅助页滚动布局和标题，设置原地重试/账号隔离，原生首页关闭重复 Stack header；旧四字段注册/禁用入口测试改为实际契约 | 原生 header 为行为单测，设备运行不记 PASS |
| 8 | 邮箱恢复重发/冷却、八位码及 UTF-8 边界、敏感输入/离页清理；服务端 Retry-After 与 CORS、客户端/OpenAPI 同步；条件清除旧凭证保护不同/新账号 | 没有实际 SMTP 投递；短信依用户要求排除，手机号登录保留 |

## 实际验证

| 检查 | 结果 | 本地日志 |
| --- | --- | --- |
| 最终前端关联单测 | 130 passed，19 files | final-unit.log |
| 最终 TypeScript | PASS | final-types.log |
| 隔离本地 PostgreSQL 恢复测试 | 8 passed | final-backend.log |
| API client | 12 passed | final-client.log |
| 提交/阶段/源 frame 专项 | 80 passed | task3-e2e.log |
| 登录/首页/胶囊/查询专项 | 18 passed | task5-6-green.log |
| 设置/隐私/通知/辅助页/旧注册契约 | 18 passed | task7-e2e.log |
| 最终恢复/登录专项 | 12 passed | task8-ui-green.log |
| 扩大的移动回归首次运行 | 97 passed，6 failed | final-mobile.log |
| 过时断言修复后，两受影响文件完整复跑 | 31 passed | final-regression-repair.log |
| 源状态收集 | 26 records，零采集失败；严格属性结论 INCOMPLETE | mobile-remaining-source-final/records.json |
| 原稿像素比较 | 2/26 PASS，24/26 FAIL | final-compare.log |
| diff whitespace | PASS | git diff --check |

以上不是将多个重叠测试数量相加得到的完成率。首次扩大的六项失败均为旧 P0/P1 的禁用/旧登录断言；失败记录保留，修复后对应文件整体通过。已有 Expo/RN 兼容提示、颜色环境和 Python 弃用提示保留；本轮未升级依赖。

## 视觉与源记录

[逐页审计](../../../.superpowers/sdd/2026-11-18-mobile-remaining-issues/visual-audit.md)及同目录 visual-audit.json 覆盖 26 个正式状态、4047 个原始节点、182 个视口快照。

固定 Figma 源 hash 为 378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e。原参考、MAE 0.08 / changed ratio 0.03 / channel delta 32、状态栏/外边/设备圆角 mask 没有放宽。

严格像素 FAIL 同时可能包含真实业务文案/数据、未开放说明、光学和未验证源属性；不能把所有差异都归因于业务数据，也不能把局部路径/颜色/字体通过称为整页源属性通过。产品截图批准与正式回归基线仍在 Task 15。

- 参考/actual/overlay/report：frontend/artifacts/figma/mobile/。
- schema 与版本绑定的候选：frontend/artifacts/figma/mobile/product-candidate.json。
- 45 张辅助页短屏图：frontend/artifacts/figma/mobile/supplemental/。
- 最终逐节点/视口记录：frontend/artifacts/mobile-remaining-source-final/。
- 运行日志、基线副本与 manifest：[本轮证据](../../../.superpowers/sdd/2026-11-18-mobile-remaining-issues/)。

源采集和普通页面图在最后的会话归属修复前完成；该修复没有改变绘制/fixture/源映射输入，之后已重新运行相关类型、单测和真实浏览器会话测试。各文件保留自身 producer/采集时间，不改写成最终构建的设备证据。

## 执行中的具体纠正

- 旧注册页已重定向，因此按统一 exchange、错误输入保留和 safe next 重新验证；没有删除鉴权/权限/公开边界断言。
- 胶囊文字使用内部剩余宽度，保持 glyph 原点/字号；旧文字框宽度断言改为源表面内的可读约束，图像比较阈值不改。
- 重发测试夹具补齐真实跨域 Retry-After 暴露，并在响应完成后推进虚拟时钟，仍验证完整两分钟窗口。
- 恢复账号 A 不再清掉当前 B；先读真实会话账号归属，再在串行存储队列原子比较旧 token 后清除；旧 401 使用同一条件清除。
- capability/approval JSON 解析错误不回显文件正文。
- 按单 agent 要求进行 Inline 自审，未称为独立 agent 评审。没有新增只镜像 style 对象的浅层测试，使用实际浏览器滚动/触达和 native-bootstrap 行为测试。

## 尚未在本轮执行

Task 9–16 的必要依赖/原生重建、自动设备操作、真实显示帧/长期性能、系统字号 1.3/1.6、SMTP/TLS 收发、具体截图批准及整轮最终验收没有在本轮执行。不得据此说移动端所有问题或生产发布已验收通过。

开发库未迁移、未部署、未 push、未发邮件、未创建/切换/删除 worktree；既有五个未跟踪原生制品目录保留。本轮测试服务由 Playwright 管理并在结束后关闭。
