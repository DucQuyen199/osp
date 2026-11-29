import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';

export interface MfaStatus {
  enabled: boolean;
  recoveryCodesRemaining: number;
}

export interface AuthSessionItem {
  id: string;
  current?: boolean;
  label?: string;
  createdAt?: string;
  expiresAt?: string | null;
}

/** Loads MFA status and active browser sessions independently for MfaSettingsPage. */
export function useMfaSettingsData() {
  const [status, setStatus] = useState<MfaStatus | null>(null);
  const [sessions, setSessions] = useState<AuthSessionItem[]>([]);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const reload = useCallback(async () => {
    const isCurrent = beginRequest();
    setError('');
    const { data, errors } = await loadIndependentData<{
      status: MfaStatus | null;
      sessions: AuthSessionItem[];
    }>(
      {
        status: api<MfaStatus>(tenantPath('/auth/mfa/status')),
        sessions: api<AuthSessionItem[]>(tenantPath('/auth/sessions')),
      },
      { status: null, sessions: [] },
    );
    if (!isCurrent()) return;
    setStatus(data.status);
    setSessions(Array.isArray(data.sessions) ? data.sessions : []);
    if (errors.length) {
      const first = errors[0] as { message?: string } | undefined;
      setError(first?.message || uiText('Không tải được trạng thái bảo mật.'));
    }
  }, [beginRequest]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { status, setStatus, sessions, error, setError, reload };
}
