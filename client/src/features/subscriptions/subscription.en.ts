const subscriptionEnglish: Record<string, string> = {
  'Quản lý thuê bao và gia hạn': 'Subscription and renewal management', 'Không tải được hồ sơ thuê bao.': 'Could not load subscriptions.',
  'Thao tác không thành công.': 'The operation could not be completed.',
  'Đã kích hoạt thuê bao. Hệ thống tự tạo kỳ thu đầu tiên theo ngày bắt đầu và giá gói.': 'Subscription activated. The first billing cycle is generated from the start date and plan price.',
  'Đã tạm dừng; các kỳ chưa đến hạn được hủy.': 'Subscription paused; cycles that are not yet due were cancelled.',
  'Đã tiếp tục thuê bao; kỳ tiếp theo được lên lịch lại.': 'Subscription resumed; the next cycle was rescheduled.',
  'Đã hủy thuê bao; các kỳ chưa đến hạn được hủy.': 'Subscription cancelled; cycles that are not yet due were cancelled.',
  'Thuê bao và gia hạn': 'Subscriptions and renewals', 'Theo dõi gói dịch vụ, doanh thu định kỳ, hóa đơn đến hạn và trạng thái khách hàng.': 'Track service plans, recurring revenue, invoices due, and customer status.',
  'Làm mới': 'Refresh', 'Thuê bao đang hoạt động': 'Active subscriptions', 'MRR quy đổi': 'Normalized MRR', 'ARR quy đổi': 'Normalized ARR', 'Hóa đơn quá hạn': 'Overdue invoices',
  'Kích hoạt thuê bao mới': 'Activate a subscription', 'Quản lý gói dịch vụ': 'Manage service plans', 'Khách hàng *': 'Customer *', 'Chọn khách hàng': 'Select a customer',
  'Gói dịch vụ *': 'Service plan *', 'Chọn gói': 'Select a plan', 'Bắt đầu tính cước *': 'Billing start date *', 'Kích hoạt và lên lịch kỳ thu': 'Activate and schedule billing',
  'Chưa có gói dịch vụ. Người có quyền quản lý gói cần tạo gói trước khi tiếp nhận khách hàng.': 'No service plans yet. A plan manager must create a plan before a customer can be enrolled.',
  'Danh sách thuê bao': 'Subscriptions', 'Chưa có thuê bao.': 'No subscriptions yet.', 'Khách hàng / gói': 'Customer / plan', 'Bắt đầu': 'Starts on',
  'Trạng thái': 'Status', 'Thao tác': 'Actions', 'Khách hàng': 'Customer', 'Gói dịch vụ': 'Service plan', 'Tạm dừng': 'Pause', 'Tiếp tục': 'Resume', 'Hủy thuê bao': 'Cancel subscription',
  'Kỳ thu và hóa đơn': 'Billing cycles and invoices', 'Kỳ thu đầu tiên được tạo khi kích hoạt thuê bao có giá gói lớn hơn 0.': 'The first billing cycle is created when a subscription with a non-zero plan price is activated.',
  'Đến hạn': 'Due date', 'Số tiền đã chụp': 'Amount snapshot', 'Trạng thái / hóa đơn': 'Status / invoice', 'Thuê bao': 'Subscription',
  'mở hóa đơn': 'Open invoice', 'Hệ thống sẽ phát hành hóa đơn đến hạn.': 'The system will issue the invoice when it is due.',
  'Thanh toán được ghi nhận trên hóa đơn kế toán. Khi hóa đơn được thanh toán, hệ thống tự chốt kỳ thu và lên lịch kỳ tiếp theo; không ghi nhận thanh toán thủ công trên thuê bao.': 'Payments are recorded on accounting invoices. Once an invoice is paid, the system closes the billing cycle and schedules the next one. Do not record payments manually on a subscription.',
  'Chỉ chốt kỳ thu sau khi hóa đơn kế toán nguồn đã thanh toán': 'Settle a billing cycle only after its source accounting invoice is paid.',
  'tháng': 'month', 'quý': 'quarter', 'năm': 'year',
};

export default subscriptionEnglish;
