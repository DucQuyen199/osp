import { useState, type FormEvent } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { api, tenantPath } from '../../lib/api.ts';
import { toast } from '../../lib/feedback.ts';
import { uiText } from '../../lib/i18n.ts';
import { app, can, entityLabel, fieldLabelOf, loadMeta, resetCaches } from '../../lib/state.ts';
import type { EntityField } from '../../types/erp.ts';
import SettingsTabs from './SettingsTabs.tsx';

export default function FieldsSettingsPage() {
  useDocumentTitle(`${uiText('Trường mở rộng')} · ${uiText('Cài đặt')} · OSP Suite`);
  const entities = [...app.entities.keys()];
  const [qname, setQname] = useState(entities[0] || '');
  const [spec, setSpec] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const add = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(tenantPath('/custom-fields'), { method: 'POST', body: { entity: qname, field: spec.trim() } });
      await loadMeta();
      resetCaches();
      window.dispatchEvent(new Event('osp:meta'));
      setSpec('');
      toast(uiText('Đã thêm trường mở rộng.'), 'success');
    } catch (reason: any) { setError(reason?.message || uiText('Không tạo được trường mở rộng.')); }
    finally { setBusy(false); }
  };

  if (!can('tenant.admin')) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được thêm trường mở rộng.')}</div></div>;

  const extensions = (app.meta?.extensions || {}) as Record<string, EntityField[]>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Trường mở rộng của doanh nghiệp')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="fields" />
    <section className="stack">
      {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
      <form className="card stack" onSubmit={add}>
        <div className="card-head"><h2>{uiText('Thêm trường cho một loại dữ liệu')}</h2></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="custom-field-entity">{uiText('Loại dữ liệu')}</label><select className="select" id="custom-field-entity" value={qname} onChange={(event) => setQname(event.target.value)}>{entities.map((entity) => <option value={entity} key={entity}>{entityLabel(entity)} ({entity})</option>)}</select></div>
          <div className="field"><label htmlFor="custom-field-spec">{uiText('Khai báo trường')}</label><input className="input mono" id="custom-field-spec" value={spec} onChange={(event) => setSpec(event.target.value)} placeholder={uiText('ngay_sinh:date | xep_hang:enum:A|B|C | ghi_chu:text')} required /></div>
        </div>
        <p className="hint">{uiText('Cú pháp: tên[!]:kiểu[:tham số]. Kiểu: string, text, number, money, date, datetime, bool, json, enum hoặc ref (module.dữ_liệu). Dấu ! = bắt buộc. Tên chỉ gồm chữ không dấu, số, gạch dưới.')}</p>
        <div><button className="btn btn-primary" type="submit" disabled={busy || !qname}>{busy ? uiText('Đang lưu…') : uiText('Thêm trường')}</button></div>
      </form>
      <section className="card"><div className="card-head"><h2>{uiText('Trường đã thêm')}</h2></div>
        {Object.keys(extensions).length === 0 ? <div className="card-pad muted">{uiText('Chưa có trường nào do bạn thêm. Các trường đặc thù ngành đã được áp dụng sẵn.')}</div> : <div className="table-wrap"><table className="table">
          <thead><tr><th>{uiText('Loại dữ liệu')}</th><th>{uiText('Trường')}</th></tr></thead>
          <tbody>{Object.entries(extensions).map(([entity, fields]) => <tr key={entity}><td>{entityLabel(entity)}<div className="faint mono">{entity}</div></td><td><div className="kv">{fields.map((field) => <span className="chip mono" key={field.name}>{fieldLabelOf(entity, field.name)}{field.required ? '!' : ''}:{field.type}</span>)}</div></td></tr>)}</tbody>
        </table></div>}
      </section>
    </section>
  </div>;
}
