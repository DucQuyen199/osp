import { useEffect, useState, type FormEvent } from 'react';
import { api, session } from '../../../lib/api.ts';
import type { RouteState, TranslateFn } from '../../../types/erp.ts';

export type AuthMode = 'login' | 'signup' | 'forgot' | 'reset' | 'verify' | 'verify-request' | 'mfa';

export interface UseAuthWorkflowOptions {
  route: RouteState;
  onSignedIn: () => Promise<void> | void;
  t?: TranslateFn;
}

interface LoginResponse {
  mfaRequired?: boolean;
  challengeToken?: string;
  token?: string;
}

interface MfaCompleteResponse {
  tenantId?: string;
  token: string;
}

interface SignupResponse {
  tenantId: string;
}

interface DemoResponse {
  tenantId: string;
  token: string;
}

interface OidcStartResponse {
  authorizationUrl: string;
}

const modeForRoute = (name: string): AuthMode => name === 'signup' ? 'signup'
  : name === 'forgot-password' ? 'forgot'
    : name === 'reset-password' ? 'reset'
      : name === 'verify-email' ? 'verify' : 'login';

export function useAuthWorkflow({ route, onSignedIn }: UseAuthWorkflowOptions) {
  const [loginTenantId, setLoginTenantId] = useState(() => new URLSearchParams(location.search).get('tenant') || '');
  const [mode, setMode] = useState<AuthMode>(() => modeForRoute(route.name));
  const [vertical, setVertical] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [mfaChallenge, setMfaChallenge] = useState('');
  const [mfaTenant, setMfaTenant] = useState('');
  const [rememberLogin, setRememberLogin] = useState(false);

  useEffect(() => { setMode(modeForRoute(route.name)); }, [route.name]);

  useEffect(() => {
    if (route.name !== 'verify-email' || !route.token) return;
    let active = true;
    setBusy('verify'); setError(''); setNotice('');
    api('/api/auth/email-verification/complete', { method: 'POST', body: { token: route.token } })
      .then(() => { if (active) { setNotice('Email đã được xác minh. Bạn có thể đăng nhập.'); setMode('login'); location.hash = '#/login'; } })
      .catch((reason: any) => { if (active) setError(reason?.message || 'Liên kết xác minh không hợp lệ hoặc đã hết hạn.'); })
      .finally(() => { if (active) setBusy(''); });
    return () => { active = false; };
  }, [route.name, route.token]);

  const finish = async (tenantId: string, token: string, remember: boolean): Promise<void> => {
    session.set({ tenantId, token }, remember);
    await onSignedIn();
  };

  const login = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy('login'); setError('');
    const tenantId = String(values.get('tenantId') || '').trim();
    try {
      const result = await api<LoginResponse>('/api/auth/login', { method: 'POST', body: {
        tenantId, email: String(values.get('email') || '').trim(), password: values.get('password'),
      } });
      if (result.mfaRequired) {
        setMfaChallenge(result.challengeToken || '');
        setMfaTenant(tenantId);
        setRememberLogin(values.get('remember') === 'on');
        setMode('mfa');
        return;
      }
      await finish(tenantId, result.token || '', values.get('remember') === 'on');
    } catch (reason: any) { setError(reason?.message || 'Không đăng nhập được.'); }
    finally { setBusy(''); }
  };

  const completeMfaLogin = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy('mfa'); setError('');
    try {
      const result = await api<MfaCompleteResponse>('/api/auth/mfa/complete', { method: 'POST', body: {
        challengeToken: mfaChallenge, code: String(values.get('code') || '').trim(),
      } });
      await finish(result.tenantId || mfaTenant, result.token, rememberLogin);
    } catch (reason: any) { setError(reason?.message || 'Mã xác thực không hợp lệ hoặc đã hết hạn.'); }
    finally { setBusy(''); }
  };

  const signup = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy('signup'); setError('');
    try {
      const tenant = await api<SignupResponse>('/api/tenants', { method: 'POST', body: {
        name: String(values.get('company') || '').trim(), vertical: vertical || undefined,
        accountingStandard: String(values.get('accountingStandard') || 'tt99_2025'),
        admin: {
          name: String(values.get('adminName') || '').trim(),
          email: String(values.get('email') || '').trim(),
          password: values.get('password'),
        },
      } });
      setNotice(`Doanh nghiệp đã được tạo. Hãy xác minh email để kích hoạt tài khoản. Mã doanh nghiệp: ${tenant.tenantId}`);
      setMode('login'); location.hash = '#/login';
    } catch (reason: any) { setError(reason?.message || 'Không tạo được doanh nghiệp.'); }
    finally { setBusy(''); }
  };

  const demo = async (): Promise<void> => {
    setBusy('demo'); setError('');
    try {
      const result = await api<DemoResponse>('/api/demo', { method: 'POST', body: { vertical: vertical || 'retail' } });
      await finish(result.tenantId, result.token, false);
    } catch (reason: any) { setError(reason?.message || 'Không tạo được dữ liệu dùng thử.'); }
    finally { setBusy(''); }
  };

  const startOidc = async (): Promise<void> => {
    const tenantId = loginTenantId.trim();
    if (!tenantId) { setError('Nhập mã doanh nghiệp trước khi đăng nhập bằng tài khoản doanh nghiệp.'); return; }
    setBusy('oidc'); setError('');
    try {
      const result = await api<OidcStartResponse>('/api/auth/oidc/start', { method: 'POST', body: { tenantId } });
      location.assign(result.authorizationUrl);
    } catch (reason: any) { setError(reason?.message || 'Không bắt đầu được đăng nhập doanh nghiệp.'); setBusy(''); }
  };

  const chooseMode = (next: AuthMode): void => {
    setError(''); setNotice(''); setMode(next);
    location.hash = next === 'signup' ? '#/signup' : next === 'forgot' ? '#/forgot-password' : '#/login';
  };

  const requestReset = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy('forgot'); setError(''); setNotice('');
    try {
      await api('/api/auth/password-reset/request', { method: 'POST', body: {
        tenantId: String(values.get('tenantId') || '').trim(), email: String(values.get('email') || '').trim(),
      } });
      setNotice('Nếu tài khoản tồn tại, email hướng dẫn đặt lại mật khẩu sẽ được gửi trong ít phút.');
    } catch (reason: any) { setError(reason?.message || 'Chưa gửi được yêu cầu. Vui lòng thử lại.'); }
    finally { setBusy(''); }
  };

  const requestVerification = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    setBusy('verify-request'); setError(''); setNotice('');
    try {
      await api('/api/auth/email-verification/request', { method: 'POST', body: {
        tenantId: String(values.get('tenantId') || '').trim(), email: String(values.get('email') || '').trim(),
      } });
      setNotice('Nếu tài khoản cần xác minh tồn tại, email hướng dẫn sẽ được gửi trong ít phút.');
    } catch (reason: any) { setError(reason?.message || 'Chưa gửi được yêu cầu. Vui lòng thử lại.'); }
    finally { setBusy(''); }
  };

  const completeReset = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const values = new FormData(event.currentTarget);
    const password = String(values.get('password') || '');
    if (password !== String(values.get('confirm') || '')) { setError('Hai mật khẩu chưa khớp.'); return; }
    setBusy('reset'); setError(''); setNotice('');
    try {
      await api('/api/auth/password-reset/complete', { method: 'POST', body: { token: route.token, password } });
      setNotice('Mật khẩu đã được cập nhật. Hãy đăng nhập bằng mật khẩu mới.');
      setMode('login'); location.hash = '#/login';
    } catch (reason: any) { setError(reason?.message || 'Liên kết không hợp lệ hoặc đã hết hạn.'); }
    finally { setBusy(''); }
  };

  const returnFromMfa = (): void => { setMfaChallenge(''); setMode('login'); };
  const returnToLogin = (): void => { setMode('login'); location.hash = '#/login'; };

  return {
    mode, setMode, vertical, setVertical, busy, error, setError, notice, setNotice,
    loginTenantId, setLoginTenantId, login, completeMfaLogin, signup, demo, startOidc,
    chooseMode, requestReset, requestVerification, completeReset, returnFromMfa, returnToLogin,
  };
}
