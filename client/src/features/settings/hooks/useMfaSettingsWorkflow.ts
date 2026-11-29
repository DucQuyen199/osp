import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { confirmDialog } from '../../../lib/feedback.ts';
import { uiText } from '../../../lib/i18n.ts';
import { app, publishAppState } from '../../../lib/state.ts';
import type { MfaStatus } from './useMfaSettingsData.ts';

export interface MfaSetupInfo {
  secret: string;
  otpauthUrl: string;
}

export interface UseMfaSettingsWorkflowOptions {
  reload: () => Promise<void>;
  setStatus: Dispatch<SetStateAction<MfaStatus | null>>;
  setError: Dispatch<SetStateAction<string>>;
}

export function useMfaSettingsWorkflow({ reload, setStatus, setError }: UseMfaSettingsWorkflowOptions) {
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [setup, setSetup] = useState<MfaSetupInfo | null>(null);
  const [recoveryCodes, setRecoveryCodes] = useState<string[]>([]);

  async function startSetup(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<MfaSetupInfo>(tenantPath('/auth/mfa/setup'), { method: 'POST', body: { password } });
      setSetup(result); setPassword(''); setCode('');
    } catch (reason: any) { setError(reason?.message || uiText('Không bắt đầu được thiết lập xác thực hai lớp.')); }
    finally { setBusy(false); }
  }

  async function confirmSetup(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<{ recoveryCodes?: string[] }>(tenantPath('/auth/mfa/confirm'), { method: 'POST', body: { code } });
      const nextRecoveryCodes = result.recoveryCodes || [];
      setRecoveryCodes(nextRecoveryCodes); setSetup(null); setCode('');
      setStatus({ enabled: true, recoveryCodesRemaining: nextRecoveryCodes.length });
      if (app.user) app.user.mfaEnabled = true;
      publishAppState();
      setNotice(uiText('Đã bật xác thực hai lớp. Hãy lưu các mã khôi phục ở nơi an toàn.'));
      await reload();
    } catch (reason: any) { setError(reason?.message || uiText('Mã xác thực không đúng.')); }
    finally { setBusy(false); }
  }

  async function disableMfa(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await api(tenantPath('/auth/mfa/disable'), { method: 'POST', body: { password, code } });
      setPassword(''); setCode(''); setRecoveryCodes([]); setStatus({ enabled: false, recoveryCodesRemaining: 0 });
      if (app.user) app.user.mfaEnabled = false;
      publishAppState();
      setNotice(uiText('Đã tắt xác thực hai lớp. Các phiên và API token khác đã bị thu hồi.'));
      await reload();
    } catch (reason: any) { setError(reason?.message || uiText('Không tắt được xác thực hai lớp.')); }
    finally { setBusy(false); }
  }

  async function revokeOtherSessions(): Promise<void> {
    if (!await confirmDialog({ title: uiText('Đăng xuất phiên khác'), message: uiText('Đăng xuất các phiên trình duyệt khác của tài khoản này?'), danger: true, confirmLabel: uiText('Đăng xuất') })) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await api<{ revokedCount?: number }>(tenantPath('/auth/sessions/revoke-others'), { method: 'POST' });
      setNotice(`${uiText('Đã đăng xuất')} ${result.revokedCount || 0} ${uiText('phiên khác.')}`);
      await reload();
    } catch (reason: any) { setError(reason?.message || uiText('Không thu hồi được các phiên khác.')); }
    finally { setBusy(false); }
  }

  async function copyRecoveryCodes(): Promise<void> {
    try { await navigator.clipboard.writeText(recoveryCodes.join('\n')); setNotice(uiText('Đã sao chép mã khôi phục.')); }
    catch { setError(uiText('Trình duyệt không cho phép sao chép. Hãy lưu các mã hiển thị bên dưới.')); }
  }

  function cancelSetup(): void {
    setSetup(null); setCode('');
  }

  function hideRecoveryCodes(): void {
    setRecoveryCodes([]);
  }

  return {
    notice, busy, password, setPassword, code, setCode, setup, recoveryCodes,
    startSetup, confirmSetup, disableMfa, revokeOtherSessions,
    copyRecoveryCodes, cancelSetup, hideRecoveryCodes,
  };
}
