# 2026-11-19 移动端继续闭环记录

本轮沿用 `main`、单 agent、Inline Execution。按用户要求使用 Device Hub 的 iPhone 18 Pro / iOS 27.0，UDID `5B9D3B60-8D3A-4A29-810A-445B00CBF19F`。证据根为 `.superpowers/sdd/2026-11-19-mobile-completion/`，本轮总体仍为 **INCOMPLETE**。

## 本轮最终验证

| 项目 | 实际结果 | 证据 |
| --- | --- | --- |
| 前端单测 | 408 PASS / 3 SKIP，73 个文件；关闭本轮专用 Android 模拟器后串行重跑 | `full-units-cleaned-resources.log` |
| TypeScript | PASS | `typecheck-cleaned-resources.log` |
| 完整移动回归 | 255 PASS，恢复成功页回归已通过 | `mobile-e2e-complete-rerun.log` |
| 字符级填色修正后的源收集 | 1 PASS，重新收集全部 26 状态，无采集错误 | `source-glyph-final.log`、`source-records-glyph-final/records.json` |
| 后端边界和工作流 | 13 PASS / 1 ERROR；唯一 ERROR 是测试库连接超时 | `backend-guards-final.log` |
| 原稿严格视觉比较 | 2 PASS / 24 FAIL，原阈值及 mask 保留 | `original-visual-structure-final.log`、`frontend/artifacts/figma/mobile/visual-report.json` |
| Device Hub 普通迟到 401 复验 | XCTest FAIL；初次登录等待首页失败，尚未进入 A→B 切换；测试后端阻塞 | `devicehub-ordinary-late-401/result.json`、`all-attachments/` |
| Device Hub 实际呈现帧 | NOT_RUN；四种官方采集尝试均未提供完整可验收事件 | `devicehub-frame-capability.json` |

全量移动回归的 255 PASS 对应会话修复后的完整运行。随后仅修正源审计的字符级填色预期，重新运行该收集测试；最后的父级绑定分类修正通过单测，并对同一组实际 DOM 观测重新审计。未修改生产页面视觉或经批准的产品截图。

## 已补齐的源审计

新增独立 DOM 父级标记、计算后的 visibility/display/opacity 判定，保留实际观测与 renderer 输入的区分。缺失父级标记及同一 owner 的包装层不能认证原稿父节点：原始 `rawParentSourceIds` 保留，对应字段判为 INCOMPLETE；不同的已绑定父级仍判 FAIL。

字形的填色按原稿 `textData.characterStyleIDs[firstCharacter]` 查 `styleOverrideTable`，再回退节点默认填色。该规则与既有原稿提取器一致；渐变不冒充纯色检查，隐藏路径与 defs 不作为显示 primitive。修正前的错误默认黑色比较结果保留在 `property-results-structure-final/`，修正后独立产物在 `property-results-parent-final/`。

| 实测字段 | PASS | FAIL | INCOMPLETE |
| --- | ---: | ---: | ---: |
| 路径位置矩阵 | 1845 | 193 | 2874 |
| 纯色及总 alpha | 1824 | 0 | 3088 |
| fill-rule | 2038 | 0 | 2874 |
| 直接绑定组的父级/可见性/opacity | 98 | 0 | 3949 |

审计覆盖 26 状态、4047 个源节点实例，其中 103 个组有直接 DOM 绑定，470 个节点有实际路径检查。以上仅为已观测字段；全部源结构、字体元数据、完整 paint/effect stack、动作及数据绑定仍未闭环，整体保持 INCOMPLETE。逐节点缺项和实际/预期矩阵保留在 `property-results-parent-final/property-audit.json`，汇总见 `property-final-summary.json`。未复制 renderer 输入来填补实际观测。

## Device Hub 操作及后端阻塞

此前 iPhone17 上普通页面 A/B 登录、真实 B bearer 200 后释放 A 的真实 401、草稿与通知隔离/恢复已由官方 XCTest 完整 602 秒验证；保留 `ordinary-ui-closure.json` 和 `ios-ui-late-401-select-all/result.json` 的 PASS，设备身份不改。此前 Device Hub 普通登录/导航 308 秒 PASS 保留于 `devicehub-auth-navigation-hid/result.json`。

本轮在指定 Device Hub 设备重跑迟到 401：初次登录出现 `Aborted`，官方失败截图及 AX 树已自动导出。主机真实 `/auth/exchange` 直连 9202 和经代理 9206 均 ReadTimeout，测试 PostgreSQL 连接超时，Docker 查询也超时；未认证的 `/auth/me` 仍快速返回 401，不能据此称数据库健康。此轮未执行到 B 切换或旧 401 释放，不追认为 PASS。

数据库检查仅针对受保护的 `intellideploy_test`。`infra/compose.dev.yml` 显示其 PostgreSQL 实例与 `intellideploy_dev` 共用；未重启共享 Docker/数据库，也未修改开发或生产业务数据。证据：`devicehub-login-connectivity.json`、`devicehub-login-real-exchange.json`、`test-db-login-diagnostic.json`、`test-db-container-diagnostic.json`。

## 显示帧与版本边界

Device Hub 的 Animation Hitches 明确报设备类型不支持；Metal 录制挂起、导出缺 template；Game Performance 的全进程及仅附加 IntelliDeploy 两种尝试均未获得完整 run data。实际日志、trace 残留与 export 错误保留，不使用 CADisplayLink、JS RAF、录屏频率或宿主显示事件替代目标应用实际呈现帧。

此前发现流 128MiB Perfetto 的三轮 before/after 在各自记录的相同源码、设备、APK 和输入下通过，无 data_loss，实际动态区间累计超过 10 秒；未做性能优化。`healthy-dynamic-comparison.json` 的历史 PASS 保留。当前 `_layout.tsx` 的哈希与该组记录不同，因此不能将其代签当前构建或其余场景；差异见 `current-source-performance-boundary.json`。

当前首页、路由、产品、商店、广场、Chatbot 的完整三轮呈现帧及源关键帧仍 NOT_RUN；55 FPS、p95≤33.4ms、最长间隔<100ms 的门槛未放宽。本轮 Android 尝试因宿主负载及截图/设备响应超时中断，未获得新 baseline，不进行无依据性能优化。

## 资源与下一实施条件

Device Hub 已有 IntelliDeploy 容器在覆盖安装前记录，未 erase，未访问或清除其他 App 数据。仅本轮专用 Android AVD 因负载暂停，随后恢复，再通过 emulator console 正常关闭，保存的数据保留。挂起的本轮 xctrace 已终止；旧失败、受损 trace 和所有审计差异不覆盖。

尚未闭环的是完整源属性、当前构建全部场景的三轮显示性能，以及指定 Device Hub 上因测试库不可用中断的普通迟到 401 复验。再次运行原生实测前，先验证受保护测试库及真实认证 exchange 恢复；原稿严格比较与用户批准的产品基线继续分别记录。
