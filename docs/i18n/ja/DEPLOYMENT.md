# デプロイと運用

**言語:** [Tiếng Việt](../../DEPLOYMENT.md) · [English](../en/DEPLOYMENT.md) · [简体中文](../zh-CN/DEPLOYMENT.md) · [Español](../es/DEPLOYMENT.md) · [日本語](DEPLOYMENT.md) · [Français](../fr/DEPLOYMENT.md) · [ドキュメント索引](../README.md)

## 1. 要件と Docker Compose

Docker Engine/Compose、PostgreSQL の永続 volume、前段の **HTTPS reverse proxy**（Caddy/nginx/Traefik）が必要です。アプリは TLS を終端しません。

Linux のリポジトリルートで秘密設定を生成します。

```bash
sh deploy/create-env.sh
```

スクリプトは PostgreSQL superuser とアプリ role 用に別々のランダムパスワードを `.env` に作成します。ファイル権限は `600`、Git の対象外で、イメージに含まれず、既存ファイルを上書きしません。`OSP_SIGNUP=1` は最初の tenant/admin 作成時だけ使用します。初回登録は SSH tunnel に限定し、完了まで proxy/firewall を閉じてください。秘密情報は password manager に保管し、`.env` を送信/commit しないでください。

DNS と HTTPS proxy を `127.0.0.1:3000` に向け、次を実行します。

```bash
docker compose config --quiet
docker compose up --build -d
docker compose ps
curl --fail http://127.0.0.1:3000/api/health
```

`osp` は Rust API、`osp-worker` は scheduler と webhook/通知/e-invoice queue、`postgres` は PostgreSQL 17 です。アプリの両プロセスは起動時に PostgreSQL lock の下で migration を実行します。API は loopback のみで bind、worker は HTTP port を開かず、PostgreSQL port は host に公開しません。`DATABASE_URL` は superuser ではない `osp_app` role を使用します。demo は既定で無効です。SSH tunnel 経由で最初の tenant/admin を作成後、`.env` の `OSP_SIGNUP=0` に変更し、proxy を公開する前に `docker compose up -d --force-recreate osp` を実行します。登録には実際の HTTPS origin を設定した `OSP_PUBLIC_URL` と SMTP または `OSP_COMM_EMAIL_ENDPOINT` も必要です。メール transport がない場合、UI/API は登録を拒否します。

API port を増やさず worker だけを拡張できます。

```bash
docker compose up -d --scale osp-worker=3
docker compose ps
```

worker は PostgreSQL lock（`SKIP LOCKED`）と lease で queue を取得するため複数起動できます。scheduler job も複数 worker で動作し、状態変更の前に lock と再確認を行います。worker 数は負荷と PostgreSQL 接続上限に合わせて決めてください。本番環境での負荷試験も必要です。

## 2. メール、MFA、監視、電子請求書

### メール、検証、パスワード再設定

最初の登録前にメールが必要です。他のメッセージは channel transport の設定まで queue に残ります。メールには `OSP_COMM_EMAIL_ENDPOINT` または SMTP を使用します。SMTP では `OSP_COMM_SMTP_HOST`、`OSP_COMM_EMAIL_FROM`、任意の `OSP_COMM_SMTP_USERNAME`/`OSP_COMM_SMTP_PASSWORD`、および `OSP_COMM_SMTP_MODE=implicit_tls`（既定 port 465）または `starttls`（既定 587）を設定します。どちらも TLS 必須で、平文 SMTP は非対応です。`OSP_COMM_SMTP_PORT` で既定 port を上書きできます。SMTP host 設定時はメールに SMTP、SMS には HTTPS を利用できます。SMTP がなければ既存の HTTPS メール provider を使用します。HTTP provider token は Bearer 認証で、任意の `*_FROM` は JSON request に含まれます。Provider は `channel`、`to`、`from`、`subject`、`text`、`tenantId`、`messageId` を含む `POST application/json` を受け、受理後に 2xx を返します。`messageId` を idempotency key として扱ってください。添付ファイルは `attachment: { filename, contentType, content }` を追加し、`content` は UTF-8 です。レポート添付を送る provider はこの任意 property に対応する必要があります。ネットワーク/429/5xx は指数 backoff で最大 8 回再試行し、恒久拒否や tenant 連絡先不足は失敗になります。`OSP_COMM_INTERVAL_SEC` は worker 間隔です。

