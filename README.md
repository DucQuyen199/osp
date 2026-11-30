# OSP Suite

**Ngôn ngữ:** [Tiếng Việt](README.md) · [English](README.en.md) · [简体中文](README.zh-CN.md) · [Español](README.es.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [Mục lục tài liệu](docs/i18n/README.md)

Bộ phần mềm quản trị doanh nghiệp dạng **module**: ERP, CRM, kế toán, nhân sự, kho, POS, thương mại điện tử… cho **22 ngành**. Các bounded context có mã nguồn và ranh giới riêng trong một Rust modular monolith, triển khai cùng một ứng dụng và dùng PostgreSQL chung. Các luồng liên module được điều phối bằng sự kiện trong cùng giao dịch.

| | |
|---|---|
| Module | 51 (lõi, bán hàng, chuỗi cung ứng, tài chính, nhân sự, vận hành, nền tảng, chuyên ngành) |
| Loại dữ liệu · sự kiện | 210 · 963 |
| Luồng liên module | Handler Rust trong các bounded context; catalog không còn luật nghiệp vụ JSON |
| Gói ngành | 22 |
| Kiểm tra build/catalog | `npm run check`; CI còn chạy `npm test`, `npm run e2e` và `npm run test:container` |

Lớp web dùng Axum, Tower HTTP và Governor cho định tuyến, streaming tệp tĩnh,
gzip, cache revalidation, tracing và quota truy cập. Quyết định dùng thư viện
được ghi tại [ADR-0008](docs/adr/0008-rust-web-libraries.md). Bộ kiểm tra
`npm run test:container` diễn tập image Linux và backup/restore trên tài nguyên
Docker tạm riêng; xem [hướng dẫn triển khai](docs/DEPLOYMENT.md).

> **Trạng thái: v0.2 — cả 22 gói ngành đã hoàn thiện phạm vi onboarding, quy trình, workbench và dashboard khởi đầu được cấu hình.** Tạo tenant theo ngành tự áp dụng module, thuật ngữ, trường mở rộng và vai trò của gói, đồng thời tạo dashboard ngành tương ứng. Workbench cung cấp các quy trình nằm trong phạm vi từng gói. Đối soát ngân hàng hỗ trợ Casso/SePay tại Việt Nam và Plaid/Salt Edge ở nơi nhà cung cấp có hỗ trợ; cần cấu hình tài khoản/credential và thị trường được hỗ trợ. SePay eInvoice API v1 chạy bất đồng bộ, cần ánh xạ tài khoản theo tenant và dữ liệu hóa đơn đầy đủ. OSP chưa cung cấp bộ kê khai kế toán/thuế Việt Nam đã được xác minh, adapter VNPT/Viettel/MISA được chứng nhận, API trực tiếp từng ngân hàng hoặc Zalo. Xem [lộ trình](docs/ROADMAP.md) về phần tích hợp còn lại.

Kiến trúc Rust modular monolith được mô tả tại [Rust modular architecture](docs/RUST-MODULAR-ARCHITECTURE.md), [hướng dẫn cấu trúc module](docs/MODULE-ARCHITECTURE.md) và [ADR-0007](docs/adr/0007-rust-bounded-contexts.md). Runtime nghiệp vụ và API dùng Rust; catalog module/ngành là JSON. Client Vite/React dùng TypeScript 100% (`client/src/**/*.ts{,x}`, `allowJs: false`), trong khi phần còn lại của repo ngoài `client/` giữ nguyên JS/Rust không dùng TypeScript. Giao diện hiện render các luồng đăng nhập, dữ liệu ERP, toàn bộ tab cài đặt tenant và các workbench cho 22 gói ngành. Khi tạo tenant theo ngành, hệ thống áp dụng cấu hình gói, tạo dashboard khởi đầu và mở workbench ngành; người dùng hoàn tất thiết lập bằng danh mục, tài khoản và dịch vụ tích hợp cần thiết.

## Chạy bằng Docker (khuyến nghị)

Yêu cầu Docker Engine và Docker Compose.

```bash
sh deploy/create-env.sh
docker compose up --build -d
# kiểm tra nội bộ: http://127.0.0.1:3000
```

Compose chạy hai container: `osp` (Rust API và client React đã build) và `postgres` (PostgreSQL 17), dữ liệu PostgreSQL nằm trong volume `osp-postgres`. Script tạo hai mật khẩu riêng trong `.env`. Trước khi đăng ký tài khoản đầu tiên, cấu hình email SMTP hoặc HTTPS provider và `OSP_PUBLIC_URL`; hệ thống chặn signup nếu không thể gửi email xác minh. Signup được bật tạm để tạo tenant/admin đầu tiên, sau đó tắt theo [hướng dẫn triển khai](docs/DEPLOYMENT.md). App chỉ bind vào loopback để đặt sau reverse proxy HTTPS.

Trang đầu cho phép **đăng nhập**, **tạo doanh nghiệp theo ngành**, hoặc **dùng thử** khi bật `OSP_DEMO=1`.

Chạy trực tiếp binary Rust ngoài Docker cần `DATABASE_URL` trỏ tới PostgreSQL bằng vai trò không có `SUPERUSER` hoặc `BYPASSRLS`:

```bash
# phát triển với PostgreSQL nhúng
npm run dev

# chạy release với PostgreSQL ngoài
npm start
```

### Chạy Rust với một nhóm module
```bash
npm run build
OSP_DEFS=definitions OSP_PUBLIC=client-dist OSP_MODULES=crm,sales,accounting cargo run --manifest-path server/Cargo.toml
```

### Kiểm tra chất lượng
```bash
npm run check          # check-no-typescript + CSP + translations + tsc + fmt + cargo check + catalog lint + vite build
npm test               # Rust unit/integration tests
npm run e2e            # giao diện bằng Chrome thật + accessibility (cần Chrome/Edge)
npm run backup         # sao lưu nóng; mã hóa khi đặt OSP_BACKUP_ENCRYPTION_KEY
npm run test:backup-crypto # kiểm tra mã hóa và phát hiện archive bị sửa
```

## Cấu trúc

```
server/src/        Máy chủ Rust, kernel, API HTTP, migration PostgreSQL + RLS
client/src/        Giao diện React + TypeScript
client/public/app/ Tài nguyên tĩnh được đóng gói cùng client
definitions/modules/<id>.json   Catalog schema, trạng thái, tích hợp và seed được Rust nạp trực tiếp
definitions/verticals/<id>.json Cấu hình gói ngành
tools/             lint, sinh docs, tạo module, sao lưu
tests/e2e/         Kiểm thử giao diện
docs/              Tài liệu
```

## Tài liệu

Mục lục đầy đủ: **[docs/README.md](docs/README.md)**

| | |
|---|---|
| [Kiến trúc](docs/ARCHITECTURE.md) · [ADR](docs/adr) | Các module gắn kết thế nào, vì sao thiết kế vậy |
| [Kiến trúc Rust theo bounded context](docs/RUST-MODULAR-ARCHITECTURE.md) · [ADR-0007](docs/adr/0007-rust-bounded-contexts.md) | Ranh giới module, quy tắc phụ thuộc và thứ tự port |
| [Hướng dẫn cấu trúc module](docs/MODULE-ARCHITECTURE.md) | Trách nhiệm từng lớp, quy tắc giao dịch/tenant và module BI mẫu |
| [Design system](docs/DESIGN-SYSTEM.md) | Tokens, thành phần, mẫu màn hình, truy cập, giọng văn |
| [React frontend architecture](docs/FRONTEND-ARCHITECTURE.md) | Route, app shell, shared components, styling, conventions |
| [API](docs/API.md) · [OpenAPI](docs/openapi.json) | Tích hợp |
| [Viết module / ngành](docs/MODULE-AUTHORING.md) | Thêm module, thêm ngành |
| [Triển khai](docs/DEPLOYMENT.md) | Chạy thật, sao lưu, định cỡ |
| [Bảo mật](docs/SECURITY.md) | Đã làm gì, chưa làm gì, checklist |
| [Lộ trình](docs/ROADMAP.md) | Còn thiếu gì, làm gì trước |
| [Danh mục module](docs/MODULE-CATALOG.md) · [Bản đồ tích hợp](docs/INTEGRATION-MAP.md) · [22 ngành](docs/VERTICALS.md) | Sinh tự động |

## Đóng góp
Xem [CONTRIBUTING.md](docs/CONTRIBUTING.md). Lịch sử thay đổi: [CHANGELOG.md](CHANGELOG.md).
