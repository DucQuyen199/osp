# Deployment and operations

**Language:** [Tiếng Việt](../../DEPLOYMENT.md) · [English](DEPLOYMENT.md) · [简体中文](../zh-CN/DEPLOYMENT.md) · [Español](../es/DEPLOYMENT.md) · [日本語](../ja/DEPLOYMENT.md) · [Français](../fr/DEPLOYMENT.md) · [Documentation index](../README.md)

## 1. Requirements and Docker Compose

Use Docker Engine/Compose, a persistent PostgreSQL volume, and an **HTTPS reverse proxy** (Caddy/nginx/Traefik). The app does not terminate TLS.

From the repository root on Linux, create secrets:

```bash
sh deploy/create-env.sh
```

This creates `.env` with distinct random passwords for the PostgreSQL superuser and app role. It has mode `600`, is Git-ignored, is not included in the image, and is never overwritten. `OSP_SIGNUP=1` is only for the first tenant/admin. Restrict first signup to an SSH tunnel and keep proxy/firewall closed until complete. Store secrets in a password manager; do not send or commit `.env`.

Point DNS and HTTPS proxy to `127.0.0.1:3000`, then run:

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl --fail http://127.0.0.1:3000/api/health
```

`osp` is the Rust API, `osp-worker` runs scheduler and webhook/notification/e-invoice queues, `postgres` is PostgreSQL 17. Both app processes run migrations under a PostgreSQL lock. API binds only to loopback, worker opens no HTTP port, and PostgreSQL is not published to the host. `DATABASE_URL` uses non-superuser `osp_app`; demo is off by default. After creating the first tenant/admin through SSH, set `OSP_SIGNUP=0` and run `docker compose up -d --force-recreate osp` before opening the proxy. Signup also requires `OSP_PUBLIC_URL` set to the real HTTPS origin and SMTP or `OSP_COMM_EMAIL_ENDPOINT`; UI/API refuse signup without email transport.

Workers can be scaled separately:

```bash
docker compose up -d --scale osp-worker=3
docker compose ps
```

Workers claim queues with PostgreSQL locks (`SKIP LOCKED`) and leases. Multiple workers and schedulers can run; jobs are locked and checked before state changes. Choose worker count for load and PostgreSQL connection limits; production load testing is still needed.

## 2. Email, MFA, monitoring, and invoices

### Email, verification, and password reset

Email is required before first signup; other messages queue until their channel transport exists. Use `OSP_COMM_EMAIL_ENDPOINT` or SMTP. SMTP requires `OSP_COMM_SMTP_HOST`, `OSP_COMM_EMAIL_FROM`, optional `OSP_COMM_SMTP_USERNAME`/`OSP_COMM_SMTP_PASSWORD`, and `OSP_COMM_SMTP_MODE=implicit_tls` (default port 465) or `starttls` (default 587). Both require TLS; plaintext SMTP is unsupported. `OSP_COMM_SMTP_PORT` overrides the default. When SMTP host is set, SMTP handles email while HTTPS remains available for SMS; without SMTP, the HTTPS email provider is used. HTTP provider tokens use Bearer auth; optional `*_FROM` values are included in JSON. Provider accepts `POST application/json` with `channel`, `to`, `from`, `subject`, `text`, `tenantId`, `messageId`, and returns 2xx after acceptance; use `messageId` as idempotency key. Attachments add `attachment: { filename, contentType, content }`, where `content` is UTF-8; report delivery requires provider support. Network/429/5xx errors retry exponentially up to 8 attempts; permanent rejections and missing tenant contacts fail. `OSP_COMM_INTERVAL_SEC` controls worker interval.

Verification and password reset use the same worker. `OSP_COMM_CONCURRENCY` is 1–64 per worker (default 4); respect provider limits. `OSP_PUBLIC_URL` is the public HTTPS origin (localhost HTTP is allowed in local development). Signup queues a one-time 24-hour verification link and issues no usable login token until verified. Reset responses match for existing/unknown accounts; valid requests queue a one-time 30-minute token, at most 3 messages/account/hour. Expired links are not sent. Successful reset changes the Argon2id password, consumes reset tokens, and revokes that user's active browser sessions and API tokens.

### Optional authenticator MFA

Before enabling TOTP, set `OSP_TOTP_ENCRYPTION_KEY` to Base64 of 32 random bytes (`openssl rand -base64 32`). Keep it stable in the secret manager and every replica; do not commit or rotate during ordinary deployment. It encrypts authenticator secrets with AES-256-GCM. If missing/changed, MFA users cannot log in until an admin resets MFA. A tenant admin can reset it at **Settings → Users** with a recorded reason; this revokes sessions and API tokens. Users enable MFA from the account menu, confirm a live TOTP code, and save one-time recovery codes. Login challenges expire in 5 minutes and allow 5 attempts.

### Optional Prometheus metrics and tracing

Set `OSP_METRICS_TOKEN` to a random secret of 32+ characters to enable `GET /metrics`; without it, endpoint returns 404. Scrapes require `Authorization: Bearer <token>`. Metrics include HTTP counts by status class, response-time histogram, and totals of open workflow/job failures and dead-letter deliveries, with no tenant labels/IDs. Start with [`prometheus-alerts.yml`](../../prometheus-alerts.yml), change `job="osp"` to your scrape job, configure an Alertmanager receiver and tune thresholds/`for`; keep scraping private or use proxy HTTPS and store token in the secret manager.

For tracing, run an OpenTelemetry Collector or OTLP/HTTP receiver. Set `OTEL_EXPORTER_OTLP_ENDPOINT` to the base URL (e.g. `http://otel-collector:4318`) or `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` to the full URL (e.g. `http://otel-collector:4318/v1/traces`). Tracing is off if neither is set. This build sends HTTP/protobuf batches and accepts standard OTLP headers/timeouts. W3C `traceparent` is continued; only HTTP request spans with method/request ID are exported. URL paths and worker events are excluded to avoid tenant/record identifiers. Keep collector private or use HTTPS and store credentials in the secret manager; batches flush on graceful shutdown.

