<div align="center">
  <img src="web/public/marketing/mibo-hero.png" width="168" alt="Mibo，IntelliDeploy 的 AI 助手" />
  <h1>IntelliDeploy</h1>
  <p><strong>一句话找到能用的应用。能复用，就不重写。</strong></p>
  <p>先找官方服务，需要时再部署开源项目；只有现成方案不够，才考虑改造或生成。</p>
  <p>
    <a href="https://github.com/Elliottt001/IntelliDeploy/actions/workflows/phase1-ci.yml"><img src="https://github.com/Elliottt001/IntelliDeploy/actions/workflows/phase1-ci.yml/badge.svg" alt="Phase 1 CI" /></a>
    <a href="https://github.com/Elliottt001/IntelliDeploy/stargazers"><img src="https://img.shields.io/github/stars/Elliottt001/IntelliDeploy?style=flat" alt="GitHub Stars" /></a>
  </p>
  <p>
    <a href="#快速开始">快速开始</a> ·
    <a href="#工作原理">工作原理</a> ·
    <a href="#项目状态">项目状态</a> ·
    <a href="#参与贡献">参与贡献</a>
  </p>
</div>

## 你想用什么，不一定要从头做什么

> “我想要一个能实时预览的 Markdown 编辑器，打开浏览器就能用。不用注册，也不需要保存。”

如果已有符合要求的官方在线服务，IntelliDeploy 就给你**可直接打开的链接**，而不是再生成一个编辑器。如果你的需求变成“只允许我登录，重启后笔记还在”，它就需要重新判断账号、权限和持久化，而不是把同一个公开链接当成答案。

