# 部署与运维

**语言：**[Tiếng Việt](../../DEPLOYMENT.md) · [English](../en/DEPLOYMENT.md) · [简体中文](DEPLOYMENT.md) · [Español](../es/DEPLOYMENT.md) · [日本語](../ja/DEPLOYMENT.md) · [Français](../fr/DEPLOYMENT.md) · [文档索引](../README.md)

## 1. Docker Compose 部署

需要 Docker Engine、Docker Compose、PostgreSQL 持久卷，以及前置的 **HTTPS 反向代理**（Caddy/nginx/Traefik）；应用本身不终止 TLS。

在 Linux 仓库根目录生成密钥配置：

```bash
sh deploy/create-env.sh
```

脚本在 `.env` 中为 PostgreSQL superuser 和应用角色分别生成随机密码。文件权限为 `600`，已被 Git 忽略，不会打包进镜像；若文件已存在，脚本不会覆盖。`OSP_SIGNUP=1` 仅用于创建首个租户/管理员。此步骤应限制在 SSH 隧道内，并在完成前关闭代理/防火墙。密钥保存在密码管理器中；不要发送或提交 `.env`。

将 DNS 和 HTTPS 代理指向 `127.0.0.1:3000`，然后运行：

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl --fail http://127.0.0.1:3000/api/health
```

`osp` 是 Rust API，`osp-worker` 运行 scheduler 以及 webhook/通知/电子发票队列，`postgres` 是 PostgreSQL 17。两个应用进程启动时均在 PostgreSQL 锁下运行 migration。API 仅绑定 loopback；worker 不开放 HTTP 端口；PostgreSQL 不向主机发布端口。`DATABASE_URL` 使用非 superuser 角色 `osp_app`；demo 默认关闭。通过 SSH 创建首个租户/管理员后，将 `.env` 中的 `OSP_SIGNUP=0`，并在开放代理前运行 `docker compose up -d --force-recreate osp`。注册还要求 `OSP_PUBLIC_URL` 指向真实 HTTPS origin，并配置 SMTP 或 `OSP_COMM_EMAIL_ENDPOINT`；没有邮件传输时，UI/API 会阻止注册。

可单独扩展 worker：

```bash
docker compose up -d --scale osp-worker=3
docker compose ps
```

Worker 使用 PostgreSQL 锁（`SKIP LOCKED`）和 lease 领取队列，允许多个实例运行；scheduler job 在更改状态前会加锁并再次检查。实例数量需依据负载和 PostgreSQL 连接限制确定；仍需在生产基础设施上进行负载测试。

## 2. 邮件、MFA、监控和电子发票

### 邮件、验证与密码重置

首次注册前必须能够发送验证邮件；其他消息在对应 channel 配置传输前保持排队。邮件可使用 `OSP_COMM_EMAIL_ENDPOINT` 或 SMTP。SMTP 需设置 `OSP_COMM_SMTP_HOST`、`OSP_COMM_EMAIL_FROM`，可选 `OSP_COMM_SMTP_USERNAME`/`OSP_COMM_SMTP_PASSWORD`，以及 `OSP_COMM_SMTP_MODE=implicit_tls`（默认端口 465）或 `starttls`（默认 587）。两种模式均要求 TLS，不支持明文 SMTP。`OSP_COMM_SMTP_PORT` 可覆盖默认端口。设置 SMTP host 后，邮件优先走 SMTP，HTTPS 仍可用于 SMS；未设置 SMTP 时使用现有 HTTPS 邮件 provider。HTTP provider token 使用 Bearer auth，可选 `*_FROM` 会放入 JSON。Provider 接受 `POST application/json`，字段为 `channel`、`to`、`from`、`subject`、`text`、`tenantId`、`messageId`，接受消息后返回 2xx；以 `messageId` 作为幂等键。附件使用 `attachment: { filename, contentType, content }`，其中 `content` 为 UTF-8；发送报表附件的 provider 必须支持该字段。网络/429/5xx 错误最多指数退避重试 8 次；永久拒绝及缺少租户联系人会标记失败。`OSP_COMM_INTERVAL_SEC` 控制 worker 周期。

验证和密码重置使用同一 worker。`OSP_COMM_CONCURRENCY` 为每个 worker 1–64（默认 4），须遵循 provider 限流。`OSP_PUBLIC_URL` 应是公开 HTTPS origin（本地开发允许 localhost HTTP）。注册会排入一次性 24 小时验证链接；邮箱验证前不会签发可用登录 token。已存在/未知账户的重置响应相同；有效请求排入一次性 30 分钟 token，每个账户每小时最多 3 封。过期链接不会发送。成功重置会更新 Argon2id 密码、消费重置 token，并撤销用户现有浏览器会话和 API token。

### 可选 MFA、指标与追踪

启用 TOTP 前，将 `OSP_TOTP_ENCRYPTION_KEY` 设为 32 个随机字节的 Base64（`openssl rand -base64 32`）。在 secret manager 和每个副本中保持相同值；不要提交，也不要在常规部署中轮换。密钥以 AES-256-GCM 加密验证器 secret。密钥缺失或改变时，已启用 MFA 的用户无法登录，直到管理员重置 MFA。租户管理员可在 **Settings → Users** 中填写原因后重置；这会撤销会话/API token。用户从账户菜单启用 MFA、确认实时 TOTP，然后保存一次性恢复码。登录 challenge 五分钟过期，最多尝试五次。

将 `OSP_METRICS_TOKEN` 设为至少 32 字符的随机 secret 可启用 `GET /metrics`；未设置时返回 404。抓取需 `Authorization: Bearer <token>`。指标包括按状态类聚合的 HTTP 请求数、响应时间直方图、未完成 workflow/job 故障总数和死信集成投递总数，不含租户标签/ID。可从 [`prometheus-alerts.yml`](../../prometheus-alerts.yml) 开始，修改 `job="osp"` 选择器，配置 Alertmanager 收件方并按服务目标调整阈值/`for`；抓取应限于私网或经代理 HTTPS，token 放在 secret manager。

追踪需运行 OpenTelemetry Collector 或 OTLP/HTTP 接收器。设置 `OTEL_EXPORTER_OTLP_ENDPOINT` 为基础 URL（如 `http://otel-collector:4318`），或 `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` 为完整 URL（如 `http://otel-collector:4318/v1/traces`）。两者均未设置时追踪关闭。本构建通过 HTTP 发送 protobuf batch，并接受标准 OTLP headers/timeout。继续传递 W3C `traceparent`；只导出带 method 和 request ID 的 HTTP 请求 span。为避免泄露租户/记录标识，不导出 URL path 和 worker event。Collector 保持私有或使用 HTTPS，凭证存 secret manager；优雅关闭时 flush batch。