### E-invoice adapters and SePay

The Rust worker issues posted accounting invoices and processes cancellation requests through registered `EInvoiceProvider` adapters. Set `OSP_EINVOICE_ENDPOINT` to register the default HTTPS REST adapter. `OSP_EINVOICE_PROVIDER` defaults to `rest`; `OSP_EINVOICE_TOKEN` is the optional bearer token; timeout is 1–120 seconds; `OSP_EINVOICE_CONCURRENCY` is 1–16 (default 2); `OSP_EINVOICE_INTERVAL_SEC=0` disables the worker. Network, HTTP 408/425/429, and 5xx errors retry up to 8 times with exponential delay from 1 to 64 minutes; permanent rejections remain failed for review. Manual retry resets attempts. Without an adapter, requests remain pending.

Deployments may register compiled adapters with `EInvoiceProviderRegistry` and start via `spawn_einvoice_worker_with_registry`. Tenant `einvoiceProvider` selects the adapter for new requests; selection is snapshotted so later changes do not reroute queued work. Registry default applies without a tenant override. Resolve adapter credentials from environment/secret manager; never put provider tokens, certificates, or passwords in tenant settings. REST sends `X-OSP-Tenant-ID` and tenant-scoped `Idempotency-Key`; receiver must honor it for restart recovery. **Settings → E-invoicing** lists registered adapters and account-map status; `PATCH /settings` rejects unregistered/unmapped choices. For SePay, keep `providerAccountId`, `templateCode`, and `invoiceSeries` in the server-side tenant map; the page stores only adapter code.

The built-in SePay eInvoice v1 adapter activates with `OSP_SEPAY_EINVOICE_CLIENT_ID`. Configure `OSP_SEPAY_EINVOICE_CLIENT_SECRET`, `OSP_SEPAY_EINVOICE_BASE_URL` (default `https://einvoice-api.sepay.vn`; sandbox `https://einvoice-api-sandbox.sepay.vn`), `OSP_SEPAY_EINVOICE_PAYMENT_METHOD`, and `OSP_SEPAY_EINVOICE_TENANT_CONFIG`, a server-side JSON map keyed by OSP tenant ID with `providerAccountId`, `templateCode`, and `invoiceSeries`. Each SePay tenant needs an explicit entry; the adapter fails closed otherwise. Tenant setting remains `{ "einvoiceProvider": "sepay" }`; credentials/account IDs never go in tenant settings. Optional `OSP_SEPAY_EINVOICE_TIMEOUT_SEC` is 1–120 seconds.

