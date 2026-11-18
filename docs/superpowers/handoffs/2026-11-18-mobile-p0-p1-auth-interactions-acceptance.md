# 移动端 P0/P1 与统一认证：本地实施及验收

日期：2026-11-18。执行方式：Inline Execution，单 agent 串行实施。基线：`5e422a0`，工作区为仓库主目录 `main`。

规格：`docs/superpowers/specs/2026-11-18-mobile-p0-p1-auth-interactions-design.md`。
计划：`docs/superpowers/plans/2026-11-18-mobile-p0-p1-auth-interactions.md`。

本轮完成 12 个 Task 的代码及本地验收记录。真实恢复投递、原生键盘/点击和系统深链确认仍有外部验收缺口，不能据此声称所有 P1 或生产发布已经通过。`release_ready=false`。

## Task 结果

| Task | 实施结果 | 本地证据与限制 |
| --- | --- | --- |
| 1 | 独立手机号字段、规范化邮箱、认证版本和恢复挑战迁移；只读邮箱冲突审计 | 标识测试、隔离 schema 迁移测试 PASS；不合并旧账号；只迁移本地 `intellideploy_test` |
| 2 | `/auth/exchange` 一次返回登录凭证；已有用户校验密码，新用户原子创建及发放一次注册额度 | 邮箱、手机号、旧用户名、错误密码、停用账号、并发、长度及入口开关测试 PASS |
| 3 | 一次性短期恢复验证码，仅存 HMAC 摘要，发送冷却和尝试上限，成功重置撤销旧 JWT | 注入隔离投递适配测试 PASS；SMTP 适配完成；未配置服务返回 503；真实邮件/短信送达 NOT_RUN，短信 provider 未配置 |
| 4 | 生成 OpenAPI，统一移动认证适配，持久/内存会话，旧凭证迁移 | 客户端和存储测试 PASS；延迟的旧账号 401 不得清除新账号凭证 |
| 5 | 保留两栏视觉的统一登录、自动创建提示、旧注册跳转、恢复页面、提交条件与重复点击门禁 | 相关浏览器 E2E PASS；实际重复 key 为 `login-button-effect-119-76698`，由非连续效果组同 ID 导致，修复生成标识而非社交列表 |
| 6 | 可重建 scene manifest/SceneDelegate、冷启动 URL 参数、统一 source-built React 链接、Fabric 截图兼容 | 最终 Xcode build/install PASS；真实登录首屏 PASS；重复 RCTSwiftUI 定义为 0；深链系统确认和原生点击/键盘 NOT_RUN |
| 7 | 共享设置与可阅读隐私页面、账号与额度入口、退出、独立协议点击 | 设置/退出/协议 E2E PASS；协议入口 70×44pt；阅读不自动勾选同意；不接入 kubeconfig |
| 8 | 基于真实 features 分类、available 筛选，选中、清空、无结果、关闭面板 | 单测及浏览器 E2E PASS；UI 明确“仅筛选当前已加载的公开应用”，无伪造数量 |
| 9 | 公开帖子标题/正文/作者服务端搜索，稳定分页和最新十条入口 | 后端搜索/公开权限/字面通配符/分页测试 PASS；搜索 E2E PASS；不将发布时间冒称热度 |
| 10 | 当前账号任务状态视图，实际更新时间/ID 排序、账号独立已读标记、旧响应隔离 | 单测及切换账号 E2E PASS；最多 5 页/100 个应用、4 个并发读取；只保留任务摘要，不保存对话正文；不新增 push/社交通知 |
| 11 | 平台分享适配、广场/更新列表分享、收藏/最近使用公开入口分享 | 单测及浏览器 E2E PASS；取消无成功提示；不支持浏览器给可复制公开链接；不发布私有应用或分享收藏明细 |
| 12 | 针对性回归、三平台导出、真实原生首屏与本记录 | 本地结果见下表；外部验收保持 NOT_RUN |

## 最终自动验证

| 检查 | 结果 |
| --- | --- |
| 专用 PostgreSQL 的 auth identifiers / unified auth / recovery / community posts / migrations / apps API | **72 passed** |
| 共享 API 客户端 | **11 passed** |
| auth storage / stale auth transport / store filters / notifications / share / routes / bootstrap / scene / linkage / native snapshot / route transition | **25 passed，11 files** |
| 移动 auth / settings-privacy / queries / notifications / public sharing E2E | **15 passed** |
| 已有受影响 login / store controls / product navigation 专项回归 | **7 passed** |
| Expo TypeScript | **PASS** |
| Expo web / iOS / Android export | **PASS**，输出 `frontend/dist-mobile-auth/`；不是设备运行证据 |
| Xcode 最终 Debug simulator build | **BUILD SUCCEEDED** |
| 安装、冷启动登录首屏 | **PASS**，有实际截图 |
| 二进制重复类检查 | **PASS**，`duplicates: []` |
| `git diff --check` | **PASS** |