メール検証とパスワード再設定は同じ worker を使います。`OSP_COMM_CONCURRENCY` は worker ごとに 1–64（既定 4）で、provider の rate limit に合わせてください。`OSP_PUBLIC_URL` は公開 HTTPS origin を設定します（ローカル開発では localhost HTTP 可）。登録は一度だけ使える 24 時間の検証リンクを queue に入れ、検証前に有効な login token は発行しません。再設定の応答は既存/不明アカウントで同一です。有効な要求では 30 分有効な一度限りの token を queue に入れ、1 account あたり 1 時間に最大 3 通です。期限切れリンクは送信しません。成功すると Argon2id password を変更し、reset token を消費し、そのユーザーの有効な browser session/API token を失効させます。

### 任意の MFA

TOTP を有効にする前に、`OSP_TOTP_ENCRYPTION_KEY` に 32 個のランダム byte の Base64（`openssl rand -base64 32`）を設定します。secret manager と全 replica で同じ値を維持し、通常デプロイで commit/変更しないでください。認証器 secret は AES-256-GCM で暗号化されます。鍵が未設定または変更されると、管理者が MFA を reset するまで MFA ユーザーはログインできません。tenant admin は記録された理由とともに **Settings → Users** から reset できます。その場合 session と API token が失効します。ユーザーは account menu で MFA を有効化し、現在の TOTP code を確認して、一度限りの recovery code を保存します。ログイン challenge は 5 分で期限切れになり、5 回試行できます。

### 任意の Prometheus metrics と tracing

`OSP_METRICS_TOKEN` に 32 文字以上のランダム secret を設定すると `GET /metrics` が有効になります。未設定なら 404 です。scrape は `Authorization: Bearer <token>` が必要です。metrics は status class ごとの HTTP 集計、応答時間 histogram、open workflow/job failure と dead-letter delivery の総数を含み、tenant label/ID は含みません。[`prometheus-alerts.yml`](../../prometheus-alerts.yml) を参考に `job="osp"` を scrape job 名に変更し、Alertmanager receiver を設定して threshold/`for` を調整します。scrape は private network または proxy HTTPS に限定し、token は secret manager に保管してください。

Tracing には OpenTelemetry Collector または OTLP/HTTP receiver を起動します。`OTEL_EXPORTER_OTLP_ENDPOINT` に base URL（例 `http://otel-collector:4318`）、または `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` に完全な trace URL（例 `http://otel-collector:4318/v1/traces`）を設定します。どちらも未設定なら tracing は無効です。この build は HTTP/protobuf batch を送り、標準 OTLP headers/timeout も受け付けます。W3C `traceparent` を引き継ぎます。method と request ID を含む HTTP request span のみを export します。tenant/record ID を避けるため URL path と worker event は除外します。Collector を private にするか HTTPS を使い、認証情報は secret manager に置いてください。graceful shutdown 時に batch を flush します。

### 電子請求書 adapter と SePay

Rust worker は登録済み `EInvoiceProvider` adapter を介して、会計に計上済みの請求書を発行し取消要求を処理します。`OSP_EINVOICE_ENDPOINT` を設定すると標準 HTTPS REST adapter を登録します。`OSP_EINVOICE_PROVIDER` の既定は `rest`、`OSP_EINVOICE_TOKEN` は任意の Bearer token、`OSP_EINVOICE_TIMEOUT_SEC` は 1–120 秒、`OSP_EINVOICE_CONCURRENCY` は 1–16（既定 2）、`OSP_EINVOICE_INTERVAL_SEC=0` は worker を停止します。ネットワーク、HTTP 408/425/429、5xx は 1–64 分の指数 delay で最大 8 回再試行します。恒久拒否は運用者確認用の失敗状態に残ります。手動 retry は回数を reset します。adapter 未設定の要求は pending のままです。

