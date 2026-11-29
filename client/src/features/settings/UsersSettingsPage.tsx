import { useCallback, useEffect, useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { api, tenantPath } from '../../lib/api.ts';
import { uiText } from '../../lib/i18n.ts';
import { app, can } from '../../lib/state.ts';
import SettingsTabs from './SettingsTabs.tsx';
import { useUsersSettingsWorkflow, type SettingsRole, type SettingsUser } from './hooks/useUsersSettingsWorkflow.ts';

const roles = (): Array<[string, SettingsRole]> => Object.entries((app.meta?.roles || {}) as Record<string, SettingsRole>);

export default function UsersSettingsPage() {
  useDocumentTitle(`${uiText('Người dùng')} · ${uiText('Cài đặt')} · OSP Suite`);
  const [users, setUsers] = useState<SettingsUser[]>([]);
  const [error, setError] = useState('');
  const reload = useCallback(async () => {
    setError('');
    try { setUsers(await api<SettingsUser[]>(tenantPath('/users'))); }
    catch (reason: any) { setError(reason?.message || uiText('Không tải được người dùng.')); }
  }, []);
  useEffect(() => { void reload(); }, [reload]);

  const workflow = useUsersSettingsWorkflow({ reload, setError, roles });
  const {
    busy, showAdd, setShowAdd, editingRoles, setEditingRoles,
    roleSelection, setRoleSelection, passwordUser,
    newPassword, setNewPassword, mfaResetUser, mfaResetReason, setMfaResetReason,
    saveRoles, createUser, toggleDisabled, savePassword, resetMfa,
    startRoleEdit, startPasswordReset, cancelPasswordReset, startMfaReset, cancelMfaReset,
  } = workflow;

  if (!can('tenant.admin')) return <div className="page"><div className="alert danger" role="alert">{uiText('Chỉ quản trị viên mới được quản lý người dùng.')}</div></div>;

  const metaRoles = (app.meta?.roles || {}) as Record<string, SettingsRole>;

  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Cài đặt')}</h1><p className="sub">{uiText('Quản trị người dùng của doanh nghiệp')} “{app.meta?.name}”.</p></div></div>
    <SettingsTabs active="users" />
    <section className="stack" aria-label={uiText('Quản lý người dùng')}>
      {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
      {showAdd && <form className="card stack" onSubmit={createUser}>
        <div className="card-head"><h2>{uiText('Thêm người dùng')}</h2></div>
        <div className="form-grid">
          <div className="field"><label htmlFor="user-name">{uiText('Họ tên')}</label><input className="input" id="user-name" name="name" required /></div>
          <div className="field"><label htmlFor="user-email">{uiText('Email đăng nhập')}</label><input className="input" id="user-email" name="email" type="email" /></div>
          <div className="field"><label htmlFor="user-password">{uiText('Mật khẩu')}</label><input className="input" id="user-password" name="password" type="password" minLength={15} maxLength={200} autoComplete="new-password" /><p className="hint">{uiText('Để trống để tạo tài khoản máy, chỉ dùng API token.')} {uiText('Tối thiểu 15 ký tự.')}</p></div>
        </div>
        <fieldset className="field"><legend className="label">{uiText('Vai trò')}</legend><div className="kv">{roles().map(([id, role]) => <label className="check" key={id}><input type="checkbox" name="roles" value={id} defaultChecked={id === 'viewer'} />{uiText(role.name || id)}</label>)}</div></fieldset>
        <div className="row"><button className="btn btn-primary" type="submit" disabled={busy === 'create'}>{busy === 'create' ? uiText('Đang lưu…') : uiText('Thêm người dùng')}</button><button className="btn" type="button" onClick={() => setShowAdd(false)}>{uiText('Hủy')}</button></div>
      </form>}
      <section className="card">
        <div className="card-head"><h2>{uiText('Người dùng')}</h2><button className="btn btn-primary btn-sm" type="button" onClick={() => setShowAdd((shown) => !shown)}>{showAdd ? uiText('Đóng biểu mẫu') : uiText('Thêm người dùng')}</button></div>
        {users.length === 0 ? <div className="card-pad muted">{uiText('Chưa có người dùng.')}</div> : <div className="table-wrap"><table className="table">
          <thead><tr><th>{uiText('Họ tên')}</th><th>Email</th><th>{uiText('Vai trò')}</th><th>MFA</th><th>{uiText('Trạng thái')}</th><th><span className="sr-only">{uiText('Thao tác')}</span></th></tr></thead>
          <tbody>{users.map((user) => <tr key={user.id}>
            <td><strong>{user.name}</strong>{user.id === app.user?.id && <span className="chip neutral">{uiText('Bạn')}</span>}
              {passwordUser === user.id && <div className="row wrap u-mt-8"><input className="input" aria-label={`${uiText('Mật khẩu mới cho')} ${user.name}`} type="password" minLength={15} maxLength={200} autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} /><button className="btn btn-sm btn-primary" type="button" disabled={busy === user.id || Array.from(newPassword).length < 15} onClick={() => savePassword(user)}>{uiText('Lưu mật khẩu')}</button><button className="btn btn-sm" type="button" onClick={cancelPasswordReset}>{uiText('Hủy')}</button></div>}</td>
            <td>{user.email || `— (${uiText('tài khoản máy')})`}</td>
            <td>{editingRoles === user.id ? <div className="stack-sm">{roles().map(([id, role]) => <label className="check" key={id}><input type="checkbox" checked={roleSelection.includes(id)} onChange={(event) => setRoleSelection((current) => event.target.checked ? [...current, id] : current.filter((value) => value !== id))} />{uiText(role.name || id)}</label>)}<div className="row"><button className="btn btn-sm btn-primary" type="button" disabled={busy === user.id} onClick={() => saveRoles(user)}>{uiText('Lưu')}</button><button className="btn btn-sm" type="button" onClick={() => setEditingRoles('')}>{uiText('Hủy')}</button></div></div> : <div className="kv">{user.roles.map((id) => <span className="chip" key={id}>{uiText(metaRoles[id]?.name || id)}</span>)}</div>}</td>
            <td><span className={`badge ${user.mfaEnabled ? 'success' : 'plain'}`}>{user.mfaEnabled ? uiText('Bật') : uiText('Tắt')}</span>{mfaResetUser === user.id && <div className="stack-sm u-mt-8"><textarea className="input" aria-label={`${uiText('Lý do đặt lại MFA cho')} ${user.name}`} rows={2} minLength={10} maxLength={500} placeholder={uiText('Lý do bắt buộc (10–500 ký tự)')} value={mfaResetReason} onChange={(event) => setMfaResetReason(event.target.value)} /><div className="row"><button className="btn btn-sm btn-danger" type="button" disabled={busy === user.id || mfaResetReason.trim().length < 10} onClick={() => resetMfa(user)}>{uiText('Xác nhận đặt lại')}</button><button className="btn btn-sm" type="button" onClick={cancelMfaReset}>{uiText('Hủy')}</button></div></div>}</td>
            <td><span className={`badge ${user.disabled ? 'danger' : 'success'}`}>{user.disabled ? uiText('Đã khóa') : uiText('Hoạt động')}</span></td>
            <td className="right"><div className="row wrap"><button className="btn btn-sm" type="button" disabled={Boolean(busy)} onClick={() => startRoleEdit(user)}>{uiText('Vai trò')}</button>{user.hasPassword && <button className="btn btn-sm" type="button" disabled={Boolean(busy)} onClick={() => startPasswordReset(user)}>{uiText('Đặt lại mật khẩu')}</button>}{user.mfaEnabled && <button className="btn btn-sm" type="button" disabled={Boolean(busy)} onClick={() => startMfaReset(user)}>{uiText('Đặt lại MFA')}</button>}<button className="btn btn-sm" type="button" disabled={Boolean(busy)} onClick={() => toggleDisabled(user)}>{user.disabled ? uiText('Mở khóa') : uiText('Khóa')}</button></div></td>
          </tr>)}</tbody>
        </table></div>}
      </section>
    </section>
  </div>;
}
