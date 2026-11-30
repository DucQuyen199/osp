# Gói ngành

> Tệp này được sinh tự động bởi `npm run docs`. Đừng sửa tay.

**Ngôn ngữ:** [Tiếng Việt](VERTICALS.md) · [English](i18n/en/VERTICALS.md) · [简体中文](i18n/zh-CN/VERTICALS.md) · [Español](i18n/es/VERTICALS.md) · [日本語](i18n/ja/VERTICALS.md) · [Français](i18n/fr/VERTICALS.md) · [Mục lục tài liệu](i18n/README.md)

Mỗi gói ngành là **cấu hình** (module, thuật ngữ, trường mở rộng, vai trò, KPI và dashboard khởi đầu), không nhân bản mã nguồn. Khi tạo tenant với `vertical`, hệ thống tự áp dụng cả gói và tạo dashboard ngành từ entity nghiệp vụ đã cấu hình.

**22 ngành**:

## Nông nghiệp - Thủy sản (`agriculture`)
Trang trại, hợp tác xã, chế biến nông sản, truy xuất nguồn gốc.

- **Module (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `agriculture`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `einvoice`, `expense`, `logistics`, `payroll`, `recruitment`
- **Thuật ngữ:** `master-data.party` = Đối tác thu mua/bán; `master-data.product` = Nông sản/Vật tư nông nghiệp
- **Trường mở rộng:** `master-data.product`: vietgap_code, origin
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý trang trại, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Chuyên viên tuyển dụng, Quản lý duyệt trả hàng, Nhân viên xử lý trả hàng
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, agriculture.farm
- **Dashboard summary entities:** agriculture.crop_cycle, agriculture.harvest, agriculture.farm, inventory.stock_level, purchasing.purchase_order
- **Dashboard ngành:** Tổng quan nông nghiệp; đếm `agriculture.crop_cycle` và phân bố theo trạng thái
- **KPI đã cấu hình:** Chu kỳ canh tác đang sinh trưởng; Sản lượng quy đổi đã thu hoạch; Vụ mùa thất bại

## Ô tô - Xe máy (`automotive`)
Đại lý, showroom, garage, trung tâm bảo hành.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `auto-service`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `recruitment`
- **Thuật ngữ:** `auto-service.vehicle` = Xe; `master-data.party` = Chủ xe; `master-data.product` = Phụ tùng/Dịch vụ
- **Trường mở rộng:** `master-data.product`: oem_code, compatible_models
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Kỹ thuật viên, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Chuyên viên tuyển dụng, Cố vấn dịch vụ
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, auto-service.vehicle
- **Dashboard summary entities:** auto-service.repair_order, auto-service.vehicle, booking.booking, inventory.stock_level, accounting.invoice
- **Dashboard ngành:** Tổng quan garage; đếm `auto-service.repair_order` và phân bố theo trạng thái
- **KPI đã cấu hình:** Lệnh sửa chữa đang thực hiện; Doanh thu lệnh sửa chữa đã bàn giao; Giá trị trung bình lệnh sửa chữa đã bàn giao

## Làm đẹp - Spa - Gym (`beauty-wellness`)
Spa, salon, thẩm mỹ, phòng gym, yoga, trung tâm thể thao.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`, `subscription`
- **Thuật ngữ:** `booking.resource` = Kỹ thuật viên/Phòng; `master-data.party` = Khách hàng/Hội viên; `master-data.product` = Dịch vụ/Sản phẩm; `subscription.plan` = Gói hội viên
- **Trường mở rộng:** `master-data.party`: skin_type, health_note, birthday
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Lễ tân, Chuyên viên tuyển dụng, Kỹ thuật viên
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, booking.service, booking.resource
- **Dashboard summary entities:** booking.booking, subscription.subscription, pos.pos_order, loyalty.member, marketing.campaign
- **Dashboard ngành:** Tổng quan chăm sóc & wellness; đếm `booking.booking` và phân bố theo trạng thái
- **KPI đã cấu hình:** Lịch hẹn vắng mặt; Giá trị lịch hẹn đã hoàn tất; Hội viên đang hoạt động

## Xây dựng - Nội thất (`construction`)
Nhà thầu, thi công, thiết kế - nội thất.

- **Module (20):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `project`, `quality`, `purchasing`, `construction`, `contract`, `document`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `payroll`, `recruitment`
- **Thuật ngữ:** `master-data.party` = Chủ đầu tư/Khách hàng; `master-data.product` = Vật tư xây dựng; `project.project` = Công trình
- **Trường mở rộng:** `master-data.product`: norm_code, brand
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Dự toán, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý bảo trì, Kỹ thuật viên bảo trì, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Quản lý dự án, Chuyên viên tuyển dụng, Chỉ huy công trường
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, project.project, construction.site
- **Dashboard summary entities:** construction.site, construction.boq, construction.progress_claim, project.project, purchasing.purchase_order
- **Dashboard ngành:** Tổng quan công trường; đếm `project.project` và phân bố theo trạng thái
- **KPI đã cấu hình:** Dự án đang thi công; Ngân sách dự án đang thi công; Dự án đã hoàn thành

## Thương mại điện tử (`ecommerce`)
Shop online, thương hiệu D2C, bán trên sàn.

- **Module (21):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `helpdesk`, `logistics`, `loyalty`, `marketing`, `payments`, `payroll`, `recruitment`
- **Thuật ngữ:** `ecommerce.web_order` = Đơn online; `master-data.party` = Khách hàng; `master-data.product` = Sản phẩm
- **Trường mở rộng:** `master-data.product`: seo_title, weight_g, marketplace_sku
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, CSKH, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Đóng gói - Giao hàng, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Vận hành đơn online, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Chuyên viên tuyển dụng, Quản lý duyệt trả hàng, Nhân viên xử lý trả hàng
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, ecommerce.storefront
- **Dashboard summary entities:** ecommerce.web_order, sales.sales_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **Dashboard ngành:** Tổng quan thương mại điện tử; đếm `ecommerce.web_order` và phân bố theo trạng thái
- **KPI đã cấu hình:** Đơn trực tuyến đã đặt; Doanh số đơn trực tuyến đã đặt; Giá trị đơn trực tuyến trung bình; Đơn trực tuyến đã hủy

## Giáo dục - Đào tạo (`education`)
Trường tư, trung tâm ngoại ngữ, trung tâm kỹ năng, đào tạo doanh nghiệp.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `document`, `einvoice`, `expense`, `lms`, `marketing`, `payroll`, `recruitment`, `school`
- **Thuật ngữ:** `crm.deal` = Hồ sơ tuyển sinh; `crm.lead` = Học viên tiềm năng; `master-data.party` = Phụ huynh/Học viên; `master-data.product` = Khóa học/Dịch vụ
- **Trường mở rộng:** `master-data.party`: school_year, learning_goal
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Tuyển sinh, Nhân viên đối soát ngân hàng, Thu học phí, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng, Giáo viên
- **Dashboard setup entities:** master-data.party, school.student, school.course_class, school.class_enrollment
- **Dashboard summary entities:** school.student, school.class_enrollment, school.class_session, school.fee, lms.course, accounting.invoice
- **Dashboard ngành:** Tổng quan tuyển sinh & đào tạo; đếm `school.class_enrollment` và phân bố theo trạng thái
- **KPI đã cấu hình:** Học phí đã phát hành, chưa thu; Học phí đã thu; Ghi danh lớp đang hoạt động

## Sự kiện - Truyền thông (`events-media`)
Tổ chức sự kiện, hội nghị, rạp/phòng trà, agency truyền thông.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `project`, `contract`, `sales`, `crm`, `einvoice`, `events`, `expense`, `marketing`, `payroll`, `recruitment`
- **Thuật ngữ:** `events.ticket` = Vé; `master-data.party` = Khách mời/Khách hàng; `master-data.product` = Gói dịch vụ
- **Trường mở rộng:** `master-data.party`: company, vip_level
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Bán vé, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Sản xuất sự kiện, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, events.event
- **Dashboard summary entities:** events.event, events.ticket, crm.deal, project.project, accounting.invoice
- **Dashboard ngành:** Tổng quan sự kiện; đếm `events.ticket` và phân bố theo trạng thái
- **KPI đã cấu hình:** Vé đã bán, chờ check-in; Vé đã check-in; Giá vé trung bình đã bán

## Tài chính - Bảo hiểm (`finance`)
Công ty tài chính tiêu dùng, tín dụng vi mô, đại lý bảo hiểm.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `insurance`, `lending`, `workflow-approval`, `payroll`, `recruitment`
- **Thuật ngữ:** `crm.deal` = Hồ sơ vay/BH; `master-data.party` = Khách hàng vay/Người mua BH; `master-data.product` = Sản phẩm tài chính
- **Trường mở rộng:** `master-data.party`: national_id, monthly_income, credit_score
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Giải ngân / Chi trả, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Tư vấn bảo hiểm, Cán bộ tín dụng / Thu nợ, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng, Thẩm định
- **Dashboard setup entities:** master-data.party, lending.loan, insurance.policy
- **Dashboard summary entities:** lending.loan, insurance.policy, insurance.claim, accounting.invoice, accounting.payment
- **Dashboard ngành:** Tổng quan tín dụng & bảo hiểm; đếm `lending.loan` và phân bố theo trạng thái
- **KPI đã cấu hình:** Khoản vay đang nợ xấu; Tổng gốc khoản vay đang ở trạng thái nợ xấu; Khoản vay đã giải ngân

## Nhà hàng - Quán cà phê (F&B) (`fnb`)
Nhà hàng, quán cà phê, chuỗi đồ uống, bếp trung tâm.

- **Module (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `quality`, `purchasing`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **Thuật ngữ:** `master-data.party` = Thực khách; `master-data.product` = Món/Nguyên liệu; `restaurant.table_order` = Order bàn
- **Trường mở rộng:** `master-data.product`: allergens, prep_time_min
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Thu ngân, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Bếp, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Chuyên viên tuyển dụng, Phục vụ
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, restaurant.table, restaurant.menu_item
- **Dashboard summary entities:** restaurant.table_order, restaurant.kitchen_ticket, pos.pos_order, inventory.stock_level, purchasing.purchase_order
- **Dashboard ngành:** Tổng quan nhà hàng; đếm `restaurant.table_order` và phân bố theo trạng thái
- **KPI đã cấu hình:** Doanh thu order bàn hoàn tất; Giá trị order bàn trung bình đã hoàn tất; Order đang phục vụ

## Y tế - Phòng khám (`healthcare`)
Phòng khám đa khoa/chuyên khoa, nha khoa, thẩm mỹ, xét nghiệm.

- **Module (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `clinic`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **Thuật ngữ:** `master-data.branch` = Cơ sở khám; `master-data.party` = Bệnh nhân; `master-data.product` = Thuốc/Dịch vụ y tế
- **Trường mở rộng:** `master-data.party`: national_id, emergency_contact; `master-data.product`: active_ingredient, requires_prescription
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Bác sĩ, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Dược sĩ, Lễ tân, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, clinic.patient
- **Dashboard summary entities:** clinic.encounter, clinic.prescription, booking.booking, inventory.stock_level, accounting.invoice
- **Dashboard ngành:** Tổng quan phòng khám; đếm `clinic.encounter` và phân bố theo trạng thái
- **KPI đã cấu hình:** Phí khám đã hoàn tất; Lượt khám đã hoàn tất; Phí khám trung bình mỗi lượt hoàn tất

## Dịch vụ tại nhà - Sửa chữa (`home-services`)
Điện lạnh, sửa chữa, vệ sinh, bảo trì, lắp đặt tại nhà khách.

- **Module (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `loyalty`, `payroll`, `recruitment`
- **Thuật ngữ:** `field-service.work_order` = Lệnh công việc; `master-data.party` = Khách hàng; `master-data.product` = Vật tư/Dịch vụ
- **Trường mở rộng:** `master-data.party`: service_address, access_note
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Điều phối, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng, Kỹ thuật viên
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, booking.service
- **Dashboard summary entities:** field-service.work_order, booking.booking, helpdesk.ticket, inventory.stock_level, accounting.invoice
- **Dashboard ngành:** Tổng quan dịch vụ hiện trường; đếm `field-service.work_order` và phân bố theo trạng thái
- **KPI đã cấu hình:** Giá trị lệnh dịch vụ hoàn tất; Giá trị trung bình phiếu dịch vụ đã hoàn thành; Phiếu dịch vụ đã điều phối

## Khách sạn - Du lịch lưu trú (`hospitality`)
Khách sạn, resort, homestay, nhà nghỉ.

- **Module (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `einvoice`, `expense`, `hotel`, `loyalty`, `payroll`, `pos`, `recruitment`, `restaurant`
- **Thuật ngữ:** `master-data.branch` = Cơ sở lưu trú; `master-data.party` = Khách lưu trú; `master-data.product` = Dịch vụ/Vật tư
- **Trường mở rộng:** `master-data.party`: passport_no, nationality
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Lễ tân, Quản lý tuyển dụng, Buồng phòng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, hotel.room_type, hotel.room
- **Dashboard summary entities:** hotel.reservation, hotel.room, restaurant.table_order, pos.pos_order, accounting.invoice
- **Dashboard ngành:** Tổng quan khách sạn; đếm `hotel.reservation` và phân bố theo trạng thái
- **KPI đã cấu hình:** Doanh thu đặt phòng đã trả phòng; Giá phòng trung bình mỗi đêm đã trả phòng; Khách đang lưu trú

## Vận tải - Logistics (`logistics`)
Công ty vận tải, giao nhận, kho vận, chuyển phát.

- **Module (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `maintenance`, `payroll`, `recruitment`
- **Thuật ngữ:** `logistics.shipment` = Vận đơn; `master-data.party` = Chủ hàng; `master-data.product` = Dịch vụ vận chuyển
- **Trường mở rộng:** `master-data.party`: contract_rate_tier
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Điều độ, Tài xế, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý bảo trì, Kỹ thuật viên bảo trì, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng, Quản lý duyệt trả hàng, Nhân viên xử lý trả hàng
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, logistics.vehicle
- **Dashboard summary entities:** logistics.shipment, logistics.route, inventory.stock_move, sales.sales_order, accounting.invoice
- **Dashboard ngành:** Tổng quan giao vận; đếm `logistics.shipment` và phân bố theo trạng thái
- **KPI đã cấu hình:** Vận đơn đã giao; Vận đơn giao thất bại; Vận đơn đang điều phối

## Sản xuất (`manufacturing`)
Nhà máy, xưởng sản xuất, gia công, lắp ráp.

- **Module (19):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `asset`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `maintenance`, `workflow-approval`, `manufacturing`, `payroll`, `recruitment`
- **Thuật ngữ:** `master-data.party` = Khách hàng; `master-data.product` = Vật tư/Thành phẩm
- **Trường mở rộng:** `master-data.product`: drawing_no, spec, shelf_life_days
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý bảo trì, Kỹ thuật viên bảo trì, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Kế hoạch sản xuất, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, QC, Người phê duyệt chấp nhận có điều kiện, Chuyên viên tuyển dụng, Quản lý duyệt trả hàng, Nhân viên xử lý trả hàng, Kỹ thuật bảo trì
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse, manufacturing.bom
- **Dashboard summary entities:** manufacturing.production_order, manufacturing.rework_order, quality.inspection, inventory.stock_level, purchasing.purchase_order
- **Dashboard ngành:** Tổng quan sản xuất; đếm `manufacturing.production_order` và phân bố theo trạng thái
- **KPI đã cấu hình:** Lệnh sản xuất hoàn tất; Sản lượng đạt theo lệnh hoàn tất; Sản lượng phế phẩm theo lệnh hoàn tất

## Tổ chức phi lợi nhuận - Cơ quan công (`ngo-government`)
NGO, quỹ từ thiện, hiệp hội, đơn vị hành chính sự nghiệp.

- **Module (16):** `master-data`, `hrm`, `integration-hub`, `accounting`, `communication`, `bi`, `budget`, `case-management`, `charity`, `project`, `document`, `einvoice`, `expense`, `workflow-approval`, `payroll`, `recruitment`
- **Thuật ngữ:** `case-management.case` = Hồ sơ; `charity.beneficiary` = Người thụ hưởng; `master-data.party` = Nhà tài trợ/Đối tượng; `master-data.product` = Hạng mục
- **Trường mở rộng:** `master-data.party`: national_id, ward
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Cán bộ tài chính, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Cán bộ chương trình, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, charity.program
- **Dashboard summary entities:** charity.program, charity.donation, charity.disbursement, case-management.case, budget.budget
- **Dashboard ngành:** Tổng quan chương trình; đếm `charity.disbursement` và phân bố theo trạng thái
- **KPI đã cấu hình:** Tiền giải ngân đã chi; Số khoản giải ngân đã chi; Giá trị khoản giải ngân trung bình đã chi

## Nhà thuốc (`pharmacy`)
Nhà thuốc, chuỗi nhà thuốc, thiết bị y tế.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `einvoice`, `expense`, `loyalty`, `payroll`, `pos`, `pharmacy`, `recruitment`
- **Thuật ngữ:** `master-data.party` = Khách hàng; `master-data.product` = Thuốc/Vật tư y tế
- **Trường mở rộng:** `master-data.product`: active_ingredient, registration_no, requires_prescription, storage_condition
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Dược sĩ, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse
- **Dashboard summary entities:** pharmacy.prescription, pos.pos_order, inventory.stock_level, purchasing.purchase_order, accounting.invoice
- **Dashboard ngành:** Tổng quan nhà thuốc; đếm `pharmacy.prescription` và phân bố theo trạng thái
- **KPI đã cấu hình:** Đơn thuốc đã cấp phát; Đơn thuốc cấp phát một phần; Đơn thuốc chờ cấp phát

## Dịch vụ chuyên nghiệp (`professional-services`)
Luật, kế toán - kiểm toán, tư vấn, agency, kiến trúc.

- **Module (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `case-management`, `project`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `payroll`, `recruitment`
- **Thuật ngữ:** `case-management.case` = Vụ việc/Hồ sơ; `master-data.party` = Thân chủ/Khách hàng; `master-data.product` = Dịch vụ
- **Trường mở rộng:** `master-data.party`: industry, engagement_partner
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Chuyên viên, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Đối tác/Trưởng nhóm, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, case-management.case
- **Dashboard summary entities:** case-management.case, case-management.time_entry, project.project, crm.deal, accounting.invoice
- **Dashboard ngành:** Tổng quan dịch vụ chuyên nghiệp; đếm `case-management.time_entry` và phân bố theo trạng thái
- **KPI đã cấu hình:** Giá trị giờ công chưa xuất hóa đơn; Giờ công chưa xuất hóa đơn; Doanh thu giờ công đã xuất hóa đơn

## Bất động sản (`real-estate`)
Sàn môi giới, chủ đầu tư, quản lý cho thuê.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `booking`, `contract`, `sales`, `crm`, `document`, `einvoice`, `expense`, `marketing`, `payroll`, `real-estate`, `recruitment`
- **Thuật ngữ:** `crm.deal` = Giao dịch; `crm.lead` = Khách quan tâm; `master-data.party` = Khách hàng/Chủ nhà; `master-data.product` = Dịch vụ
- **Trường mở rộng:** `master-data.party`: budget_range, preferred_area
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Môi giới, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý cho thuê, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, real-estate.property
- **Dashboard summary entities:** real-estate.property, real-estate.reservation, real-estate.lease, real-estate.rent_cycle, accounting.invoice
- **Dashboard ngành:** Tổng quan bất động sản; đếm `real-estate.lease` và phân bố theo trạng thái
- **KPI đã cấu hình:** Hợp đồng thuê đang hiệu lực; Bất động sản đang chào bán; Bất động sản đã bán

## Bán lẻ (`retail`)
Cửa hàng, chuỗi bán lẻ, siêu thị mini, thời trang, điện máy.

- **Module (19):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `sales`, `crm`, `ecommerce`, `einvoice`, `expense`, `loyalty`, `marketing`, `payroll`, `pos`, `recruitment`
- **Thuật ngữ:** `master-data.branch` = Cửa hàng; `master-data.party` = Khách hàng; `master-data.product` = Hàng hóa
- **Trường mở rộng:** `master-data.product`: brand, barcode, size, color
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Thu ngân, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Chuyên viên tuyển dụng, Quản lý duyệt trả hàng, Nhân viên xử lý trả hàng, Thủ kho
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse
- **Dashboard summary entities:** pos.pos_order, sales.sales_order, inventory.stock_level, ecommerce.web_order, crm.deal, accounting.invoice
- **Dashboard ngành:** Tổng quan bán lẻ; đếm `pos.pos_order` và phân bố theo trạng thái
- **KPI đã cấu hình:** Doanh thu POS đã hoàn tất; Giá trị đơn POS trung bình đã hoàn tất; Đơn POS đã hoàn tiền

## Công nghệ - SaaS (`saas-technology`)
Công ty phần mềm, dịch vụ IT, startup sản phẩm số.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `project`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `marketing`, `payments`, `payroll`, `recruitment`, `subscription`
- **Thuật ngữ:** `master-data.party` = Khách hàng; `master-data.product` = Gói/Add-on; `subscription.subscription` = Subscription
- **Trường mở rộng:** `master-data.party`: plan_tier, mrr, tech_contact
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Customer Success, Kỹ sư, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng
- **Dashboard setup entities:** master-data.party, subscription.plan
- **Dashboard summary entities:** subscription.subscription, helpdesk.ticket, payments.payment_txn, project.project, accounting.invoice
- **Dashboard ngành:** Tổng quan SaaS; đếm `subscription.subscription` và phân bố theo trạng thái
- **KPI đã cấu hình:** Thuê bao đang hoạt động; Thuê bao đang tạm dừng; Thuê bao đã hủy

## Viễn thông - Điện nước - ISP (`utilities-isp`)
Nhà cung cấp internet, truyền hình, nước sạch, điện, tiện ích.

- **Module (17):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `sales`, `crm`, `einvoice`, `expense`, `helpdesk`, `field-service`, `payroll`, `recruitment`, `subscription`, `utilities`
- **Thuật ngữ:** `master-data.party` = Thuê bao; `master-data.product` = Gói cước/Dịch vụ; `subscription.subscription` = Thuê bao
- **Trường mở rộng:** `master-data.party`: service_address, zone
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Ghi chỉ số, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Chuyên viên tuyển dụng, Hỗ trợ khách hàng, Lập và thu hóa đơn tiện ích
- **Dashboard setup entities:** master-data.party, utilities.meter
- **Dashboard summary entities:** utilities.meter, utilities.utility_bill, utilities.meter_reading, field-service.work_order, accounting.invoice
- **Dashboard ngành:** Tổng quan tiện ích; đếm `utilities.utility_bill` và phân bố theo trạng thái
- **KPI đã cấu hình:** Hóa đơn tiện ích đã phát hành, chưa thu; Tiền cước đã thu; Hóa đơn tiện ích đang chờ thu

## Bán buôn - Phân phối (`wholesale`)
Nhà phân phối, đại lý, bán sỉ, FMCG.

- **Module (18):** `master-data`, `hrm`, `integration-hub`, `accounting`, `inventory`, `communication`, `bi`, `quality`, `purchasing`, `contract`, `sales`, `crm`, `einvoice`, `expense`, `logistics`, `workflow-approval`, `payroll`, `recruitment`
- **Thuật ngữ:** `master-data.party` = Khách hàng/Đại lý; `master-data.product` = Mặt hàng
- **Trường mở rộng:** `master-data.party`: credit_limit, payment_term_days, sales_region
- **Vai trò riêng:** Quản lý khóa sổ kế toán, Kế toán duyệt thu chi, Nhân viên thu chi điều chỉnh, Nhân viên đối soát ngân hàng, Điều phối giao hàng, Quản lý duyệt và chi trả chi phí, Chuyên viên đề nghị chi, Quản lý tuyển dụng, Quản lý nhân sự, Chuyên viên nhân sự, Quản lý duyệt kiểm kê, Nhân viên kiểm kê kho, Quản lý phê duyệt và chi lương, Chuyên viên tiền lương, Quản lý chính sách lương và khoản nộp, Quản lý phê duyệt mua hàng, Nhân viên mua hàng, Chuyên viên tuyển dụng, Trưởng kinh doanh, Quản lý duyệt trả hàng, Nhân viên xử lý trả hàng
- **Dashboard setup entities:** master-data.party, master-data.product, inventory.warehouse
- **Dashboard summary entities:** crm.deal, sales.sales_order, purchasing.purchase_order, logistics.shipment, inventory.stock_level
- **Dashboard ngành:** Tổng quan bán buôn; đếm `sales.sales_order` và phân bố theo trạng thái
- **KPI đã cấu hình:** Đơn bán sỉ đã giao; Doanh số đơn bán sỉ đã giao; Giá trị đơn bán sỉ trung bình đã giao

