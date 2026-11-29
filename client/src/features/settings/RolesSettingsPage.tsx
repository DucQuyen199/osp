import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { uiText } from '../../lib/i18n.ts';
import { app, can } from '../../lib/state.ts';
import SettingsTabs from './SettingsTabs.tsx';
import { useRolesSettingsWorkflow, type EditableRole } from './hooks/useRolesSettingsWorkflow.ts';

export default function RolesSettingsPage() {
  useDocumentTitle(`${uiText('Vai trò')} · ${uiText('Cài đặt')} · OSP Suite`);
  const { roleId, setRoleId, name, setName, permissions, setPermissions, error, busy, edit, save }
    = useRolesSettingsWorkflow();

  if (!can('tenant.admin')) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được quản lý vai trò.')}</div></div>;

  const roles = (app.meta?.roles || {}) as Record<string, EditableRole>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Vai trò và quyền của doanh nghiệp')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="roles" />
    <section className="stack">
      {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
      <form className="card stack" onSubmit={save}>
        <div className="card-head"><h2>{Object.hasOwn(roles, roleId) ? uiText('Cập nhật vai trò') : uiText('Tạo vai trò')}</h2><button className="btn btn-sm" type="button" onClick={() => edit('', { name: '', permissions: [] })}>{uiText('Vai trò mới')}</button></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="role-id">{uiText('Mã vai trò')}</label><input className="input mono" id="role-id" value={roleId} onChange={(event) => setRoleId(event.target.value)} pattern="[a-z][a-z0-9_]*" required /><p className="hint">{uiText('Chữ thường, số và dấu gạch dưới. Dùng lại mã để cập nhật.')}</p></div>
          <div className="field"><label htmlFor="role-name">{uiText('Tên hiển thị')}</label><input className="input" id="role-name" value={name} onChange={(event) => setName(event.target.value)} required /></div>
          <div className="field full"><label htmlFor="role-permissions">{uiText('Quyền, mỗi dòng một quyền')}</label><textarea className="textarea mono" id="role-permissions" rows={6} spellCheck={false} value={permissions} onChange={(event) => setPermissions(event.target.value)} placeholder={'accounting.*\nsales.sales_order.read\n*.*.read'} /><p className="hint">{uiText('Dạng module.dữ_liệu.hành_động. Dấu * khớp mọi giá trị, ví dụ crm.* hoặc *.*.read.')}</p></div>
        </div>
        <div><button className="btn btn-primary" type="submit" disabled={busy}>{busy ? uiText('Đang lưu…') : uiText('Lưu vai trò')}</button></div>
      </form>
      <section className="card"><div className="card-head"><h2>{uiText('Vai trò hiện có')}</h2></div><div className="table-wrap"><table className="table">
        <thead><tr><th>{uiText('Vai trò')}</th><th>{uiText('Quyền')}</th><th><span className="sr-only">{uiText('Thao tác')}</span></th></tr></thead>
        <tbody>{Object.entries(roles).map(([id, role]) => <tr key={id}><td><strong>{role.name}</strong><div className="faint mono">{id}</div></td><td><div className="kv">{role.permissions.map((permission) => <span className="chip neutral mono" key={permission}>{permission}</span>)}</div></td><td className="right">{id === 'admin' ? <span className="badge plain">{uiText('Hệ thống')}</span> : <button className="btn btn-sm" type="button" onClick={() => edit(id, role)}>{uiText('Sửa')}</button>}</td></tr>)}</tbody>
      </table></div></section>
    </section>
  </div>;
}