### 电子发票与 SePay

Rust worker 通过注册的 `EInvoiceProvider` adapter 开具已过账会计发票并处理取消请求。设置 `OSP_EINVOICE_ENDPOINT` 注册默认 HTTPS REST adapter；`OSP_EINVOICE_PROVIDER` 默认 `rest`，`OSP_EINVOICE_TOKEN` 是可选 Bearer token，`OSP_EINVOICE_TIMEOUT_SEC` 为 1–120 秒，`OSP_EINVOICE_CONCURRENCY` 为 1–16（默认 2），`OSP_EINVOICE_INTERVAL_SEC=0` 会关闭 worker。网络、HTTP 408/425/429、5xx 错误最多重试 8 次，指数延迟 1–64 分钟；永久拒绝保持失败供运维处理。手动重试会重置次数。未配置 adapter 时请求保持 pending。

部署可通过 `EInvoiceProviderRegistry` 注册多个已编译 adapter，并用 `spawn_einvoice_worker_with_registry` 启动。租户 `einvoiceProvider` 设置选择新请求的 adapter；选择会写入请求快照，后续设置更改不会重新路由已排队工作。租户未覆盖时使用 registry 默认值。Adapter 在内部从环境或 secret manager 读取凭证；不得把 provider token、证书、密码放入租户设置。REST 发送 `X-OSP-Tenant-ID` 和租户范围的 `Idempotency-Key`；接收方必须遵守以便 worker 重启后恢复。**Settings → E-invoicing** 仅列出已注册 adapter 和账户映射状态；`PATCH /settings` 拒绝未注册/未映射选择。SePay 的 `providerAccountId`、`templateCode`、`invoiceSeries` 应放在服务端租户 map；设置页只存 adapter code。

