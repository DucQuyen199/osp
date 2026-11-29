import { type FormEvent, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import type { RecordRow } from '../../../types/erp.ts';

export interface NcrFormState {
  title: string;
  severity: string;
  description: string;
  inspection: string;
}

export interface UseQualityWorkbenchWorkflowParams {
  load: (quiet?: boolean) => Promise<void>;
  clearLoadError: () => void;
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useQualityWorkbenchWorkflow({ load, clearLoadError }: UseQualityWorkbenchWorkflowParams) {
  const [form, setForm] = useState<NcrFormState>({ title: '', severity: 'major', description: '', inspection: '' });
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function run(key: string, operation: () => Promise<void>, message: string): Promise<void> {
    clearLoadError(); setBusy(key); setError(''); setNotice('');
    try { await operation(); await load(true); setNotice(message); }
    catch (reason) { setError(errorMessage(reason, uiText('Thao tác không thành công.'))); }
    finally { setBusy(''); }
  }

  async function create(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload: Record<string, string> = { title: form.title.trim(), severity: form.severity };
    if (form.description.trim()) payload.description = form.description.trim();
    if (form.inspection) payload.inspection = form.inspection;
    await run('create', async () => {
      await api(dataPath('quality.nonconformance'), { method: 'POST', body: payload });
      setForm({ title: '', severity: 'major', description: '', inspection: '' });
    }, uiText('Đã ghi nhận sự không phù hợp.'));
  }

  const close = (record: RecordRow): Promise<void> =>
    run(`${record.id}:closed`, () => api(dataPath('quality.nonconformance', record.id, 'closed'), { method: 'POST' }), uiText('Đã đóng hồ sơ NCR.'));

  return { form, setForm, busy, error, notice, create, close };
}