SePay issue, replacement, and adjustment are asynchronous. The durable request stores the tracking code and workers poll it later; `Pending` never means `issued`. Unknown create/correction outcomes are reconciled by stable reference and never resubmitted. Issue requires buyer name, currency (`VND`, `USD`, `CAD`), ISO date, and line names, units, quantities, prices, and explicit tax rates. Replacement sends complete corrected buyer/line data through the [replacement API](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-thay-the), references source SePay code, and uses `-TT1`, `-TT2`, etc. Source stays `issued` until confirmed. Adjustment sends signed delta lines or corrected buyer info through the [adjustment API](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-dieu-chinh), references original issue, and uses `-DC1`, `-DC2`, etc. Source becomes `adjusted` only after confirmation. First correction method locks out switching adjustment/replacement. Adjustment POSTs require idempotency; uncertain outcomes cannot be resubmitted. A failed correction is editable only when provider definitively rejected it. SePay has no cancellation API for issued invoices; use adjustment/replacement per provider rules.

The REST adapter implements the OSP JSON contract and is not certified for VNPT, Viettel, MISA, or another vendor. A production adapter requires current provider specification, sandbox, credentials, applicable signing certificate, and successful sandbox issue/cancel.

## 3. Modules and environment

For local first setup, create an SSH tunnel with `ssh -L 3000:127.0.0.1:3000`, open `http://127.0.0.1:3000`, create the business/admin, then close the tunnel. Point the domain/proxy to the app only after signup is off and health is green. Changing `.env` passwords does not change roles in an existing volume: PostgreSQL uses them only on first volume creation. Rotate an active role with a planned SQL operation and update app config at the same time.

Install selected modules (dependencies and core modules are loaded automatically):

```bash
OSP_MODULES=crm,sales,accounting npm run dev
# or: OSP_MODULES=crm,sales,accounting
# Run at repository root; Rust loads dependencies.
```

New businesses can select only installed modules; missing modules are skipped with a warning.

| Variable / flag | Default | Meaning |
|---|---|---|
| `OSP_PORT` / `PORT` / `--port=` | `3000` | Listening port |
| `OSP_PROCESS_ROLE` | `all` | `api` HTTP only, `worker` background only, `all` both; Compose sets service roles |
| `OSP_RATE_LIMIT` | `600` | Effective API requests/IP/minute; counters are per-process memory |
| `OSP_TRUSTED_PROXIES` | empty | Comma-separated trusted proxy IP/CIDR. Only a listed direct peer enables right-to-left `X-Forwarded-For` parsing and trusted-hop removal. Example `127.0.0.1/32,10.0.0.0/8`; never include client IPs or Internet. |
| `DATABASE_URL` | — | Required PostgreSQL URL; `sslmode`: `prefer`, `require`, `disable` |
| `OSP_MODULES` / `--modules=` | all | Modules to install |
| `OSP_JOBS_INTERVAL_SEC` | `60` | Scheduler tick; `0` disables jobs/bank-feed schedules; feeds share worker tick |
| `OSP_COMM_CONCURRENCY` | `4` | Communication deliveries per worker (1–64) |
| `OSP_EINVOICE_CONCURRENCY` | `2` | E-invoice requests per worker (1–16) |
| `OSP_DEMO` | `1` dev · `0` production | Enables `POST /api/demo` and “Try demo” |
| `OSP_SIGNUP` | `0` Compose; init script sets `1` | Disable after first tenant/admin |
| `OSP_TOTP_ENCRYPTION_KEY` | empty | Base64 32-byte TOTP key; set before enabling MFA |
| `OSP_METRICS_TOKEN` | empty | Enables `/metrics` with random secret of 32+ characters; keep on private monitoring network |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | empty | OTLP/HTTP trace base URL; exporter appends `/v1/traces` |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | empty | Full trace URL; takes precedence over general endpoint |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | empty | Exporter auth/routing headers; tokens belong in secret manager |
| `OSP_OUTBOX_INTERVAL_SEC` | `2` | Webhook outbox interval; `0` pauses worker |
| `NODE_ENV=production` | — | Disables demo by default; JSON access logs include time, request ID, method, status, duration |

