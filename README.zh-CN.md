# OSP Suite

**语言：**[Tiếng Việt](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [文档索引](docs/i18n/README.md)

面向 **22 个行业**的模块化企业管理套件，涵盖 ERP、CRM、会计、人力资源、库存、POS、电商等。每个限界上下文都有独立代码和边界，构成 Rust 模块化单体；它们作为一个应用运行，共用 PostgreSQL，并在同一事务内通过事件协调跨模块流程。

| | |
|---|---|
| 模块 | 51 个（核心、销售、供应链、财务、人力资源、运营、平台及行业模块） |
| 数据类型 · 事件 | 210 · 963 |
| 跨模块流程 | 限界上下文中的 Rust handlers；目录不再包含 JSON 业务规则 |
| 行业套件 | 22 个 |
| 构建/目录检查 | `npm run check`；CI 还会运行 `npm test`、`npm run e2e` 和 `npm run test:container` |

Web 层使用 Axum、Tower HTTP 和 Governor 实现路由、文件流、gzip、缓存重新验证、跟踪和请求配额。库选择记录在 [ADR-0008](docs/adr/0008-rust-web-libraries.md)。`npm run test:container` 使用独立临时 Docker 资源演练 Linux 镜像和备份/恢复；请参阅[部署指南](docs/i18n/zh-CN/DEPLOYMENT.md)。

> **状态：v0.2 — 22 个行业套件均已完成其配置范围内的 onboarding、工作流、工作台和初始仪表板。** 按行业创建租户时，系统会应用该套件的模块、术语、扩展字段和角色，并创建对应的行业仪表板。工作台覆盖各套件当前包含的工作流。银行对账支持越南的 Casso/SePay，以及服务商可提供接入的 Plaid/Salt Edge；需要配置服务商账户/凭据和受支持的市场。SePay eInvoice API v1 为异步适配器，需要按租户映射账户并提供完整发票数据。OSP 仍未提供经验证的越南会计/税务申报、获认证的 VNPT/Viettel/MISA 适配器、各银行的直接 API 或 Zalo。剩余集成工作请见[路线图](docs/ROADMAP.md)。

Rust 模块化单体架构见 [Rust 模块化架构](docs/RUST-MODULAR-ARCHITECTURE.md)、[模块结构指南](docs/MODULE-ARCHITECTURE.md)和 [ADR-0007](docs/adr/0007-rust-bounded-contexts.md)。业务运行时和 API 使用 Rust；模块及行业目录使用 JSON。Vite/React 客户端 100% 使用 TypeScript（`client/src/**/*.ts{,x}`，`allowJs: false`）；`client/` 之外的仓库其余部分仍使用 JavaScript/Rust，不使用 TypeScript。界面包含登录、ERP 数据、所有租户设置标签页，以及 22 个行业套件的工作台。按行业创建租户后会应用套件配置、生成初始仪表板并开放行业工作台；初始设置仍需录入企业数据、账户，并配置该租户所需的服务商服务。

## 使用 Docker 运行（推荐）

需要 Docker Engine 和 Docker Compose。

```bash
sh deploy/create-env.sh
docker compose up --build -d
# 内部检查：http://127.0.0.1:3000
```

Compose 运行两个容器：`osp`（Rust API 和已构建的 React 客户端）以及 `postgres`（PostgreSQL 17）；PostgreSQL 数据保存在 `osp-postgres` 卷中。脚本在 `.env` 中生成两个独立密码。首次注册前，请配置 SMTP 或 HTTPS 邮件服务商以及 `OSP_PUBLIC_URL`；无法发送验证邮件时，系统会阻止注册。注册功能仅临时启用，以创建首个租户/管理员，之后按[部署指南](docs/i18n/zh-CN/DEPLOYMENT.md)关闭。应用只绑定 loopback 地址，应置于 HTTPS 反向代理之后。

首页可用于**登录**、**按行业创建企业**，或在启用 `OSP_DEMO=1` 时**试用演示版**。

在 Docker 外直接运行 Rust 二进制文件时，`DATABASE_URL` 必须指向 PostgreSQL，并使用不具备 `SUPERUSER` 或 `BYPASSRLS` 权限的角色：

```bash
# 使用嵌入式 PostgreSQL 进行开发
npm run dev

# 使用外部 PostgreSQL 运行 release 版本
npm start
```

### 使用选定的模块集运行 Rust

```bash
npm run build
OSP_DEFS=definitions OSP_PUBLIC=client-dist OSP_MODULES=crm,sales,accounting cargo run --manifest-path server/Cargo.toml
```

### 质量检查

```bash
npm run check          # check-no-typescript + CSP + translations + tsc + fmt + cargo check + catalog lint + vite build
npm test               # Rust 单元/集成测试
npm run e2e            # 使用真实 Chrome 的界面和无障碍测试（需要 Chrome/Edge）
npm run backup         # 在线备份；设置 OSP_BACKUP_ENCRYPTION_KEY 时加密
npm run test:backup-crypto # 检查加密并检测被篡改的归档
```

## 仓库结构

```text
server/src/        Rust 服务器、kernel、HTTP API、PostgreSQL migration + RLS
client/src/        React + TypeScript 界面
client/public/app/ 与客户端一起打包的静态资源
definitions/modules/<id>.json   由 Rust 直接加载的目录 schema、状态、集成和 seed
definitions/verticals/<id>.json 行业套件配置
tools/             lint、文档生成、模块创建、备份
tests/e2e/         界面测试
docs/              文档
```

## 文档

完整索引：**[docs/README.md](docs/README.md)**

| | |
|---|---|
| [架构](docs/ARCHITECTURE.md) · [ADR](docs/adr) | 模块如何组合以及设计原因 |
| [Rust 限界上下文架构](docs/RUST-MODULAR-ARCHITECTURE.md) · [ADR-0007](docs/adr/0007-rust-bounded-contexts.md) | 模块边界、依赖规则和迁移顺序 |
| [模块结构指南](docs/MODULE-ARCHITECTURE.md) | 各层职责、事务/租户规则及 BI 模块示例 |
| [设计系统](docs/DESIGN-SYSTEM.md) | Tokens、组件、屏幕模式、无障碍和语气 |
| [React 前端架构](docs/FRONTEND-ARCHITECTURE.md) | 路由、应用外壳、共享组件、样式和约定 |
| [API](docs/API.md) · [OpenAPI](docs/openapi.json) | 集成 |
| [编写模块/行业套件](docs/MODULE-AUTHORING.md) | 添加模块或行业 |
| [部署](docs/i18n/zh-CN/DEPLOYMENT.md) | 生产运行、备份和容量规划 |
| [安全](docs/SECURITY.md) | 已实现及缺少的控制项、检查清单 |
| [路线图](docs/ROADMAP.md) | 待办事项和优先级 |
| [模块目录](docs/MODULE-CATALOG.md) · [集成图](docs/INTEGRATION-MAP.md) · [22 个行业](docs/VERTICALS.md) | 自动生成的参考资料 |

## 贡献

请参阅 [CONTRIBUTING.md](docs/CONTRIBUTING.md)。变更记录：[CHANGELOG.md](CHANGELOG.md)。