内置 SePay eInvoice v1 adapter 在设置 `OSP_SEPAY_EINVOICE_CLIENT_ID` 后启用。配置 `OSP_SEPAY_EINVOICE_CLIENT_SECRET`、`OSP_SEPAY_EINVOICE_BASE_URL`（默认 `https://einvoice-api.sepay.vn`；sandbox 使用 `https://einvoice-api-sandbox.sepay.vn`）、`OSP_SEPAY_EINVOICE_PAYMENT_METHOD`、`OSP_SEPAY_EINVOICE_TENANT_CONFIG`。后者是服务端 JSON map，以 OSP tenant ID 为键，值包含该租户 `providerAccountId`、`templateCode`、`invoiceSeries`。每个 SePay 租户都必须有显式条目，否则 adapter 会 fail closed。租户设置仅为 `{ "einvoiceProvider": "sepay" }`；凭证和账户 ID 不存入租户设置。可选 `OSP_SEPAY_EINVOICE_TIMEOUT_SEC` 为 1–120 秒。

SePay 开票、替换、更正均为异步。持久化请求保存 provider tracking code，worker 在之后领取时轮询；`Pending` 不会变成 `issued`。未知创建/更正结果按稳定 reference 对账，不会重新提交。开票要求购买方名称、币种（`VND`、`USD`、`CAD`）、ISO 日期，以及明细名称、单位、数量、价格和明确税率。替换通过 SePay [替换 API](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-thay-the) 发送完整修正后的购买方和明细，引用原发票 SePay reference，并依次使用 `-TT1`、`-TT2` 等；确认成功前源发票保持 `issued`。更正通过[调整 API](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-dieu-chinh)发送带符号差额明细，或仅信息更正时发送已修正的购买方资料；引用原始开票 reference，使用 `-DC1`、`-DC2` 等。仅成功确认后源发票改为 `adjusted`。首次更正方式会锁定，不能在 adjustment/replacement 之间切换。Adjustment POST 必须带幂等键；结果不确定时禁止重新提交。只有 provider 明确未接受时，工作台才允许编辑失败更正。SePay 没有已开票取消 API；应按 provider 规则使用调整或替换。

REST adapter 实现 OSP JSON contract，未获 VNPT、Viettel、MISA 或其他厂商 API 认证。生产 adapter 还需厂商当前 API 规格、sandbox、凭证、适用的发票签名证书，并在启用生产前成功完成 sandbox 开票/取消。

## 3. 模块与环境变量

首次本地设置时，用自己的账户和服务器运行 `ssh -L 3000:127.0.0.1:3000` 建立 SSH tunnel，打开 `http://127.0.0.1:3000`，创建企业和管理员后关闭 tunnel。只有关闭 signup 且 health check 正常后，才将域名/代理指向应用。修改 `.env` 密码不会改变现有 volume 中的角色；PostgreSQL 只在首次创建 volume 时读取这些变量。更改正在使用的角色密码需计划 SQL 操作并同时更新应用配置。

只安装选定模块（依赖及核心模块会自动加载）：

```bash
OSP_MODULES=crm,sales,accounting npm run dev
# 或 OSP_MODULES=crm,sales,accounting
# 从仓库根目录运行；Rust 会加载依赖模块。
```

新企业只能选择已安装的模块；缺少的模块会跳过并显示警告。

