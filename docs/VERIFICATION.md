# Kết quả kiểm tra — 29/11/2026

## Các bước đã đạt

| Kiểm tra | Kết quả |
|---|---|
| `npm run check` | TypeScript, Rust fmt/check, catalog lint, kiểm tra CSP/bản dịch và production build đạt |
| `npm test` | 20 test Rust đạt; bộ PostgreSQL tích hợp chạy các luồng nghiệp vụ liên ngành và tạo tenant cho cả 22 gói |
| `npm run e2e` | Giao diện, tạo doanh nghiệp, CRUD, luồng đơn bán, axe accessibility, mobile 390px và đủ 22 route ngành đạt |
| `docker build -t osp-suite:rust-web-verification .` | Image Linux build thành công từ Dockerfile hiện tại |
| `npm run test:container` | Compose tạm riêng: RLS, xác nhận/giao đơn, hóa đơn, backup AES-256-GCM, pg_restore và khởi động lại đạt |

Catalog hiện có 51 module, 210 entity, 963 sự kiện và 22 gói ngành. Kiểm tra
catalog và route xác nhận đủ 22 điểm bắt đầu ngành. Bộ luồng PostgreSQL tạo
tenant cho cả 22 gói và gọi API danh sách có xác thực trên 210 entity. Các bước
này xác nhận catalog, schema và các luồng đã mô tả; không chứng minh mọi biến thể
nghiệp vụ hoặc tích hợp với nhà cung cấp bên ngoài.

## Luồng nghiệp vụ đã kiểm tra trực tiếp

- Cô lập tenant/RLS, quyền đọc/ghi, máy trạng thái, audit và thu hồi phiên.
- Signup chặn tạo tenant khi thiếu email transport; form báo cấu hình còn thiếu và không tạo tài khoản quản trị không thể xác minh.
- CRM → đơn bán → giao hàng → hóa đơn → hóa đơn điện tử chờ provider → thu tiền.
- E-commerce kiểm tra giá/thuế, fulfillment nguyên tử, đơn trùng và bán vượt tồn.
- Mua hàng → nhận hàng → QC → tồn khả dụng; lỗi tồn kho rollback xác nhận.
- POS theo ca/kho, thanh toán, điểm thưởng và hoàn hàng.
- Sản xuất theo BOM, khấu trừ nguyên liệu, QC và nhập kho thành phẩm.
- Đặt lịch chặn trùng; khám bệnh, hồ sơ khám và cấp phát thuốc.
- Thu phí định kỳ; retry có rollback, audit và khóa xử lý đồng thời.
- Tài sản, khấu hao, hoàn ứng nhân viên, tính/duyệt/trả lương và bảng lương.
- Bút toán cân bằng, bulk action nguyên tử, JSON/CSV import, tenant và báo cáo.

E2E mở route bắt đầu của cả 22 ngành, kiểm tra dashboard và từng entity thiết lập
(có liên kết tạo trên checklist hoặc đã có bản ghi), chạy axe-core, và xác nhận
menu di động không tràn ngang tại 390px. Đây là kiểm
tra route và accessibility tĩnh theo giao diện đã nạp; chưa thay thế rà soát thủ
công với người dùng ngành hoặc trình đọc màn hình.

## Triển khai và giới hạn xác minh

Image chạy với filesystem chỉ đọc và tài khoản PostgreSQL không có
SUPERUSER/BYPASSRLS. Container test sao lưu database, mã hóa/giải mã archive,
restore sang database thứ hai, khởi động lại ứng dụng và đọc lại đơn đã giao cùng
hóa đơn. Project, network và volume kiểm thử được dọn sau khi chạy; image kiểm tra
vẫn có trên máy. Không thay đổi deployment production.

Chưa xác minh giao dịch production với ngân hàng, nhà cung cấp hóa đơn điện tử,
email/SMS hoặc vận chuyển; chưa benchmark tải/HA trên hạ tầng production. Khai
báo thuế, bảo hiểm và các biểu mẫu pháp định vẫn cần rà soát chuyên môn theo từng
pháp vực. Những phần này cần tài khoản, hợp đồng/API và môi trường tương ứng;
báo cáo không tuyên bố sản phẩm đã được chứng nhận pháp lý hoặc hoàn tất thương
mại.
