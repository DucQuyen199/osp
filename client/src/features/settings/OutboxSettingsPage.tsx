import { useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { api, tenantPath } from '../../lib/api.ts';
import { confirmDialog, toast } from '../../lib/feedback.ts';
import { fmtDateTime, uiText } from '../../lib/i18n.ts';
import { app, can } from '../../lib/state.ts';
import SettingsTabs from './SettingsTabs.tsx';
import SettingsListPager from './SettingsListPager.tsx';
import { useSettingsQueueData } from './hooks/useSettingsQueueData.ts';

const STATES = ['dead', 'retry', 'processing', 'pending', 'delivered', 'cancelled'] as const;
const LABELS: Record<string, string> = {
  dead: 'Dead-letter',
  retry: 'Đang chờ thử lại',
  processing: 'Đang gửi',
  pending: 'Đang chờ',
  delivered: 'Đã gửi',
  cancelled: 'Đã hủy',
};
const PAGE_SIZE = 50;

interface OutboxEntry {
  id: string;
  createdAt: string;
  destinationKind?: string;
  destinationId?: string;
  webhookId?: string;
  eventType: string;
  status: string;
  attempts: number;
  error?: string;
}

export default function OutboxSettingsPage() {
  useDocumentTitle(`${uiText('Outbox tích hợp')} · ${uiText('Cài đặt')} · OSP Suite`);
  const [status, setStatus] = useState('dead');
  const [page, setPage] = useState(0);
  const [busy, setBusy] = useState('');
  const { entries, total, error, setError, reloadCurrent } = useSettingsQueueData<OutboxEntry>({
    path: '/outbox', status, page, pageSize: PAGE_SIZE, errorMessage: 'Không tải được webhook outbox.', setPage,
  });

  const changeStatus = (nextStatus: string): void => { setStatus(nextStatus); setPage(0); };

  const act = async (entry: OutboxEntry, action: 'retry' | 'dismiss'): Promise<void> => {
    if (action === 'dismiss' && !await confirmDialog({ title: uiText('Hủy delivery'), message: uiText('Bỏ qua delivery này? Delivery sẽ bị hủy và không tự thử lại.'), danger: true, confirmLabel: uiText('Hủy delivery') })) return;
    setBusy(entry.id);
    setError('');
    try {
      await api(tenantPath(`/outbox/${entry.id}/${action}`), { method: 'POST', body: {} });
      toast(action === 'retry' ? uiText('Đã đưa delivery vào hàng chờ.') : uiText('Đã hủy delivery.'), 'success');
      await reloadCurrent();
    } catch (reason: any) { setError(reason?.message || uiText('Không xử lý được delivery.')); }
    finally { setBusy(''); }
  };

  if (!can('tenant.admin')) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được quản lý webhook outbox.')}</div></div>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Theo dõi webhook của doanh nghiệp')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="outbox" />
    <section className="card"><div className="card-head"><h2>{uiText('Outbox tích hợp')}</h2><label className="field"><span className="sr-only">{uiText('Trạng thái giao nhận')}</span><select className="select" value={status} onChange={(event) => changeStatus(event.target.value)}>{STATES.map((item) => <option key={item} value={item}>{uiText(LABELS[item])}</option>)}</select></label></div>
      {error && <div className="card-pad"><div className="alert danger" role="alert">{uiText(error)}</div></div>}
      {entries.length === 0 ? <div className="card-pad muted">{uiText(status === 'dead' ? 'Không có webhook dead-letter.' : 'Không có delivery trong trạng thái này.')}</div> : <div className="table-wrap"><table className="table">
        <thead><tr><th>{uiText('Thời gian')}</th><th>{uiText('Đích')}</th><th>{uiText('Sự kiện')}</th><th>{uiText('Trạng thái')}</th><th>{uiText('Lần thử')}</th><th>{uiText('Lỗi cuối')}</th><th><span className="sr-only">{uiText('Thao tác')}</span></th></tr></thead>
        <tbody>{entries.map((entry) => <tr key={entry.id}><td className="nowrap">{fmtDateTime(entry.createdAt)}</td><td><span className="badge plain">{entry.destinationKind === 'connector' ? 'Connector' : 'Webhook'}</span><div className="mono small muted">{String(entry.destinationId || entry.webhookId || '').slice(0, 8)}</div></td><td className="mono small">{entry.eventType}</td><td><span className="badge plain">{uiText(LABELS[entry.status] || entry.status)}</span></td><td className="right">{entry.attempts}</td><td className="small">{entry.error || ''}</td><td className="right">{status === 'dead' && <div className="row wrap"><button className="btn btn-sm btn-primary" type="button" disabled={Boolean(busy)} onClick={() => act(entry, 'retry')}>{busy === entry.id ? uiText('Đang xử lý…') : uiText('Đẩy lại')}</button><button className="btn btn-sm" type="button" disabled={Boolean(busy)} onClick={() => act(entry, 'dismiss')}>{uiText('Bỏ qua')}</button></div>}</td></tr>)}</tbody>
      </table></div>}
      <SettingsListPager total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} label="Điều hướng trang delivery" />
    </section>
  </div>;
}
