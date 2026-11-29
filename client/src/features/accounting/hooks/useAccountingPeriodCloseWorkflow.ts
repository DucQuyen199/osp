import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { confirmDialog } from '../../../lib/feedback.ts';
import { localDate } from '../../../lib/dates.ts';
import { uiText } from '../../../lib/i18n.ts';
import type { RecordRow } from '../../../types/erp.ts';

const today = localDate;
const monthStart = (): string => `${today().slice(0, 7)}-01`;
const monthEnd = (): string => new Date(Date.UTC(Number(today().slice(0, 4)), Number(today().slice(5, 7)), 0)).toISOString().slice(0, 10);

export interface AccountingPeriodFormState {
  name: string;
  start_date: string;
  end_date: string;
}

export interface UseAccountingPeriodCloseWorkflowParams {
  periods: RecordRow[];
  load: (quiet?: boolean) => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
}

export interface UseAccountingPeriodCloseWorkflowResult {
  periodId: string;
  setPeriodId: Dispatch<SetStateAction<string>>;
  form: AccountingPeriodFormState;
  setForm: Dispatch<SetStateAction<AccountingPeriodFormState>>;
  busy: string;
  notice: string;
  createPeriod: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  closePeriod: (selected: RecordRow | undefined) => Promise<void>;
  reopenPeriod: (selected: RecordRow | undefined) => Promise<void>;
}

export function useAccountingPeriodCloseWorkflow({
  periods,
  load,
  setError,
}: UseAccountingPeriodCloseWorkflowParams): UseAccountingPeriodCloseWorkflowResult {
  const [periodId, setPeriodId] = useState('');
  const [form, setForm] = useState<AccountingPeriodFormState>(() => ({ name: `${today().slice(0, 7)}`, start_date: monthStart(), end_date: monthEnd() }));
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setPeriodId((id) => id && periods.some((row) => row.id === id) ? id : periods.find((row) => row.status === 'open')?.id || periods[0]?.id || '');
  }, [periods]);

  async function run(key: string, operation: () => Promise<void>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); setNotice(success); await load(true); }
    catch (reason) { setError((reason as { message?: string })?.message || uiText('Không cập nhật được kỳ kế toán.')); await load(true); }
    finally { setBusy(''); }
  }

  async function createPeriod(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('period:create', async () => {
      await api(dataPath('accounting.period'), { method: 'POST', body: form });
      setForm((current) => ({ ...current, name: `${today().slice(0, 7)}`, start_date: monthStart(), end_date: monthEnd() }));
    }, uiText('Đã tạo kỳ kế toán. Hệ thống sẽ chặn kỳ bị chồng và bảo vệ ngày sau khi có bút toán.'));
  }

  async function closePeriod(selected: RecordRow | undefined): Promise<void> {
    if (!selected) return;
    await run(`${selected.id}:closed`, () => api(dataPath('accounting.period', selected.id, 'closed'), { method: 'POST' }), uiText('Đã khóa kỳ. Hệ thống không cho ghi sổ hoặc sửa bút toán trong khoảng ngày này.'));
  }

  async function reopenPeriod(selected: RecordRow | undefined): Promise<void> {
    if (!selected || !await confirmDialog({ title: uiText('Mở lại kỳ'), message: `${selected.name}? ${uiText('Việc này cho phép ghi nhận lại bút toán trong kỳ.')}`, danger: true, confirmLabel: uiText('Mở lại kỳ') })) return;
    await run(`${selected.id}:reopened`, () => api(dataPath('accounting.period', selected.id, 'reopened'), { method: 'POST' }), uiText('Đã mở lại kỳ kế toán.'));
  }

  return { periodId, setPeriodId, form, setForm, busy, notice, createPeriod, closePeriod, reopenPeriod };
}
