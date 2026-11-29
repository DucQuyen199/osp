import React from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import type { RoleMeta, TranslateFn, UserInfo } from '../../../types/erp.ts';
import approvalEnglish from '../approvals.en.ts';

const t: TranslateFn = (text) => uiTextWith(text, approvalEnglish);

export interface ApprovalApproverPickerProps {
  roles: Array<[string, (RoleMeta & { name?: string }) | undefined]>;
  selectedRoles: string[];
  users: UserInfo[];
  selectedUsers: string[];
  onRolesChange: (roles: string[]) => void;
  onUsersChange: (users: string[]) => void;
}

export default function ApprovalApproverPicker({
  roles,
  selectedRoles,
  users,
  selectedUsers,
  onRolesChange,
  onUsersChange,
}: ApprovalApproverPickerProps) {
  const updateSelection = (current: string[], value: string, checked: boolean): string[] => checked
    ? [...current, value]
    : current.filter((entry) => entry !== value);

  return <div className="form-grid full">
    <fieldset className="field full">
      <legend className="label">{t('Vai trò có thể duyệt')}</legend>
      {!roles.length
        ? <span className="small muted">{t('Tenant chưa có vai trò để phân quyền.')}</span>
        : <div className="row wrap">{roles.map(([id, role]) => <label className="check" key={id}>
          <input
            type="checkbox"
            checked={selectedRoles.includes(id)}
            onChange={(event) => onRolesChange(updateSelection(selectedRoles, id, event.target.checked))}
          />
          <span>{role?.name || role?.label || id}</span>
        </label>)}</div>}
    </fieldset>
    <fieldset className="field full">
      <legend className="label">{t('Người dùng được chỉ định')}</legend>
      {!users.length
        ? <span className="small muted">{t('Chưa có người dùng trong doanh nghiệp.')}</span>
        : <div className="row wrap">{users.map((user) => {
          const selected = selectedUsers.includes(user.id);
          return <label className="check" key={user.id}>
            <input
              type="checkbox"
              checked={selected}
              disabled={Boolean(user.disabled) && !selected}
              onChange={(event) => onUsersChange(updateSelection(selectedUsers, user.id, event.target.checked))}
            />
            <span>{user.name || user.id}{user.disabled ? ` · ${t('Đã khóa')}` : ''}</span>
          </label>;
        })}</div>}
      <span className="small muted">{t('Cần chọn ít nhất một vai trò hoặc người dùng đang hoạt động.')}</span>
    </fieldset>
  </div>;
}
