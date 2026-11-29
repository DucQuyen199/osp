import { useState, type FormEvent } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { toast } from '../../../lib/feedback.ts';
import { uiText } from '../../../lib/i18n.ts';
import { loadMeta } from '../../../lib/state.ts';
import type { RoleMeta } from '../../../types/erp.ts';

export interface EditableRole extends Pick<RoleMeta, 'permissions'> {
  name?: string;
}

export function useRolesSettingsWorkflow() {
  const [roleId, setRoleId] = useState('');
  const [name, setName] = useState('');
  const [permissions, setPermissions] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  function edit(id: string, role: EditableRole): void {
    setRoleId(id);
    setName(role.name || '');
    setPermissions(role.permissions.join('\n'));
    setError('');
  }

  async function save(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api(tenantPath('/roles'), {
        method: 'POST',
        body: {
          id: roleId.trim(),
          name: name.trim(),
          permissions: permissions.split('\n').map((item) => item.trim()).filter(Boolean),
        },
      });
      await loadMeta();
      window.dispatchEvent(new Event('osp:meta'));
      toast(uiText('Đã lưu vai trò.'), 'success');
    } catch (reason: any) { setError(reason?.message || uiText('Không lưu được vai trò.')); }
    finally { setBusy(false); }
  }

  return { roleId, setRoleId, name, setName, permissions, setPermissions, error, busy, edit, save };
}
