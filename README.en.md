# OSP Suite

**Language:** [Tiếng Việt](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Documentation index](docs/i18n/README.md)

A **modular** business management suite for ERP, CRM, accounting, HR, inventory, POS, ecommerce, and more across **22 industries**. Each bounded context has its own code and boundary in a Rust modular monolith. They run as one application on shared PostgreSQL, and cross-module flows are coordinated by events within the same transaction.

| | |
|---|---|
| Modules | 51 (core, sales, supply chain, finance, HR, operations, platform, industry-specific) |
| Data types · events | 210 · 963 |
| Cross-module flows | Rust handlers in bounded contexts; the catalog no longer contains JSON business rules |
| Industry packs | 22 |
| Build/catalog checks | `npm run check`; CI also runs `npm test`, `npm run e2e`, and `npm run test:container` |

The web layer uses Axum, Tower HTTP, and Governor for routing, file streaming, gzip, cache revalidation, tracing, and request quotas. The library decision is recorded in [ADR-0008](docs/adr/0008-rust-web-libraries.md). `npm run test:container` exercises the Linux image and backup/restore using separate temporary Docker resources; see the [deployment guide](docs/i18n/en/DEPLOYMENT.md).

> **Status: v0.2 — all 22 industry packs now include their configured onboarding, workflows, workbenches, and starter dashboards.** Creating a tenant for an industry applies its modules, terminology, extension fields, and roles, then creates the matching industry dashboard. Workbenches cover the workflows included in each pack. Bank reconciliation supports Casso/SePay in Vietnam and Plaid/Salt Edge where providers offer access; provider accounts/credentials and supported markets must be configured. SePay eInvoice API v1 is asynchronous and requires per-tenant account mapping and complete invoice data. OSP still does not provide verified Vietnamese accounting/tax filing, certified VNPT/Viettel/MISA adapters, direct APIs for individual banks, or Zalo. See the [roadmap](docs/ROADMAP.md) for remaining integration work.

The Rust modular monolith architecture is described in [Rust modular architecture](docs/RUST-MODULAR-ARCHITECTURE.md), [module structure guide](docs/MODULE-ARCHITECTURE.md), and [ADR-0007](docs/adr/0007-rust-bounded-contexts.md). Business runtime and APIs use Rust; module and industry catalogs are JSON. The Vite/React client is 100% TypeScript (`client/src/**/*.ts{,x}`, `allowJs: false`); the rest of the repository outside `client/` remains JavaScript/Rust without TypeScript. The interface renders login, ERP data, all tenant settings tabs, and workbenches for all 22 industry packs. Creating an industry tenant applies its pack configuration, creates a starter dashboard, and opens the industry workbench; initial setup still requires the business data, accounts, and provider services relevant to that tenant.

## Run with Docker (recommended)

Requires Docker Engine and Docker Compose.

```bash
sh deploy/create-env.sh
docker compose up --build -d
# internal check: http://127.0.0.1:3000
```

Compose runs two containers: `osp` (Rust API and built React client) and `postgres` (PostgreSQL 17); PostgreSQL data is stored in the `osp-postgres` volume. The script creates two separate passwords in `.env`. Before the first account is registered, configure SMTP or an HTTPS email provider and `OSP_PUBLIC_URL`; signup is blocked if verification email cannot be sent. Signup is temporarily enabled to create the first tenant/admin, then disabled according to the [deployment guide](docs/i18n/en/DEPLOYMENT.md). The app binds only to loopback and should sit behind an HTTPS reverse proxy.

The home page supports **sign in**, **create a business by industry**, or **try the demo** when `OSP_DEMO=1`.

To run the Rust binary directly outside Docker, `DATABASE_URL` must point to PostgreSQL using a role without `SUPERUSER` or `BYPASSRLS`:

```bash
# development with embedded PostgreSQL
npm run dev

# release with external PostgreSQL
npm start
```

### Run Rust with a selected module set

```bash
npm run build
OSP_DEFS=definitions OSP_PUBLIC=client-dist OSP_MODULES=crm,sales,accounting cargo run --manifest-path server/Cargo.toml
```

### Quality checks

```bash
npm run check          # check-no-typescript + CSP + translations + tsc + fmt + cargo check + catalog lint + vite build
npm test               # Rust unit/integration tests
npm run e2e            # UI with real Chrome + accessibility (requires Chrome/Edge)
npm run backup         # hot backup; encrypted when OSP_BACKUP_ENCRYPTION_KEY is set
npm run test:backup-crypto # checks encryption and detects a modified archive
```

## Repository structure

```text
server/src/        Rust server, kernel, HTTP API, PostgreSQL migrations + RLS
client/src/        React + TypeScript interface
client/public/app/ Static assets packaged with the client
definitions/modules/<id>.json   Catalog schema, status, integrations, and seeds loaded directly by Rust
definitions/verticals/<id>.json Industry pack configuration
tools/             Linting, documentation generation, module creation, backups
tests/e2e/         UI tests
docs/              Documentation
```

## Documentation

Full index: **[docs/README.md](docs/README.md)**

| | |
|---|---|
| [Architecture](docs/ARCHITECTURE.md) · [ADRs](docs/adr) | How modules fit together and why they are designed this way |
| [Rust bounded-context architecture](docs/RUST-MODULAR-ARCHITECTURE.md) · [ADR-0007](docs/adr/0007-rust-bounded-contexts.md) | Module boundaries, dependency rules, and porting order |
| [Module structure guide](docs/MODULE-ARCHITECTURE.md) | Layer responsibilities, transaction/tenant rules, and a sample BI module |
| [Design system](docs/DESIGN-SYSTEM.md) | Tokens, components, screen patterns, accessibility, voice |
| [React frontend architecture](docs/FRONTEND-ARCHITECTURE.md) | Routes, app shell, shared components, styling, conventions |
| [API](docs/API.md) · [OpenAPI](docs/openapi.json) | Integration |
| [Writing modules / industries](docs/MODULE-AUTHORING.md) | Add a module or industry |
| [Deployment](docs/i18n/en/DEPLOYMENT.md) | Production setup, backups, sizing |
| [Security](docs/SECURITY.md) | Implemented and missing controls, checklist |
| [Roadmap](docs/ROADMAP.md) | Remaining work and priorities |
| [Module catalog](docs/MODULE-CATALOG.md) · [Integration map](docs/INTEGRATION-MAP.md) · [22 industries](docs/VERTICALS.md) | Generated reference |

## Contributing

See [CONTRIBUTING.md](docs/CONTRIBUTING.md). Change history: [CHANGELOG.md](CHANGELOG.md).
