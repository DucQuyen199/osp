# OSP Suite

**言語:** [Tiếng Việt](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [ドキュメント索引](docs/i18n/README.md)

ERP、CRM、会計、人事、在庫、POS、eコマースなどを **22 業種**向けに提供するモジュール型の業務管理スイートです。各 bounded context は Rust modular monolith 内で独自のコードと境界を持ちます。単一アプリケーションとして実行し、PostgreSQL を共有し、モジュール間の処理を同一トランザクション内のイベントで調整します。

| | |
|---|---|
| モジュール | 51（コア、販売、サプライチェーン、財務、人事、運用、プラットフォーム、業種別） |
| データ型 · イベント | 210 · 963 |
| モジュール間処理 | bounded context 内の Rust handler。カタログに JSON の業務ルールはありません |
| 業種パック | 22 |
| ビルド/カタログ確認 | `npm run check`。CI では `npm test`、`npm run e2e`、`npm run test:container` も実行 |

Web 層は Axum、Tower HTTP、Governor を使い、ルーティング、ファイルストリーミング、gzip、キャッシュ再検証、トレース、リクエスト枠を提供します。ライブラリ選定は [ADR-0008](docs/adr/0008-rust-web-libraries.md) に記載しています。`npm run test:container` は独立した一時 Docker リソースを使って Linux イメージとバックアップ/復元を演習します。[デプロイガイド](docs/i18n/ja/DEPLOYMENT.md)を参照してください。

> **状態: v0.2 — 22 業種パックすべてに、設定済みの範囲で onboarding、workflow、workbench、初期 dashboard が揃っています。** 業種を指定して tenant を作成すると、そのパックの module、用語、拡張フィールド、role が適用され、対応する業種 dashboard が作成されます。workbench には各パックに含まれる workflow が実装されています。銀行照合はベトナムの Casso/SePay と、provider が接続を提供する地域の Plaid/Salt Edge に対応します。provider account/credential と対象市場の設定が必要です。SePay eInvoice API v1 は非同期で、tenant ごとの account mapping と完全な請求書データが必要です。OSP には、検証済みベトナム会計/税務申告、認定済み VNPT/Viettel/MISA adapter、各銀行の直接 API、Zalo はまだありません。残る連携作業は[ロードマップ](docs/ROADMAP.md)を参照してください。

Rust modular monolith の構成は[アーキテクチャ](docs/RUST-MODULAR-ARCHITECTURE.md)、[モジュール構成ガイド](docs/MODULE-ARCHITECTURE.md)、[ADR-0007](docs/adr/0007-rust-bounded-contexts.md)に記載しています。業務ランタイムと API は Rust、モジュール/業種カタログは JSON です。Vite/React クライアントは 100% TypeScript（`client/src/**/*.ts{,x}`、`allowJs: false`）で、`client/` 以外のリポジトリは TypeScript を使わず JavaScript/Rust のままです。画面にはログイン、ERP データ、テナント設定の全タブ、22 業種パックのワークベンチがあります。業種 tenant の作成時にパック設定が適用され、初期 dashboard が作成されて業種 workbench が利用可能になります。初期設定では企業データ、口座、tenant で必要な provider service の構成が必要です。

## Docker で実行（推奨）

Docker Engine と Docker Compose が必要です。

```bash
sh deploy/create-env.sh
docker compose up --build -d
# 内部確認: http://127.0.0.1:3000
```

Compose は `osp`（Rust API とビルド済み React クライアント）と `postgres`（PostgreSQL 17）の 2 コンテナーを実行します。PostgreSQL データは `osp-postgres` ボリュームに保存します。スクリプトは `.env` に個別のパスワードを 2 つ生成します。初回登録の前に SMTP または HTTPS メールプロバイダーと `OSP_PUBLIC_URL` を設定してください。確認メールを送信できない場合、登録は拒否されます。初回 tenant/admin の作成時だけ登録を一時的に有効化し、完了後は[デプロイガイド](docs/i18n/ja/DEPLOYMENT.md)に従って無効化します。アプリは loopback のみに bind されるため、HTTPS reverse proxy の背後に配置してください。

ホーム画面では**ログイン**、**業種を選んで会社を作成**、または `OSP_DEMO=1` の場合に**デモを試す**ことができます。

Docker 外で Rust バイナリを直接実行する場合、`DATABASE_URL` は `SUPERUSER` または `BYPASSRLS` を持たないロールで PostgreSQL に接続する必要があります。

```bash
# 組み込み PostgreSQL を使う開発
npm run dev

# 外部 PostgreSQL を使う release 実行
npm start
```

### 選択したモジュールで Rust を実行

```bash
npm run build
OSP_DEFS=definitions OSP_PUBLIC=client-dist OSP_MODULES=crm,sales,accounting cargo run --manifest-path server/Cargo.toml
```

### 品質チェック

```bash
npm run check          # check-no-typescript + CSP + translations + tsc + fmt + cargo check + catalog lint + vite build
npm test               # Rust unit/integration tests
npm run e2e            # 実際の Chrome で UI とアクセシビリティを確認（Chrome/Edge が必要）
npm run backup         # オンラインバックアップ。OSP_BACKUP_ENCRYPTION_KEY 設定時は暗号化
npm run test:backup-crypto # 暗号化とアーカイブ改変の検出を確認
```

## リポジトリ構成

```text
server/src/        Rust サーバー、kernel、HTTP API、PostgreSQL migration + RLS
client/src/        React + TypeScript インターフェース
client/public/app/ クライアントに同梱する静的ファイル
definitions/modules/<id>.json   Rust が直接読み込むカタログ schema、状態、統合、seed
definitions/verticals/<id>.json 業種パック設定
tools/             lint、ドキュメント生成、モジュール作成、バックアップ
tests/e2e/         UI テスト
docs/              ドキュメント
```

## ドキュメント

全体の索引: **[docs/README.md](docs/README.md)**

| | |
|---|---|
| [アーキテクチャ](docs/ARCHITECTURE.md) · [ADR](docs/adr) | モジュール構成と設計理由 |
| [Rust bounded context アーキテクチャ](docs/RUST-MODULAR-ARCHITECTURE.md) · [ADR-0007](docs/adr/0007-rust-bounded-contexts.md) | 境界、依存規則、移行順序 |
| [モジュール構成ガイド](docs/MODULE-ARCHITECTURE.md) | レイヤーの責務、トランザクション/tenant 規則、BI モジュール例 |
| [デザインシステム](docs/DESIGN-SYSTEM.md) | tokens、コンポーネント、画面パターン、アクセシビリティ、文体 |
| [React フロントエンド構成](docs/FRONTEND-ARCHITECTURE.md) | route、app shell、共有コンポーネント、スタイル、規約 |
| [API](docs/API.md) · [OpenAPI](docs/openapi.json) | 統合 |
| [モジュール/業種の作成](docs/MODULE-AUTHORING.md) | モジュールまたは業種を追加 |
| [デプロイ](docs/i18n/ja/DEPLOYMENT.md) | 本番運用、バックアップ、サイジング |
| [セキュリティ](docs/SECURITY.md) | 実装済み/未実装の対策、チェックリスト |
| [ロードマップ](docs/ROADMAP.md) | 残作業と優先度 |
| [モジュールカタログ](docs/MODULE-CATALOG.md) · [統合マップ](docs/INTEGRATION-MAP.md) · [22 業種](docs/VERTICALS.md) | 自動生成リファレンス |

## コントリビュート

[CONTRIBUTING.md](docs/CONTRIBUTING.md)を参照してください。変更履歴は[CHANGELOG.md](CHANGELOG.md)です。