类似场景已经跑通：在一次真实 API 验收中，IntelliDeploy 找到了 [Doocs Markdown 编辑器](https://github.com/doocs/md)，并交付了[官方在线入口](https://md.doocs.org/)。这个结果是**外部服务链接**，不是 IntelliDeploy 托管的实例。[查看验收记录](docs/algorithm/reuse-first-delivery-acceptance-2026-11-14.md)

<p align="center">
  <img src="frontend/artifacts/figma/mobile/reference/page-29.png" width="28%" alt="IntelliDeploy 移动端首页设计" />
  <img src="frontend/artifacts/figma/mobile/reference/page-46.png" width="28%" alt="Mibo 对话界面设计" />
  <img src="frontend/artifacts/figma/mobile/reference/page-59.png" width="28%" alt="应用广场设计" />
  <br />
  <sub>移动端设计预览 · 首页 / Mibo 对话 / 应用广场</sub>
</p>

## 工作原理

1. **描述需求。** 用自然语言说明想完成的事；账号、数据保存或访问范围不明确时，先追问。任务保存到后端，离开页面后可回来继续查看。
2. **先找，再决定做不做。** 检索 GitHub 项目和官方服务，核对核心功能与部署材料。Stars 只是参考，不能替代需求匹配。
3. **交付链接，或验证后发布实例。** 符合需求的官方服务优先交付链接；需要独立实例时，按下表选择路径。构建通过、容器启动，都不等于应用已经可用。

| 路线 | 什么时候用 |
| --- | --- |
| **A · 直接部署** | 已有项目覆盖核心需求，优先沿用官方镜像、Compose 或安装说明。 |
| **B · 局部改造** | 已有项目可以作为主体，只补真正影响使用的缺口。 |
| **C · 组合项目或组件** | 单个项目不够，但现有组件能组合出完整应用。 |
| **D · 从脚手架生成** | 没有合适的复用方案，且用户明确同意从头做。 |

Web 和移动端共用同一套应用与任务 API。托管应用可以继续对话调整；已验证的运行版本可以发布到社区，供其他人体验或创建独立副本。

## 快速开始

以下步骤启动**本地开发环境**，不是生产部署。需要 [uv](https://docs.astral.sh/uv/getting-started/installation/)、Python 3.13、Node.js 24（含 npm）和 Docker Compose。所有命令在仓库根目录运行。

### 1. 安装依赖

```bash
git clone https://github.com/Elliottt001/IntelliDeploy.git
cd IntelliDeploy
uv python install 3.13
uv venv --python 3.13 .venv
uv pip install --python .venv/bin/python -r backend/requirements.txt -r backend/requirements-dev.txt
npm ci
```

### 2. 配置本地服务

将 [`backend/.env.example`](backend/.env.example) 复制为 `backend/.env`，把 `SECRET_KEY` 换成随机值，并保留示例中的本地开发数据库地址。在 `web/.env.local` 加入：

```dotenv
API_BASE_URL=http://127.0.0.1:9000
WEB_ORIGIN=http://localhost:3000
SESSION_SECRET=replace-with-a-random-secret-at-least-32-characters-long
```

把 `SESSION_SECRET` 换成另一份随机值（至少 32 字符）。然后启动 PostgreSQL、升级**开发库**并生成共享 API 客户端：

```bash
docker compose -p intellideploy-dev -f infra/compose.dev.yml up -d --wait postgres
PYTHONPATH=backend .venv/bin/python -m alembic -c backend/alembic.ini upgrade head
npm run api:generate
```

### 3. 启动 API、Worker 和客户端

每行在一个独立终端运行；只用 Web 时可跳过移动端。

```bash
npm run dev:api
npm run dev:worker
npm run dev:web
npm run dev:mobile
```

打开 [Web 工作台](http://localhost:3000) 或 [API 文档](http://localhost:9000/docs)。用手机连接本地 API 时，将 `EXPO_PUBLIC_API_BASE_URL` 指向电脑的局域网地址，而不是手机自己的 `localhost`。

> 本地启动不需要配置所有外部服务。实际检索、模型调用和独立实例交付需要对应资源；见[开发运行指南](docs/开发运行指南.md)和[外部资源准备清单](docs/一期外部资源准备清单.md)。调用 `POST /api/apps` 时需携带 `Idempotency-Key`；`QUEUED` 只表示任务已入队。

## 项目状态

**开发中，尚未达到生产发布条件。** 已有真实官方链接交付记录，也有在受控 Linux 环境沿用上游 Compose 交付的独立实例样本。独立实例样本不等于私有数据持久化、所有部署路线、生产支付或移动端发布均已通过。Hybrid 检索仍是评估能力，未设为默认。

| 想了解 | 从这里开始 |
| --- | --- |
| 产品范围与设计取舍 | [产品需求](docs/PRD.md) · [复用优先设计](docs/superpowers/specs/2026-11-13-reuse-first-delivery-design.md) |
| 哪些交付有真实证据 | [一期真实验收](docs/一期真实验收记录.md) · [复用与独立实例验收](docs/algorithm/reuse-first-delivery-acceptance-2026-11-15.md) · [移动端证据与限制](docs/superpowers/handoffs/mobile-remediation-final-results.md) |
| 本地测试、旧数据与部署 | [开发运行指南](docs/开发运行指南.md) · [旧库审计说明](CLAUDE.md#security-and-data-rules) · [平台运行指南](docs/平台上线运行指南.md) |

## 参与贡献

| 代码入口 | 负责什么 |
| --- | --- |
| [`backend/`](backend/) | FastAPI、异步 Worker、PostgreSQL 和 Alembic 迁移 |
| [`web/`](web/) · [`frontend/`](frontend/) | Next.js Web 与 Expo / React Native 移动端 |
| [`packages/api-client/`](packages/api-client/) | 从 OpenAPI 生成的共享 TypeScript 客户端 |
| [`tests/phase1/`](tests/phase1/) · [`infra/`](infra/) | 测试与验收、本地环境与部署配置 |

欢迎在 [Issues](https://github.com/Elliottt001/IntelliDeploy/issues) 分享一个你希望交付的真实需求。尤其欢迎这样的复现案例：**明明有现成项目，却没被找到，或者被过早判成需要重写。** 附上原始需求、期望的交付方式和候选项目，会更容易复现。提交代码前，按[开发运行指南](docs/开发运行指南.md)运行对应模块的测试。

如果你也认同「先找得到，再决定要不要造」，欢迎给 [IntelliDeploy 点个 Star](https://github.com/Elliottt001/IntelliDeploy/stargazers)。