Server shuts down gracefully on `SIGINT`/`SIGTERM` and closes DB. Rustls verifies certificate chain/hostname using OS CAs. `sslmode=prefer` is default and falls back to cleartext only if server lacks TLS. Use `require` for managed PostgreSQL/untrusted networks; install private CA in OS trust store or set `SSL_CERT_FILE` to PEM. Use `disable` only on a controlled isolated network.

## 4. PostgreSQL, backups, and upgrades

PostgreSQL stores all business data, tenants, users (password hashes and encrypted MFA secrets), sessions (hashed tokens), event logs, and audit records. Every business table has tenant key and mandatory RLS. Core tables: `osp_tenants`, `osp_users`, `osp_sessions`; `osp_events`, `osp_audit`, `osp_failures`, `osp_outbox`; `osp_schema`, `osp_schema_version`; business data `<module>__<entity>`.

```bash
umask 077
export OSP_BACKUP_ENCRYPTION_KEY="$(openssl rand -hex 32)"
npm run backup -- "data/backup/osp-$(date +%F).dump.enc"
```

Backup verifies with `pg_restore --list`. With `OSP_BACKUP_ENCRYPTION_KEY` (32 bytes; 64 hex characters or base64), it uses AES-256-GCM; without a key it warns and writes plaintext. Keep key separate in a secret manager, retain the matching key for every backup generation, and regularly test restores; a lost key cannot be recovered. Decrypt/restore in a restricted temporary directory:

```bash
node tools/decrypt-backup.mjs data/backup/osp-YYYY-MM-DD.dump.enc /secure-temp/osp.dump
pg_restore --exit-on-error --dbname "$DATABASE_URL" /secure-temp/osp.dump
rm -f /secure-temp/osp.dump
```

Keep copies off the Docker host; archive encryption does not replace disk/live-volume encryption. A full-tenant dump requires backup admin with RLS read access; do not use `osp_app` without `BYPASSRLS`. The example uses a separate PostgreSQL container admin; never place its credentials in app `DATABASE_URL`. Recommended: daily cron/Task Scheduler, at least 7 copies, off-host copies, and restore drills. Restore by stopping app, rebuilding DB in chosen environment, decrypting if needed, running `pg_restore`, then restarting app. Test on staging; never overwrite production without a plan and verified backup. Schema migrations run transactionally at startup. **Back up before every upgrade. Downgrades are unsupported.**

## 5. Proxy, Docker, verification, and operations

**Caddy:**

```
osp.congty.vn {
  encode gzip
  reverse_proxy 127.0.0.1:3000
  header Strict-Transport-Security "max-age=31536000; includeSubDomains"
}
```

**nginx:**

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

The app sees proxy IP, so **IP rate limiting must be configured at the proxy** ([security guide](../../SECURITY.md)). [`Dockerfile`](../../../Dockerfile) uses multi-stage Rust build and unprivileged user; [`docker-compose.yml`](../../../docker-compose.yml) supplies PostgreSQL/volume. `docker compose up --build -d`; check `docker compose ps` for healthy `osp` and `postgres`.

The `flows.rs` reference measurement uses kernel and real PostgreSQL: `cargo test --manifest-path server/Cargo.toml --test flows -- --nocapture`. It is a debug build, skips network, and is not production HTTP load data; old-runtime measurements were removed. PostgreSQL supports multiple processes/containers; writes within a tenant use advisory transaction locks. Filtering/sorting/pagination run in PostgreSQL, whose indexes need workload tuning. CRUD pages fetch up to 25 rows; reconciliation may load multiple pages, so assess DB/browser memory for large tenants. Replicas share DB and tenant locks, but Governor quota is per process; set aggregate limits at proxy.

Standalone Linux verification, including a real DB restore:

```bash
docker build -t osp-suite:rust-web-verification .
npm run test:container
```

Checks health, sales API, app-role RLS, `pg_dump`/`pg_restore`, restart, and restored data/sessions. Uses its own temporary project/credentials/volume; does not deploy to an existing production environment.

| Daily task | Procedure |
|---|---|
| Liveness | `GET /api/health` → `{status:"ok", modules, tenants}` |
| Investigate error | Use response `requestId` to find access log entry |
| Review actions | Settings → Audit log or `GET /api/t/:tid/audit` |
| Failed automation | Settings → Event stream; `✕ <module>: <reason>` |
| Urgent access revocation | Lock user (revokes all sessions/tokens) or revoke one token |
| Delete business | Settings → Data → Danger zone; export first |