测试中的 SQLAlchemy/jose/Starlette 弃用提示和已有 Pydantic namespace 提示保留；本轮没有进行无关依赖升级或全量算法/Web/视觉基线测试。Expo 导出进程曾打印强制退出提示，但最终命令退出码为 0、三个平台均输出成功。

## 原生根因与可重建输入

- scene 修复继续复用 `frontend/scripts/ios-scene-lifecycle-patch.mjs`，由 `frontend/plugins/withIntelliDeployIOS.js` 注册；生成目录不是长期源码。
- `ios.buildReactNativeFromSource=true` 保持单一 React 原生链接来源，消除原先 React.framework 与应用 debug dylib 的 RCTSwiftUI 重复定义。
- 实际启动后发现 Skia 旧 UIManager 查找失败会触发 `RCTFatal`。新增 `frontend/native/IOSViewScreenshotService.mm`，保留上游 UIKit rasterization，补充当前 UIWindowScene 的 Fabric 视图查找；视图卸载/零尺寸是失败捕获，不再让应用崩溃。
- config plugin 通过生成的 Podfile post_install 将 Skia 对应 source reference 指向该仓库源码。没有修改 `node_modules`。
- 原生认证启动时先完成凭证检查，保护页面不在匿名跳转前短暂挂载。路由缓存先失效后采集，回到 active 时重新准备 presentation，保持已有源动效和 reduced motion。
- 本轮设备：**iPhone 17，iOS 27.0 simulator**，UDID `C472BFF1-AEBB-4463-942C-370C059A046F`；编译 SDK 为 iOS Simulator 27.2。它不是旧 iPhone 18 Pro 像素/性能基线，本轮未改旧比较器或视觉阈值。

## 本地证据位置

运行记录：`.superpowers/sdd/2026-11-18-mobile-p0-p1-auth-interactions/`。

- `baseline.txt`、`progress.md`
- `backend-final.log`、`frontend-final.log`、`mobile-final.log`
- `mobile-existing-regression.log`：已有受影响入口的追加回归结果
- `ios-final-build.log`、`ios-linkage-final.json`
- `ios-fabric-compatible.png`：首次验证完整登录首屏，无遮挡错误浮层
- `ios-final-clean-cold.png`：最终构建在模拟器重新启动后的完整登录页；系统深链确认框已经清除
- `ios-final-runtime.log`：最终进程日志，无 scene 拒绝/重复类/旧捕获 fatal
- `ios-cold-settings.png`：深链请求停在系统“打开？”确认框，不能算深链端到端 PASS
- `export-final.log`

截图与生成工程/包保持本地输出，不纳入产品提交。

## 仍需完成的外部验收

1. **真实恢复投递：NOT_RUN。** SMTP 需合法 sender、TLS、服务配置；手机号需可用 SMS provider。本轮没有向真人联系方式发送验证码。
2. **原生点击、键盘、安全区下交互：NOT_RUN。** 当前工具目录没有可调用的 computer-use MCP；已验证原生首屏与日志，浏览器 E2E 不能替代原生触摸。
3. **冷启动/温启动深链端到端：NOT_RUN。** 参数转发和工程编译已完成，系统确认框需实际点击后继续验证。
4. **Android 设备交互：NOT_RUN。** Android export 通过，未把导出当作设备通过。

Google/GitHub/Apple 继续明确禁用，本轮不将 OAuth 计为已完成能力。没有运行生产部署、远端迁移或真实投递。

## 本地运行与回退

新迁移为 `0015_unified_auth`。本轮只对测试库执行升级，启动开发 API 前需确认目标是预期开发库并升级它；不要将测试命令指向其他数据库。没有自动升级开发库。

`UNIFIED_AUTH_ENABLED=false` 关闭统一入口，保留旧 `/auth/register` 与 `/auth/login`。关闭入口不删除已经创建的账号、密码或额度账本。已有 JWT 在 `auth_version=0` 时兼容；密码恢复后版本递增，旧 JWT 立即拒绝。

原生构建复用已安装 Pods；重新生成后执行 pod install 和 build，以应用源码映射。原生验证使用过临时 Metro/API base `http://127.0.0.1:9201`，这不是生产后端或交付承诺；正常开发请使用仓库开发启动命令与已确认的 API 地址。
