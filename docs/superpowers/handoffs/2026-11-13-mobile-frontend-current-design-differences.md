# 移动端前端与 Figma 设计稿的当前差异

原记录日期：2026-11-13；本轮更新：2026-11-15。本轮修复已提交为 `68a17f5`，并通过 `22b4938` 合入本地 `main`。既有移动端worktree和证据保留；未推送远端或发布。详细结果见[main集成记录](2026-11-15-mobile-main-integration.md)。

范围：登录、首页、商店/榜单、Mibo、产品和广场，共26个既定正式状态。用户已批准广场位置、漏项、逐页细节和手机尺寸适配修复，并追加授权补齐现有数据库内容展示需要的后端/API。旧“仅前端”限制不再适用于这些必要接口改动。

## 当前结论

本轮已接通真实帖子，修复广场偏移和漏掉的源界面元素，以及首页、登录、Mibo、产品、商店和输入框中发现的细节/适配问题。数据库里的业务内容通过接口读取，没有复制设计示例或种子记录到前端，也没有重新 seed 或覆盖用户数据。

实现和组件核对记录不等于Figma专有算法逐像素一致、全部原生设备验收或发布成功。源数据/运行时测量中无法唯一匹配的节点仍保留未验证状态，不把若干关键组件通过改写成整页严格通过。

## 逐页变化与剩余差异

| 页面 | 本轮完成的修改 | 仍存在的边界 |
| --- | --- | --- |
| 登录 | 原生界面文案按有效文字覆盖使用RegularL3/SemiBold；实际源插画按339×189.740463比例适配窄屏，375参考保留x33/y98；Web与原生树使用一致的源尺寸/输出视口，原生横纵缩放经CPU像素检查。保留已实现的输入细描边、字体和44pt操作目标。 | 原生真机字体、键盘、安全区和专有玻璃逐像素效果仍未验收。 |
| 首页 | 窄屏词云保留303pt源画布和命中区域，避免只缩裁切框；长用户名可完整横向阅读，不挤压问题和Mibo入口；广场展开卡读取真实最新公开帖子，支持加载、重试和账号变化后的恢复。 | 收藏容量、热度、资料完善度没有真实数据供给；最新帖子不宣称热帖排名。 |
| 商店、榜单 | 补齐APP分类/筛选的源胶囊、字体和内阴影，分类/筛选明确禁用；后层卡片长名称/作者/摘要约束在源槽内，选中卡与详情保留完整内容入口；五宽度、真实分页/搜索/收藏、错误重试和大字体榜单说明已回归。 | 图标/预览字段为空仍显示占位；评分、热度、奖项无存储/接口；榜单按更新时间而非虚构热门排行。点赞纯界面动作仍无持久化接口。 |
| Mibo | 窄屏问候与对应状态使用同一源相对锚点；提交中的标题使用源Alibaba PuHuiTi2.0 Medium字体，其余对应状态保留源字体；多行输入在容器内增长/滚动，保持发送44pt和原首行基线。 | 固定设计步骤/依赖示例由真实Job/Conversation替代；不以AFTER_TIMEOUT推进任务或伪造成功。真实设备/GPU/长期性能未验收。 |
| 我的产品 | 底部文案按源PingFang Light字重；源文件夹、五槽位、开合、分类分页和账号隔离完成回归。 | 继续按用户已确认语义默认“我创建的应用”；收藏为空时不填设计示例；缺图标仍按真实名称占位。 |
| 广场 | 375参考发现流从错误x42修正到源x21/y188，拖动终点x−73；补源标题旁控件、下方话题表面及滑动指示器；普通正文按源16行距、较高正文保留19.5，时间和页头按源Medium字重，边框不再挤偏正文坐标；控件可见尺寸与44pt命中区分开，五宽度/不对称安全区不重叠；真实作者、时间、标题、正文和标签接入，超过前三槽的帖子也有完整阅读和分页入口。 | 十大排行、搜索/通知和精选业务没有对应能力，源控件/话题表面明确不可用；不伪造精选白皮书、作者、阅读数或社交统计。 |

## 数据与接口

