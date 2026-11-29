import { useEffect, useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { api, tenantPath } from '../../lib/api.ts';
import { fmtDateTime, uiText } from '../../lib/i18n.ts';
import { app, can } from '../../lib/state.ts';
import type { ListResponse, UserInfo } from '../../types/erp.ts';
import SettingsListPager from './SettingsListPager.tsx';
import SettingsTabs from './SettingsTabs.tsx';

const PAGE_SIZE = 50;

interface AuditEntry {
  at: string;
  userId: string;
  action: string;
  target?: string;
  detail?: string;
}

interface AuditPageResponse extends ListResponse<AuditEntry> {
  actions?: string[];
}

export default function AuditSettingsPage() {
  useDocumentTitle(`${uiText('Nhật ký kiểm toán')} · ${uiText('Cài đặt')} · OSP Suite`);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [users, setUsers] = useState<UserInfo[]>([]);
  const [actions, setActions] = useState<string[]>([]);
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({ userId: '', action: '', target: '' });
  const [targetQuery, setTargetQuery] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(true);

  useEffect(() => {
    if (!can('tenant.admin')) return undefined;
    const controller = new AbortController();
    setBusy(true);
    setError('');
    setEntries([]);
    const query = new URLSearchParams({ limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) });
    Object.entries(filters).forEach(([key, value]) => { if (value) query.set(key, value); });
    api<AuditPageResponse>(tenantPath(`/audit/page?${query}`), { signal: controller.signal })
      .then((audit) => { setEntries(audit.items || []); setTotal(Number(audit.total || 0)); setActions(audit.actions || []); })
      .catch((reason: any) => { if (reason?.name !== 'AbortError') setError(reason?.message || uiText('Không tải được nhật ký kiểm toán.')); })
      .finally(() => { if (!controller.signal.aborted) setBusy(false); });
    return () => controller.abort();
  }, [page, reloadKey, filters]);

  useEffect(() => {
    if (!can('tenant.admin')) return;
    api<UserInfo[]>(tenantPath('/users')).then(setUsers).catch(() => setUsers([]));
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setFilters((current) => ({ ...current, target: targetQuery.trim() })), 250);
    return () => window.clearTimeout(timer);
  }, [targetQuery]);

  const userName = (id: string): string => users.find((user) => user.id === id)?.name || id;
  const updateFilter = (field: 'userId' | 'action' | 'target', value: string): void => {
    setFilters((current) => ({ ...current, [field]: value }));
    setPage(0);
  };

  if (!can('tenant.admin')) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được xem nhật ký kiểm toán.')}</div></div>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Nhật ký hoạt động của doanh nghiệp')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="audit" />
    <section className="card"><div className="card-head"><h2>{uiText('Nhật ký kiểm toán')}</h2></div>
      <div className="card-pad row wrap">
        <label className="field"><span className="label">{uiText('Người thực hiện')}</span><select className="select" value={filters.userId} onChange={(event) => updateFilter('userId', event.target.value)}><option value="">{uiText('Tất cả người dùng')}</option>{users.map((user) => <option key={user.id} value={user.id}>{user.name} · {user.email}</option>)}</select></label>
        <label className="field"><span className="label">{uiText('Hành động')}</span><select className="select" value={filters.action} onChange={(event) => updateFilter('action', event.target.value)}><option value="">{uiText('Tất cả hành động')}</option>{actions.map((action) => <option key={action} value={action}>{action}</option>)}</select></label>
        <label className="field"><span className="label">{uiText('Đối tượng')}</span><input className="input" type="search" maxLength={200} aria-label={uiText('Tìm mã đối tượng')} placeholder={uiText('Tìm mã đối tượng')} value={targetQuery} onChange={(event) => { setTargetQuery(event.target.value); setPage(0); }} /></label>
      </div>
      {error && <div className="card-pad"><div className="alert danger" role="alert">{uiText(error)}</div></div>}
      {busy ? <div className="card-pad"><div className="skeleton" data-h="row" /></div> : error ? <div className="card-pad"><button className="btn btn-secondary btn-sm" type="button" onClick={() => setReloadKey((key) => key + 1)}>{uiText('Thử lại')}</button></div> : entries.length === 0 ? <div className="card-pad muted">{uiText('Chưa có hoạt động nào.')}</div> : <div className="table-wrap"><table className="table">
        <thead><tr><th>{uiText('Thời gian')}</th><th>{uiText('Người thực hiện')}</th><th>{uiText('Hành động')}</th><th>{uiText('Đối tượng')}</th><th>{uiText('Chi tiết')}</th></tr></thead>
        <tbody>{entries.map((entry, index) => <tr key={`${entry.at}:${entry.userId}:${index}`}><td className="nowrap">{fmtDateTime(entry.at)}</td><td>{userName(entry.userId)}</td><td><span className="chip neutral">{entry.action}</span></td><td className="mono small">{entry.target || ''}</td><td className="muted small">{entry.detail || ''}</td></tr>)}</tbody>
      </table></div>}
      {!busy && total > 0 && <SettingsListPager total={total} page={page} pageSize={PAGE_SIZE} onPageChange={setPage} label="Phân trang nhật ký kiểm toán" />}
    </section>
  </div>;
}
