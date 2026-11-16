# 旧19候选人工核对材料

状态：HUMAN_REVIEWED（19/19）。下表保留历史 assistant audit 字段和用户逐项人工结论；人工结论只作为离线评测基线，不是当前部署能力验收，也不进入生产算法白名单。来源文件保存在私有历史证据目录。

本次人工判断对应的原始需求为：`做一个私人笔记网站，登录后可以新增、修改、删除笔记，刷新页面和服务重启后内容仍在，不同账号互相看不到笔记。` 验收核心是笔记增删改、服务端持久化和账号隔离；交付路线保持自动选择，未授权从零生成。

| 候选 | 历史类型 | 历史运行环境判断 | 许可证判断 | 人工结论 |
| --- | --- | --- | --- | --- |
| https://github.com/Dujltqzv/Some-Many-Books | unknown | UNKNOWN | UNKNOWN | 拒绝，与需求完全无关 |
| https://github.com/CorentinTh/enclosed | static_site | SUPPORTED | ALLOWED | 拒绝，与需求完全无关 |
| https://github.com/jaityron/new-pac-wiki | unknown | UNKNOWN | UNKNOWN | 拒绝，与需求完全无关 |
| https://github.com/chikitang/A | unknown | UNKNOWN | UNKNOWN | 拒绝，完全没有源代码，空项目 |
| https://github.com/wmuza/SocketIO-Chat-App | backend_api | SUPPORTED | UNKNOWN | 拒绝，是一个聊天应用，与需求完全无关 |
| https://github.com/vincenzo-afk/MAYA | static_site | SUPPORTED | UNKNOWN | 拒绝，与需求完全无关。但是有一些相关性 |
| https://github.com/Nisheet-Patel/NOTE-IT-APP | backend_api | SUPPORTED | UNKNOWN | A，符合要求，知识稍微有点旧 |
| https://github.com/saddam1999/hacherthon | unknown | UNKNOWN | ALLOWED | 拒绝，与需求完全无关 |
| https://github.com/Mhemd139/Samsung_Notes | mcp | SUPPORTED | UNKNOWN | 拒绝，与需求无关（是一个处理三星手机笔记的应用） |
| https://github.com/siegerts/dossi-app | fullstack | SUPPORTED | BLOCKED | 拒绝，场景单一，与需求基本无关 |
| https://github.com/jsmsj/GdriveCloneWeb | backend_api | SUPPORTED | UNKNOWN | 拒绝，与需求完全无关 |
| https://github.com/PatrickOjiambo/Password-cracking-John-the-ripper | unknown | UNKNOWN | UNKNOWN | 拒绝，与需求完全无关，基本是空项目，没有源码 |
| https://github.com/https-github-com-Rama24/peretesan. | unknown | UNKNOWN | UNKNOWN | 拒绝，完全没有源代码，空项目 |
| https://github.com/editinghero/AstralNotes-Android | static_site | UNSUPPORTED | UNKNOWN | A，最支持最完整，有线上链接可以直接给用户链接（不需要自己部署） |
| https://github.com/Tech-with-Vidhya/productionized_docker_ML_model_application_into_kubernetes_cluster_using_AWS_EKS_CloudFormation_EMR | backend_api | SUPPORTED | UNKNOWN | 拒绝，与需求完全无关 |
| https://github.com/thebibek/Quick-Support-Tickets-System-And-Knowledge-Base | static_site | SUPPORTED | UNKNOWN | 拒绝，与需求完全无关 |
| https://github.com/BabyJ723/OnLinE-MulaH-411 | unknown | UNKNOWN | UNKNOWN | 拒绝，与需求完全无关，完全没有源代码，空项目 |
| https://github.com/youssefbrr/SecrecyNote | fullstack | SUPPORTED | UNKNOWN | 拒绝，核心功能不相关 |
| https://github.com/mercerheather476/turbo-garbanzo | unknown | UNKNOWN | UNKNOWN | 拒绝，几乎完全没有源代码 |

不能把UNKNOWN改成MISSING；没有阅读的源码不证明功能不存在。旧分类使用旧画像规则，仅用于定位可能误拒绝项。

真实交付和同环境配对验收另见本次验收文档；官方链接与独立实例不组成耗时配对。