| 变量/flag | 默认值 | 含义 |
|---|---|---|
| `OSP_PORT` / `PORT` / `--port=` | `3000` | 监听端口 |
| `OSP_PROCESS_ROLE` | `all` | `api` 仅 HTTP，`worker` 仅后台任务，`all` 两者；Compose 按 service 指定 |
| `OSP_RATE_LIMIT` | `600` | 每 IP 每分钟有效 API 配额；计数目前保存在各进程内存 |
| `OSP_TRUSTED_PROXIES` | 空 | 逗号分隔的可信代理 IP/CIDR。仅直接 peer 在列表内时才从右向左解析 `X-Forwarded-For` 并移除可信 hop。示例 `127.0.0.1/32,10.0.0.0/8`；不要加入客户端 IP 或互联网。 |
| `DATABASE_URL` | — | 必填 PostgreSQL URL；`sslmode` 支持 `prefer`、`require`、`disable` |
| `OSP_MODULES` / `--modules=` | 全部 | 安装模块 |
| `OSP_JOBS_INTERVAL_SEC` | `60` | scheduler 周期；`0` 关闭 jobs 和 bank-feed schedules；feeds 共用 worker tick |
| `OSP_COMM_CONCURRENCY` | `4` | 每 worker 通讯投递并发数（1–64） |
| `OSP_EINVOICE_CONCURRENCY` | `2` | 每 worker 电子发票请求并发数（1–16） |
| `OSP_DEMO` | 开发 `1` · 生产 `0` | 启用 `POST /api/demo` 和“试用”按钮 |
| `OSP_SIGNUP` | Compose 为 `0`；初始化脚本设 `1` | 创建首个租户/管理员后关闭 |
| `OSP_TOTP_ENCRYPTION_KEY` | 空 | TOTP secret 加密用 Base64 32-byte key；启用 MFA 前必须设置 |
| `OSP_METRICS_TOKEN` | 空 | 设为 32+ 字符随机 secret 后启用 `/metrics`；限制在私有监控网络 |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 空 | base URL 启用 OTLP/HTTP trace；自动追加 `/v1/traces` |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 空 | 完整 trace URL，优先于通用 endpoint |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | 空 | exporter auth/routing headers；token 存 secret manager |
| `OSP_OUTBOX_INTERVAL_SEC` | `2` | webhook outbox 周期；`0` 暂停 worker |
| `NODE_ENV=production` | — | 默认关闭 demo，启用 JSON 访问日志（时间、request ID、method、状态、耗时） |

服务器收到 `SIGINT`/`SIGTERM` 会优雅关闭并断开 DB。Rustls 使用系统 CA 验证证书链和 hostname。`sslmode=prefer` 为默认值，仅当服务器不支持 TLS 时才回退明文。托管 PostgreSQL/不可信网络应使用 `require`；私有 CA 加入系统 trust store 或将 `SSL_CERT_FILE` 指向 PEM。仅在受控隔离网络使用 `disable`。

## 4. PostgreSQL、备份与升级

PostgreSQL 存放所有业务数据、租户、用户（密码哈希和加密 MFA secret）、会话（token 哈希）、事件日志和审计记录。每个业务表都有 tenant key 和强制 RLS。核心表为 `osp_tenants`、`osp_users`、`osp_sessions`、`osp_events`、`osp_audit`、`osp_failures`、`osp_outbox`、`osp_schema`、`osp_schema_version`；业务数据表名为 `<module>__<entity>`。

```bash
umask 077
export OSP_BACKUP_ENCRYPTION_KEY="$(openssl rand -hex 32)"
npm run backup -- "data/backup/osp-$(date +%F).dump.enc"
```

备份结束前用 `pg_restore --list` 验证。设置 `OSP_BACKUP_ENCRYPTION_KEY`（32 字节、64 位 hex 或 base64）时用 AES-256-GCM；未设置会警告并生成明文 dump。密钥单独存 secret manager，保留各备份代对应的密钥并定期演练恢复；丢失密钥无法解密。在权限受限的临时目录解密/恢复：

```bash
node tools/decrypt-backup.mjs data/backup/osp-YYYY-MM-DD.dump.enc /secure-temp/osp.dump
pg_restore --exit-on-error --dbname "$DATABASE_URL" /secure-temp/osp.dump
rm -f /secure-temp/osp.dump
```