複数の compile 済み adapter を `EInvoiceProviderRegistry` に登録し、`spawn_einvoice_worker_with_registry` で起動できます。tenant の `einvoiceProvider` は新しい要求の adapter を選び、要求に snapshot されるため、後からの設定変更で queue 済み処理が再ルーティングされません。tenant override がなければ registry default を使用します。資格情報は adapter 内で環境変数または secret manager から取得し、provider token/証明書/password を tenant settings に置かないでください。REST adapter は `X-OSP-Tenant-ID` と tenant scope の `Idempotency-Key` を送り、receiver は worker 再起動後の復旧のためこれを守る必要があります。**Settings → E-invoicing** は登録済み adapter と account mapping 状態のみを表示し、`PATCH /settings` は未登録/未 mapping の選択を拒否します。SePay の `providerAccountId`、`templateCode`、`invoiceSeries` は server-side tenant map に保存し、画面には adapter code のみ保持します。

組み込み SePay eInvoice v1 adapter は `OSP_SEPAY_EINVOICE_CLIENT_ID` 設定時に有効になります。`OSP_SEPAY_EINVOICE_CLIENT_SECRET`、`OSP_SEPAY_EINVOICE_BASE_URL`（既定 `https://einvoice-api.sepay.vn`、sandbox は `https://einvoice-api-sandbox.sepay.vn`）、`OSP_SEPAY_EINVOICE_PAYMENT_METHOD`、`OSP_SEPAY_EINVOICE_TENANT_CONFIG` を設定します。後者は OSP tenant ID を key とし、tenant ごとの `providerAccountId`、`templateCode`、`invoiceSeries` を含む server-side JSON map です。SePay 利用 tenant ごとに明示的な entry が必要で、なければ adapter は fail closed します。tenant setting は `{ "einvoiceProvider": "sepay" }` のみで、資格情報/account ID はそこに保存されません。任意の `OSP_SEPAY_EINVOICE_TIMEOUT_SEC` は 1–120 秒です。