- 新增 `GET /api/community/posts`：只返回PUBLIC帖子及公开作者名、标题、完整正文、标签、时间；隐藏帖子与邮箱/凭据不外泄。按时间和ID稳定分页，非法cursor/limit安全返回422；共享OpenAPI与客户端同步。
- 开发库真实6篇PUBLIC帖子经只读数据库→本地HTTP API→浏览器DOM逐字段比较通过；首页最新帖子标题/作者/正文也一致。广场匿名读取；首页验收只用了导航鉴权fixture，不代表真实登录已验收。
- 原4条应用详情500已修复：接口补充真实存在的 `EXTERNAL_CALLBACK_UNSUPPORTED` 停止原因，详情返回200但保持STOPPED。前端说明外部回调不支持并禁用误导性的“恢复运行”，不会将外部资源伪装成平台运行中。
- 普通公开应用、本人应用、收藏/最近使用仍按原接口及账号权限分别读取。此轮没有新增评分/点赞数/热度模型，也没有改写已有内容。

## 验证记录

- 前端源数据及真实Pydantic DTO单测：268/268通过，无跳过；typecheck通过。
- 移动端非截图完整回归：最终199/199通过。此前1项重试检查因动画指针漂移失败，轨迹和失败记录保留；仅该数据用例启用减少动态效果，数据/竞态/URL断言未放宽，全部源动效测试保持原配置。
- 独立组件：15/15通过；完整源动效：8/8通过。
- 后端关联回归：81/81通过；共享API客户端：10/10通过。
- 原生插画适配3项检查包括实际CPU compositor像素；独立复核已关闭源尺寸/视口不一致问题。浏览器和CPU检查不能替代设备长期稳定性。
- 26个实际状态已采集，零错误；182个视口快照、4047个原始节点和699个文字节点已逐项记录和归类。最终Web/iOS/Android导出均通过；源码、主工作区和数据库内容未被导出过程改写。导出不代表原生编译或真机运行通过。

## 源组件核对和严格验收

源设计仍为完整 `document.kiwi.json`，SHA-256 `378b0b88b0e2a5fa420f0178c830f25186b787efc5c1b9d77064aab505ff334e`。开发依据为节点、组件继承/覆盖、paint/effect、几何、字形、IMAGE hash/UV/mask和原型事件，未用截图反推参数。

历史 `INCOMPLETE，0/26` 表示没有一页满足全部严格验收条件，不是26页未开发。保留旧截图基线、比较器、mask和阈值；本轮不批准新基线。新的逐节点记录区分隐藏/裁切、设备展示、动态业务替换、直接匹配、候选歧义和仍需进一步验证的源节点。

GLASS/NOISE已有真实背景采样实现，但Figma专有折射/反射/随机算法未公开；不得宣称完全相同。真机iOS/Android字体、键盘、安全区、辅助功能、GPU运行和长期性能仍NOT_RUN。旧Metal崩溃/Hermes OOM及独立iOS构建制品缺口仍为历史未关闭设备证据，不用export代替。

## 对应证据

- [本轮交付说明](2026-11-15-mobile-content-and-component-delivery.md)
- [本轮逐节点核对](/Users/bytedance/Projects/my/byte-intelli/.worktrees/intellideploy-mobile-figma/frontend/artifacts/task-3-2026-11-15/component-audit.md)
- [真实帖子只读显示验证](/Users/bytedance/Projects/my/byte-intelli/.worktrees/intellideploy-mobile-figma/.superpowers/sdd/2026-11-14-mobile-content-and-component-alignment/live-post-display-report.md)
- [最终代码复核（初审及后续闭环）](/Users/bytedance/Projects/my/byte-intelli/.worktrees/intellideploy-mobile-figma/.superpowers/sdd/2026-11-14-mobile-content-and-component-alignment/final-review.md)及[原生适配修复复核](/Users/bytedance/Projects/my/byte-intelli/.worktrees/intellideploy-mobile-figma/.superpowers/sdd/2026-11-14-mobile-content-and-component-alignment/final-fix-review.md)
- [上一轮玻璃/动效及原生限制](2026-11-13-mobile-glass-motion-acceptance.md)

最终字体及槽位复核见[字体闭环](/Users/bytedance/Projects/my/byte-intelli/.worktrees/intellideploy-mobile-figma/.superpowers/sdd/2026-11-14-mobile-content-and-component-alignment/final-typography-review.md)；重试测试修正见[恢复用例复核](/Users/bytedance/Projects/my/byte-intelli/.worktrees/intellideploy-mobile-figma/.superpowers/sdd/2026-11-14-mobile-content-and-component-alignment/final-recovery-review.md)。最终证据以本轮交付说明所列的冻结代码日志为准。