备份副本放在 Docker 主机之外；归档加密不能替代磁盘/运行中 volume 加密。完整租户 dump 需具有 RLS 读取权限的 backup admin；不要用没有 `BYPASSRLS` 的 `osp_app`。示例使用单独的 PostgreSQL 容器管理员；不得把其凭证放进应用 `DATABASE_URL`。建议每天通过 cron/Task Scheduler 备份，保留至少 7 份、复制到异机并定期演练。恢复时停应用，在目标环境重建数据库，必要时解密、执行 `pg_restore` 后再启动。先在 staging 测试；没有计划和已验证备份时，不要覆盖 production。启动时 migration 在事务内自动执行。**升级前必须备份；不支持降级。**

## 5. 代理、验证及日常运维

**Caddy：**

```
osp.congty.vn {
  encode gzip
  reverse_proxy 127.0.0.1:3000
  header Strict-Transport-Security "max-age=31536000; includeSubDomains"
}
```

**nginx：**

```nginx
server {
  listen 443 ssl http2;
  server_name osp.congty.vn;
  # ssl_certificate ...; ssl_certificate_key ...;
  add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
  client_max_body_size 6m;                    # CSV import up to 5 MB
  limit_req_zone $binary_remote_addr zone=osp:10m rate=20r/s;
  location / {
    limit_req zone=osp burst=40 nodelay;
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header X-Request-Id $request_id;
    proxy_read_timeout 35s;
  }
}
```

应用看到的是代理 IP，因此 **IP 限流必须在代理配置**（见[安全指南](../../SECURITY.md)）。[`Dockerfile`](../../../Dockerfile) 多阶段构建 Rust 并以非特权用户运行；[`docker-compose.yml`](../../../docker-compose.yml) 提供 PostgreSQL 和 volume。运行 `docker compose up --build -d`；`docker compose ps` 应显示 `osp`、`postgres` 为 healthy。

`flows.rs` 的参考测量使用 kernel 和真实 PostgreSQL：`cargo test --manifest-path server/Cargo.toml --test flows -- --nocapture`。这是 debug build，不经过网络，不能代表生产 HTTP 负载；旧 runtime 的测量已移除。PostgreSQL 支持多进程/container；同租户写入使用 advisory transaction lock。筛选、排序、分页由 PostgreSQL 执行，数据增长后须按实际 workload 调整索引。CRUD 每页最多取 25 行；对账可能读取多页，大租户需评估 DB/浏览器内存。副本共享 DB 和租户锁，但 Governor 配额按进程计算；多副本时在代理设总限额。

独立 Linux 演练（包括真实数据库恢复）：

```bash
docker build -t osp-suite:rust-web-verification .
npm run test:container
```

它检查 health、sales API、应用角色的 RLS、`pg_dump`/`pg_restore`、重启以及恢复的数据/会话。使用独立临时 project、凭证和 volume，不会部署到现有 production。

| 日常任务 | 操作 |
|---|---|
| 存活检查 | `GET /api/health` → `{status:"ok", modules, tenants}` |
| 排查错误 | 从错误响应取 `requestId` 并在 access log 搜索 |
| 查看操作 | Settings → Audit log 或 `GET /api/t/:tid/audit` |
| 查失败自动化 | Settings → Event stream；`✕ <module>: <reason>` |
| 紧急撤权 | 锁定用户（撤销全部 session/token）或撤销单个 token |
| 按要求删除企业 | Settings → Data → Danger zone；先导出数据 |