SePay の発行、置換、調整は非同期です。永続要求に provider tracking code を保存し、worker が後続 claim で poll します。`Pending` は `issued` に変わりません。不明な作成/訂正結果は安定 reference code で照合し、再送しません。発行には購入者名、通貨（`VND`/`USD`/`CAD`）、ISO 日付、明細名・単位・数量・価格・明示的な税率が必要です。置換は SePay [replacement API](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-thay-the) で修正後の購入者/明細一式を送信し、元請求書の SePay reference を参照し、連鎖ごとに `-TT1`、`-TT2` などを使います。成功確認まで元は `issued` のままです。調整は[adjustment API](https://developer.sepay.vn/vi/einvoice-api/v1/xuat-hoa-don-dieu-chinh)で符号付き差分明細、または情報訂正のみなら修正済み購入者情報を送り、元の発行 reference を参照して `-DC1`、`-DC2` などを使います。成功確認後のみ元を `adjusted` にします。初回に選んだ訂正方法を以後置換/調整で切り替えられません。Adjustment POST には idempotency key が必須で、不確定結果は再送不可です。provider が明確に受理していない場合のみ失敗訂正を編集できます。SePay は発行済み請求書の取消 API を提供しません。provider の訂正ルールに従い adjustment/replacement を使用します。

REST adapter は OSP JSON contract を実装しますが、VNPT、Viettel、MISA などの vendor API として認定されていません。本番 adapter には vendor の最新仕様、sandbox、資格情報、必要な署名証明書、および本番有効化前の sandbox 発行/取消成功が必要です。

## 3. モジュールと環境変数

初回ローカル設定では `ssh -L 3000:127.0.0.1:3000` で SSH tunnel を作り、`http://127.0.0.1:3000` を開いて business/admin を作成し、tunnel を閉じます。signup を無効にし health check が正常になってから domain/proxy を向けてください。`.env` の password を変えても既存 volume の role は変わりません。PostgreSQL は volume 初回作成時のみ設定値を使います。使用中 role の password 変更には計画した SQL 作業と同時の app 設定更新が必要です。

選択した module のみをインストールできます（依存と core module は自動ロード）：

```bash
OSP_MODULES=crm,sales,accounting npm run dev
# または OSP_MODULES=crm,sales,accounting
# repo root で実行。Rust が依存 module をロードします。
```

新規 business はインストール済み module のみ選択でき、未導入 module は警告とともに除外されます。

| 変数 / flag | 既定値 | 説明 |
|---|---|---|
| `OSP_PORT` / `PORT` / `--port=` | `3000` | listen port |
| `OSP_PROCESS_ROLE` | `all` | `api` は HTTP のみ、`worker` は background のみ、`all` は両方。Compose が service ごとに設定 |
| `OSP_RATE_LIMIT` | `600` | IP あたり毎分の実効 API 上限。現在 counter は process ごとの memory 内 |
| `OSP_TRUSTED_PROXIES` | 空 | 信頼する proxy IP/CIDR のカンマ区切り。直接接続 peer が一覧にある場合のみ `X-Forwarded-For` を右から解析して信頼 proxy hop を除外。例 `127.0.0.1/32,10.0.0.0/8`。client IP や Internet は含めない。 |
| `DATABASE_URL` | — | 必須 PostgreSQL URL。`sslmode`: `prefer`/`require`/`disable` |
| `OSP_MODULES` / `--modules=` | 全て | インストールする module |
| `OSP_JOBS_INTERVAL_SEC` | `60` | scheduler 周期。`0` で job と bank-feed schedule を停止。feed は worker tick を共有。 |
| `OSP_COMM_CONCURRENCY` | `4` | worker ごとの同時通信 delivery（1–64） |
| `OSP_EINVOICE_CONCURRENCY` | `2` | worker ごとの同時 e-invoice request（1–16） |
| `OSP_DEMO` | 開発 `1` · 本番 `0` | `POST /api/demo` と「Try demo」を有効化 |
| `OSP_SIGNUP` | Compose `0`、初期化 script `1` | 最初の tenant/admin 作成後に無効化 |
| `OSP_TOTP_ENCRYPTION_KEY` | 空 | TOTP secret 暗号化用 Base64 32-byte key。MFA 有効化前に設定 |
| `OSP_METRICS_TOKEN` | 空 | 32 文字以上のランダム secret で `/metrics` を有効化。監視 private network 限定 |
| `OTEL_EXPORTER_OTLP_ENDPOINT` | 空 | base URL で OTLP/HTTP trace を有効化。`/v1/traces` を追加 |
| `OTEL_EXPORTER_OTLP_TRACES_ENDPOINT` | 空 | 完全な trace URL。共通 endpoint より優先 |
| `OTEL_EXPORTER_OTLP_TRACES_HEADERS` | 空 | exporter の認証/ルーティング header。token は secret manager に保存 |
| `OSP_OUTBOX_INTERVAL_SEC` | `2` | webhook outbox 周期。`0` で worker 停止 |
| `NODE_ENV=production` | — | demo を既定無効化し JSON access log（時刻、request ID、method、status、所要時間）を有効化 |

サーバーは `SIGINT`/`SIGTERM` で graceful shutdown し DB を閉じます。Rustls は OS CA store で証明書 chain/hostname を検証します。既定 `sslmode=prefer` は server が TLS 非対応の場合のみ cleartext に fallback します。managed PostgreSQL/信頼できない network では `require` を指定します。private CA を OS trust store に追加するか `SSL_CERT_FILE` を PEM CA に向けます。`disable` は管理された隔離 network のみで使用してください。

## 4. PostgreSQL、backup、復元、upgrade

PostgreSQL は全ての業務 data、tenant、user（password hash と暗号化 MFA secret）、session（hash token）、event log、audit を保存します。各業務 table に tenant key と必須 RLS があります。主要 table は `osp_tenants`、`osp_users`、`osp_sessions`、`osp_events`、`osp_audit`、`osp_failures`、`osp_outbox`、`osp_schema`、`osp_schema_version`。業務 data は `<module>__<entity>` です。

```bash
umask 077
export OSP_BACKUP_ENCRYPTION_KEY="$(openssl rand -hex 32)"
npm run backup -- "data/backup/osp-$(date +%F).dump.enc"
```

backup は完了前に `pg_restore --list` で検証します。`OSP_BACKUP_ENCRYPTION_KEY`（32 byte、64 hex 文字または base64）設定時は AES-256-GCM を使用します。未設定なら警告して平文 dump を作成します。key は backup とは別の secret manager に保管し、世代ごとの key を保持して復元テストを定期実施してください。key を失うと復号できません。権限制限した一時 directory で復号/復元します。

```bash
node tools/decrypt-backup.mjs data/backup/osp-YYYY-MM-DD.dump.enc /secure-temp/osp.dump
pg_restore --exit-on-error --dbname "$DATABASE_URL" /secure-temp/osp.dump
rm -f /secure-temp/osp.dump
```

Docker host 外にも backup を保管してください。archive 暗号化は disk/稼働中 PostgreSQL volume 暗号化の代わりではありません。全 tenant dump には RLS 読取可能な backup admin が必要で、`BYPASSRLS` のない `osp_app` を使ってはいけません。例では専用 PostgreSQL container admin を使用し、その資格情報を app `DATABASE_URL` に入れません。毎日 cron/Task Scheduler で実行し、7 個以上を保持し、host 外に複製し、復元訓練を推奨します。復元は app を停止し、対象環境で DB を作り直し、必要なら復号し `pg_restore` してから再起動します。まず staging で試し、計画と検証済み backup なしに本番 data を上書きしないでください。versioned migration は起動時に transaction 内で適用されます。**upgrade 前に必ず backup。downgrade は非対応。**

## 5. Proxy、検証、運用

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

アプリが見る IP は proxy のものです。そのため **IP rate limit は proxy で設定**します（[security guide](../../SECURITY.md)）。[`Dockerfile`](../../../Dockerfile) は Rust を multi-stage build し非特権 user で実行、[`docker-compose.yml`](../../../docker-compose.yml) は PostgreSQL/volume を提供します。`docker compose up --build -d` を実行し、`docker compose ps` で `osp` と `postgres` が healthy であることを確認します。

`flows.rs` の参考測定は kernel と実 PostgreSQL を使います: `cargo test --manifest-path server/Cargo.toml --test flows -- --nocapture`。debug build で network を通らず、本番 HTTP 負荷測定ではありません。旧 runtime の測定値は削除済みです。PostgreSQL は複数 process/container をサポートし、同一 tenant の書込は advisory transaction lock を使います。filter/sort/pagination は PostgreSQL で実行され、実 workload に応じた index tuning が必要です。CRUD は 1 page 最大 25 件、照合 workflow は複数 page を取得できます。大量 data の tenant では DB/ブラウザ memory を確認してください。replica は DB/tenant lock を共有しますが Governor quota は process 単位です。複数 replica では proxy に全体上限を設定します。

実 DB 復元を含む独立 Linux 検証:

```bash
docker build -t osp-suite:rust-web-verification .
npm run test:container
```

health、sales API、app role の RLS、`pg_dump`/`pg_restore`、再起動、復元済み data/session を確認します。独立した一時 project/credential/volume を使い、既存 production には deploy しません。

| 日常作業 | 方法 |
|---|---|
| 稼働確認 | `GET /api/health` → `{status:"ok", modules, tenants}` |
| エラー調査 | error response の `requestId` を access log で検索 |
| 操作確認 | Settings → Audit log、または `GET /api/t/:tid/audit` |
| 自動処理失敗 | Settings → Event stream の `✕ <module>: <reason>` |
| 緊急アクセス失効 | user lock（全 session/token 失効）または個別 token を revoke |
| 企業削除 | Settings → Data → Danger zone（先に data を export） |

本番 checklist: [security checklist](../../SECURITY.md#9-checklist-triển-khai-production) 合格、`npm run check` と `npm run e2e` 成功、自動 backup と少なくとも一度の復元試験、HTTPS/HSTS/proxy rate limit、`OSP_SIGNUP`/`OSP_DEMO` 判断、障害 alert の担当者を決定。

## 6. 任意の OIDC SSO

1 つの OpenID Connect provider を全 tenant account で利用できます。`OSP_OIDC_ISSUER_URL`、`OSP_OIDC_CLIENT_ID`、`OSP_OIDC_CLIENT_SECRET` を設定し、`OSP_OIDC_REDIRECT_URI` を公開 callback（通常 `https://your-host/oidc-callback.html`）にします。provider に完全一致する URI を登録し、`OSP_PUBLIC_URL` も同じ HTTPS origin にします。provider は検証済み email claim を含む ID token を返す必要があり、設定が有効なら sign-in button が表示されます。authorization code flow は PKCE、state、nonce、TLS discovery、短期暗号化 HttpOnly cookie を使用します。初回 sign-in は入力 tenant 内の既存/有効 account で、検証済み email が完全一致するものだけにリンクします。account 作成や role 割当はしません。以後は issuer/subject で照合し、既存 MFA も必須です。client secret は 32 byte 以上で flow cookie の暗号化にも使用するため、replica/deploy 間で維持します。

## 7. 銀行明細 feed と webhook

Integration Hub は `casso_bank_feed`（Casso Flow v3）、`sepay_bank_feed`（SePay）、`plaid_bank_feed`（Plaid）、`salt_edge_bank_feed`（Salt Edge）をサポートします。これらは照合用取引を取得/受信するもので、支払い開始はしません。CSV、CAMT.053、OFX/QFX も引き続き利用できます。ベトナムでは Casso Flow v3 または SePay を設定し、接続口座を ledger account に紐付けます。coverage/latency は provider 接続方式、銀行、口座種別、契約によります。Casso は公式 API および定期/RPA 接続を案内し、SePay は bank API と SMS feed を案内しています。海外口座は機関/商品が対応する場合のみ利用可能です。Plaid の口座データ市場には米国、カナダ、英国、掲載済み欧州諸国が含まれますが、ベトナムは対象外です。導入前に Salt Edge の対象国/銀行の最新 coverage を確認し、ベトナム対応を想定しないでください。coverage は OSP と独立して変わります。参照: [Casso coverage](https://casso.vn/api-ngan-hang/)、[Casso Flow v3](https://flow.casso.vn/docs/)、[SePay bank guide](https://docs.sepay.vn/them-tai-khoan-ngan-hang.html)、[Plaid countries](https://support.plaid.com/hc/en-us/articles/27895826947735-What-Plaid-products-are-supported-in-each-country-and-region)、[Salt Edge coverage](https://www.saltedge.com/products/account_information/coverage)、[Salt Edge API](https://docs.saltedge.com/v6/api_reference/)。

HTTPS で `POST /api/hooks/bank-feed/{tenantId}/{connectorId}` を公開し、proxy 経由でも元の JSON body/provider header を保持します。有効な connector ごとに runtime secret `OSP_BANK_WEBHOOK_SECRET_<UPPERCASE_NAME>` を設定します。connector 設定には変数名と口座 mapping のみを置きます。SePay は HMAC-SHA256、JSON、一致する `webhook_account_number` が必要です。Casso legacy webhook は provider `secure-token` header と一致する `webhook_account_id` を使用します。secret 値を connector JSON や source control に置かないでください。Casso V2 は公開 payload に署名付き取引方向と安全な mapping に必要な Casso subaccount がないため無効です。

## 8. GitHub Actions による K3s デプロイ

リポジトリには K3s 用 Kustomize bundle があり、`main` から image を publish した後に workflow が deploy します。GitHub Actions **secret** `KUBECONFIG` に cluster への権限がある kubeconfig を設定し、**variable** `K3S_HOST` に実際の小文字 HTTPS DNS hostname を設定します。GHCR image が private の場合は `read:packages` 権限付き **secret** `GHCR_PULL_TOKEN` も設定してください。`GHCR_PULL_USERNAME` は任意で、省略時は workflow actor を使用します。`osp` namespace には、正確な `K3S_HOST` に有効な certificate/private key を含む、type `kubernetes.io/tls` の `osp-tls` Secret が事前に必要です。CI は manifest 適用前に Secret type と証明書 hostname を確認します。`KUBECONFIG` がない場合 deploy は skip されます。永続 StorageClass、secret、設定、運用は [K3s bundle guide](../../../deploy/k3s/README.md) を参照してください。
