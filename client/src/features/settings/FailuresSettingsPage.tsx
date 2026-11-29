import { useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { api, tenantPath } from '../../lib/api.ts';
import { confirmDialog, toast } from '../../lib/feedback.ts';
import { fmtDateTime, uiText } from '../../lib/i18n.ts';
import { app, can } from '../../lib/state.ts';
import SettingsTabs from './SettingsTabs.tsx';
import SettingsListPager from './SettingsListPager.tsx';
import { useSettingsQueueData } from './hooks/useSettingsQueueData.ts';

const PAGE_SIZE = 50;

interface FailureEntry {
  id: string;
  createdAt: string;
  eventType: string;
  module: string;
  attempts: number;
  error: string;
}

export default function FailuresSettingsPage() {
  useDocumentTitle(`${uiText('Lỗi tích hợp')} · ${uiText('Cài đặt')} · OSP Suite`);
  const [status, setStatus] = useState('open');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState('');
  const { entries, total, error, setError, reloadCurrent } = useSettingsQueueData<FailureEntry>({
    path: '/failures', status, page, pageSize: PAGE_SIZE, errorMessage: 'Không tải được danh sách lỗi.', setPage,
  });

  const changeStatus = (nextStatus: string): void => { setStatus(nextStatus); setPage(0); };

  const act = async (entry: FailureEntry, action: 'retry' | 'dismiss'): Promise<void> => {
    if (action === 'dismiss' && !await confirmDialog({ title: uiText('Bỏ qua cảnh báo'), message: uiText('Bỏ qua cảnh báo này? Bạn vẫn có thể xem lại trong bộ lọc đã bỏ qua.'), confirmLabel: uiText('Bỏ qua') })) return;
    setBusy(entry.id);
    setError('');
    try {
      await api(tenantPath(`/failures/${entry.id}/${action}`), { method: 'POST', body: {} });
      toast(action === 'retry' ? uiText('Đã thử xử lý lại luồng sự kiện.') : uiText('Đã bỏ qua cảnh báo.'), 'success');
      await reloadCurrent();
    } catch (reason: any) { setError(reason?.message || uiText('Không xử lý được cảnh báo.')); }
    finally { setBusy(''); }
  };

  if (!can('tenant.admin')) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được xem luồng lỗi.')}</div></div>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Theo dõi và xử lý lỗi tích hợp của')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="failures" />
    <section className="card"><div className="card-head"><h2>{uiText('Luồng tích hợp lỗi')}</h2><label className="field"><span className="sr-only">{uiText('Trạng thái cảnh báo')}</span><select className="select" value={status} onChange={(event) => changeStatus(event.target.value)}><option value="open">{uiText('Đang mở')}</option><option value="resolved">{uiText('Đã xử lý')}</option><option value="dismissed">{uiText('Đã bỏ qua')}</option></select></label></div>
      {error && <div className="card-pad"><div className="alert danger" role="alert">{uiText(error)}</div></div>}
      {entries.length === 0 ? <div className="card-pad muted">{uiText(status === 'open' ? 'Không có luồng lỗi đang mở.' : 'Không có cảnh báo trong trạng thái này.')}</div> : <div className="table-wrap"><table className="table">
        <thead><tr><th>{uiText('Thời gian')}</th><th>{uiText('Sự kiện')}</th><th>Module</th><th>{uiText('Lần thử')}</th><th>{uiText('Lỗi')}</th><th><span className="sr-only">{uiText('Thao tác')}</span></th></tr></thead>
        <tbody>{entries.map((entry) => <tr key={entry.id}><td className="nowrap">{fmtDateTime(entry.createdAt)}</td><td className="mono small">{entry.eventType}</td><td>{entry.module}</td><td className="right">{entry.attempts}</td><td className="small">{entry.error}</td><td className="right">{status === 'open' && <div className="row wrap"><button className="btn btn-sm btn-primary" type="button" disabled={Boolean(busy)} onClick={() => act(entry, 'retry')}>{busy === entry.id ? uiText('Đang xử lý…') : uiText('Thử lại')}</button><button className="btn btn-sm" type="button" disabled={Boolean(busy)} onClick={() => act(entry, 'dismiss')}>{uiText('Bỏ qua')}</button></div>}</td></tr>)}</tbody>
      </table></div>}
      <SettingsListPager total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} label="Điều hướng trang lỗi" />
    </section>
  </div>;
}