生产检查：通过[安全清单](../../SECURITY.md#9-checklist-triển-khai-production)；`npm run check` 和 `npm run e2e` 通过；自动备份且至少成功演练恢复一次；启用 HTTPS、HSTS、代理限流；决定 `OSP_SIGNUP`/`OSP_DEMO`；指定服务中断告警接收人。

## 6. 可选 OIDC 单点登录

一个 OpenID Connect provider 可供所有租户账户使用。设置 `OSP_OIDC_ISSUER_URL`、`OSP_OIDC_CLIENT_ID`、`OSP_OIDC_CLIENT_SECRET`，以及指向公开 callback 的 `OSP_OIDC_REDIRECT_URI`（通常为 `https://your-host/oidc-callback.html`）。在 provider 注册完全一致的 URI，且 `OSP_PUBLIC_URL` 使用同一 HTTPS origin。Provider 必须返回含已验证 email claim 的 ID token；设置有效后出现登录按钮。授权码流程使用 PKCE、state、nonce、TLS discovery 和短期加密 HttpOnly cookie。首次登录只关联输入租户中已存在、启用且验证邮箱完全匹配的账户；不创建账户或角色。后续登录按 issuer/subject 匹配；现有 MFA 仍须验证。Client secret 至少 32 字节，并用于加密流程 cookie；各副本/部署必须保持一致。

## 7. 银行对账单与 Webhook

Integration Hub 支持 `casso_bank_feed`（Casso Flow v3）、`sepay_bank_feed`（SePay）、`plaid_bank_feed`（Plaid）、`salt_edge_bank_feed`（Salt Edge）。这些 adapter 获取/接收交易用于对账，不会发起付款。无合适实时连接时仍可导入 CSV、CAMT.053、OFX/QFX。越南配置 Casso Flow v3 或 SePay，并把各银行账户映射到 ledger account。覆盖和延迟取决于 provider 连接方式、银行、账户类型和订阅：Casso 文档含官方 API 与定时/RPA 连接；SePay 文档含银行 API 和 SMS feed。国际账户可用性取决于机构/产品。Plaid 当前账户数据市场包括美国、加拿大、英国和列出的欧洲国家；不覆盖越南。接入前查看 Salt Edge 该国/银行实时覆盖，不要假设支持越南。Provider 覆盖独立于 OSP 变化。参考：[Casso 覆盖](https://casso.vn/api-ngan-hang/)、[Casso Flow v3](https://flow.casso.vn/docs/)、[SePay 银行指南](https://docs.sepay.vn/them-tai-khoan-ngan-hang.html)、[Plaid 国家](https://support.plaid.com/hc/en-us/articles/27895826947735-What-Plaid-products-are-supported-in-each-country-and-region)、[Salt Edge 覆盖](https://www.saltedge.com/products/account_information/coverage)、[Salt Edge API](https://docs.saltedge.com/v6/api_reference/)。

通过 HTTPS 暴露 `POST /api/hooks/bank-feed/{tenantId}/{connectorId}`；代理需保留原 JSON body 和 provider headers。每个启用 connector 配置 runtime secret `OSP_BANK_WEBHOOK_SECRET_<UPPERCASE_NAME>`；connector 配置只保存变量名和账户映射。SePay 要求 HMAC-SHA256、JSON 和匹配的 `webhook_account_number`；Casso legacy webhook 使用 provider `secure-token` 和匹配的 `webhook_account_id`。不要把 secret 值写入 connector JSON 或源码。Casso V2 未启用，因为其公开 payload 缺少有符号交易方向和安全映射所需的 Casso 子账户。

## 8. 通过 GitHub Actions 部署到 K3s

仓库提供 K3s Kustomize bundle；从 `main` 发布镜像后，workflow 会执行部署。GitHub Actions **secret** `KUBECONFIG` 需包含有权访问集群的 kubeconfig；**variable** `K3S_HOST` 需为真实的小写 HTTPS DNS 主机名。若 GHCR 镜像为私有镜像，还需设置具有 `read:packages` 权限的 **secret** `GHCR_PULL_TOKEN`；`GHCR_PULL_USERNAME` 可选，默认使用 workflow actor。`osp` namespace 中必须已有 `osp-tls` Secret，类型为 `kubernetes.io/tls`，其中 certificate/private key 对应准确的 `K3S_HOST`；CI 在应用 manifest 前会检查类型和证书主机名。缺少 `KUBECONFIG` 时会跳过部署。关于持久 StorageClass、secrets、配置和运维，请参阅 [K3s bundle 指南](../../../deploy/k3s/README.md)。
