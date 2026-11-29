import { uiText } from '../../lib/i18n.ts';

const TABS: ReadonlyArray<readonly [string, string]> = [
  ['business-time', 'Múi giờ nghiệp vụ'],
  ['einvoice', 'Hóa đơn điện tử'],
  ['currency', 'Tiền tệ'],
  ['users', 'Người dùng'], ['roles', 'Vai trò'], ['modules', 'Phân hệ'], ['fields', 'Trường mở rộng'],
  ['inventory', 'Tồn kho'], ['budget', 'Ngân sách'], ['data', 'Dữ liệu'], ['tokens', 'API token'], ['audit', 'Nhật ký'],
  ['failures', 'Lỗi tích hợp'], ['outbox', 'Hàng đợi tích hợp'],
];

export interface SettingsTabsProps {
  active: string;
}

export default function SettingsTabs({ active }: SettingsTabsProps) {
  return <nav className="tabs" aria-label={uiText('Mục cài đặt')}>
    {TABS.map(([key, label]) => <a key={key} className="tab" aria-current={key === active ? 'page' : undefined} href={`#/settings/${key}`}>{uiText(label)}</a>)}
  </nav>;
}