Production checklist: pass [security checklist](../../SECURITY.md#9-checklist-triển-khai-production); `npm run check` and `npm run e2e` pass; automated backups and a successful restore test; HTTPS, HSTS, and proxy rate limits; decide `OSP_SIGNUP`/`OSP_DEMO`; assign an outage alert recipient.

## 6. Optional OIDC single sign-on

One OpenID Connect provider can serve all tenant accounts. Set `OSP_OIDC_ISSUER_URL`, `OSP_OIDC_CLIENT_ID`, `OSP_OIDC_CLIENT_SECRET`, and `OSP_OIDC_REDIRECT_URI` to the public callback (normally `https://your-host/oidc-callback.html`). Register that exact URI with provider and keep `OSP_PUBLIC_URL` on same HTTPS origin. Provider must return ID token with verified email; button appears when settings are valid. Authorization code uses PKCE, state, nonce, TLS discovery, and short-lived encrypted HttpOnly cookie. First sign-in links only an existing active account in the entered tenant with exactly matching verified email; it never creates accounts or assigns roles. Later sign-ins use issuer/subject. Existing MFA remains required. Secret must be at least 32 bytes and encrypts flow cookie; keep stable across replicas/deployments.

## 7. Bank feeds and webhooks

Integration Hub supports `casso_bank_feed` (Casso Flow v3), `sepay_bank_feed` (SePay), `plaid_bank_feed` (Plaid), `salt_edge_bank_feed` (Salt Edge). These retrieve/receive transactions for reconciliation; they do not initiate payments. CSV, CAMT.053, and OFX/QFX imports remain available. In Vietnam, configure Casso Flow v3 or SePay and map each connected account to ledger account. Coverage/latency depend on provider method, bank, account type, and subscription: Casso documents official API and scheduled/RPA connections; SePay documents bank API and SMS feeds. International availability depends on institution/product. Plaid account-data markets include US, Canada, UK, and listed European countries; its bank-data coverage does not include Vietnam. Check Salt Edge live country/bank coverage; do not assume Vietnam is supported. Coverage changes independently of OSP. References: [Casso coverage](https://casso.vn/api-ngan-hang/), [Casso Flow v3](https://flow.casso.vn/docs/), [SePay bank guide](https://docs.sepay.vn/them-tai-khoan-ngan-hang.html), [Plaid countries](https://support.plaid.com/hc/en-us/articles/27895826947735-What-Plaid-products-are-supported-in-each-country-and-region), [Salt Edge coverage](https://www.saltedge.com/products/account_information/coverage), [Salt Edge API](https://docs.saltedge.com/v6/api_reference/).

Expose `POST /api/hooks/bank-feed/{tenantId}/{connectorId}` over HTTPS; proxy must preserve original JSON body and provider headers. For each enabled connector, set runtime secret `OSP_BANK_WEBHOOK_SECRET_<UPPERCASE_NAME>`; connector stores only variable name and account mapping. SePay requires HMAC-SHA256, JSON, and matching `webhook_account_number`; Casso legacy uses provider `secure-token` and matching `webhook_account_id`. Never put secret value in connector JSON or source control. Casso V2 is disabled because its published payload lacks signed transaction direction and Casso subaccount needed for safe mapping.

## 8. K3s deployment through GitHub Actions

The repository includes a Kustomize bundle for K3s; the workflow deploys after publishing an image from `main`. Set the GitHub Actions **secret** `KUBECONFIG` to a kubeconfig authorized for the cluster and the **variable** `K3S_HOST` to the real lowercase HTTPS DNS hostname. If the GHCR image is private, also set **secret** `GHCR_PULL_TOKEN` with `read:packages` access; `GHCR_PULL_USERNAME` is optional and defaults to the workflow actor. Namespace `osp` must already contain an `osp-tls` Secret of type `kubernetes.io/tls` with a certificate/private key valid for that exact `K3S_HOST`; CI checks the type and certificate hostname before applying manifests. Deployment is skipped when `KUBECONFIG` is absent. See the [K3s bundle guide](../../../deploy/k3s/README.md) for durable StorageClass, secrets, configuration, and operations.
