import { useEffect, useState, type FormEvent } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { api, tenantPath } from '../../lib/api.ts';
import { toast } from '../../lib/feedback.ts';
import { uiText } from '../../lib/i18n.ts';
import { app, can } from '../../lib/state.ts';
import type { TenantSettings } from '../../types/erp.ts';
import SettingsTabs from './SettingsTabs.tsx';

interface ProviderOption {
  code: string;
  isDefault: boolean;
  ready: boolean;
}

interface ProviderCatalog {
  defaultProvider?: string | null;
  providers: ProviderOption[];
}

const emptyCatalog: ProviderCatalog = { providers: [] };

export default function EInvoiceSettingsPage() {
  useDocumentTitle(`${uiText('Hóa đơn điện tử')} · ${uiText('Cài đặt')} · OSP Suite`);
  const enabled = app.meta?.modules.some((module) => module.id === 'einvoice') === true;
  const isAdmin = can('tenant.admin');
  const [catalog, setCatalog] = useState<ProviderCatalog>(emptyCatalog);
  const [provider, setProvider] = useState(app.meta?.settings?.einvoiceProvider || '');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!enabled || !isAdmin) {
      setLoading(false);
      return;
    }
    let active = true;
    api<ProviderCatalog>(tenantPath('/einvoice/providers'))
      .then((result) => {
        if (!active) return;
        setCatalog({
          defaultProvider: result.defaultProvider || null,
          providers: Array.isArray(result.providers) ? result.providers : [],
        });
        setProvider(app.meta?.settings?.einvoiceProvider || '');
      })
      .catch((reason: any) => {
        if (active) setError(reason?.message || uiText('Không tải được cấu hình hóa đơn điện tử.'));
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [enabled, isAdmin]);

  const defaultOption = catalog.providers.find((option) => option.isDefault);
  const selectedOption = provider
    ? catalog.providers.find((option) => option.code === provider)
    : defaultOption;
  const selectedReady = selectedOption?.ready === true;
  const configuredDefaultReady = defaultOption?.ready === true;

  const save = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      const settings = await api<TenantSettings>(tenantPath('/settings'), {
        method: 'PATCH', body: { einvoiceProvider: provider || null },
      });
      if (app.meta) app.meta.settings = settings;
      window.dispatchEvent(new Event('osp:meta'));
      toast(uiText('Đã cập nhật nhà cung cấp hóa đơn điện tử.'), 'success');
    } catch (reason: any) {
      setError(reason?.message || uiText('Không cập nhật được nhà cung cấp hóa đơn điện tử.'));
    } finally { setBusy(false); }
  };

  if (!isAdmin) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được cấu hình nhà cung cấp hóa đơn điện tử.')}</div></div>;
  if (!enabled) return <div className="page"><div className="alert">{uiText('Doanh nghiệp chưa bật phân hệ hóa đơn điện tử.')}</div></div>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Chọn adapter hóa đơn đã được cấu hình cho doanh nghiệp')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="einvoice" />
    <section className="stack" aria-label={uiText('Cài đặt hóa đơn điện tử')}>
      {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
      <section className="card">
        <div className="card-head"><h2>{uiText('Nhà cung cấp hóa đơn điện tử')}</h2></div>
        <form className="card-pad stack" onSubmit={save}>
          <label className="field" htmlFor="einvoice-provider"><span>{uiText('Adapter phát hành')}</span>
            <select className="select" id="einvoice-provider" value={provider} disabled={loading || busy} onChange={(event) => setProvider(event.target.value)}>
              <option value="">{uiText('Dùng adapter mặc định')} {defaultOption ? `· ${defaultOption.code}` : ''}</option>
              {provider && !catalog.providers.some((option) => option.code === provider) && <option value={provider} disabled>{provider} · {uiText('Chưa sẵn sàng')}</option>}
              {catalog.providers.map((option) => <option key={option.code} value={option.code} disabled={!option.ready}>
                {option.code}{option.isDefault ? ` · ${uiText('Mặc định')}` : ''}{option.ready ? '' : ` · ${uiText('Chưa sẵn sàng')}`}
              </option>)}
            </select>
          </label>
          {loading && <p className="muted" role="status">{uiText('Đang kiểm tra cấu hình adapter…')}</p>}
          {!loading && !catalog.providers.length && <div className="alert">{uiText('Máy chủ chưa đăng ký adapter hóa đơn điện tử. Liên hệ đơn vị triển khai để cấu hình nhà cung cấp.')}</div>}
          {!loading && catalog.providers.some((option) => !option.ready) && <div className="alert">
            {uiText('Adapter chưa sẵn sàng cần có mapping tài khoản, mẫu và series cho tenant ở cấu hình máy chủ.')}
          </div>}
          <p className="muted">{uiText('Trang này chỉ lưu mã adapter. Bí mật, chứng thư số và thông tin tài khoản nhà cung cấp được giữ ở cấu hình máy chủ.')}</p>
          <div><button className="btn btn-primary" type="submit" disabled={loading || busy || !catalog.providers.length || !selectedReady || (provider === '' && !configuredDefaultReady)}>
            {busy ? uiText('Đang lưu…') : uiText('Lưu nhà cung cấp')}
          </button></div>
        </form>
      </section>
    </section>
  </div>;
}
