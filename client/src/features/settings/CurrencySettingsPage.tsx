import { useEffect, useState, type ChangeEvent } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { api, dataPath, tenantPath } from '../../lib/api.ts';
import { toast } from '../../lib/feedback.ts';
import { app, can } from '../../lib/state.ts';
import { setBaseCurrency as setDisplayBaseCurrency, uiText } from '../../lib/i18n.ts';
import type { ListResponse, TenantSettings } from '../../types/erp.ts';
import SettingsTabs from './SettingsTabs.tsx';

interface CurrencyRow {
  id: string;
  code: string;
  name?: string;
}

export default function CurrencySettingsPage() {
  useDocumentTitle(`${uiText('Tiền tệ')} · ${uiText('Cài đặt')} · OSP Suite`);
  const [currencies, setCurrencies] = useState<CurrencyRow[]>([]);
  const [baseCurrency, setBaseCurrencyState] = useState(app.meta?.settings?.baseCurrency || 'VND');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    api<ListResponse<CurrencyRow>>(`${dataPath('master-data.currency')}?limit=200&sort=code&dir=asc`)
      .then((result) => { if (active) setCurrencies(result.items || []); })
      .catch((reason: any) => { if (active) setError(reason?.message || uiText('Không tải được danh sách tiền tệ.')); });
    return () => { active = false; };
  }, []);

  const save = async (event: ChangeEvent<HTMLSelectElement>): Promise<void> => {
    const next = event.target.value;
    setBusy(true);
    setError('');
    try {
      const settings = await api<TenantSettings>(tenantPath('/settings'), {
        method: 'PATCH', body: { baseCurrency: next },
      });
      if (app.meta) app.meta.settings = settings;
      setBaseCurrencyState(next);
      setDisplayBaseCurrency(next);
      window.dispatchEvent(new Event('osp:meta'));
      toast(`${uiText('Đã đặt tiền tệ cơ sở thành')} ${next}.`, 'success');
    } catch (reason: any) {
      setError(reason?.message || uiText('Không cập nhật được tiền tệ cơ sở.'));
    } finally { setBusy(false); }
  };

  if (!can('tenant.admin')) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được đổi tiền tệ cơ sở.')}</div></div>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Chính sách tiền tệ của doanh nghiệp')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="currency" />
    <section className="stack" aria-label={uiText('Cài đặt tiền tệ')}>
      {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
      <section className="card">
        <div className="card-head"><h2>{uiText('Tiền tệ cơ sở')}</h2></div>
        <div className="card-pad stack">
          <label className="field" htmlFor="base-currency"><span>{uiText('Tiền tệ sổ cái')}</span>
            <select className="input" id="base-currency" value={baseCurrency} disabled={busy || !currencies.length} onChange={save}>
              {currencies.map((currency) => <option key={currency.id} value={currency.code}>{currency.code}{currency.name ? ` · ${currency.name}` : ''}</option>)}
            </select>
          </label>
          <p className="muted">{uiText('Chọn đơn vị này trước khi ghi nhận hóa đơn hoặc bút toán. Máy chủ sẽ khóa lựa chọn sau chứng từ tài chính đầu tiên để bảo đảm sổ cái nhất quán.')}</p>
        </div>
      </section>
    </section>
  </div>;
}
