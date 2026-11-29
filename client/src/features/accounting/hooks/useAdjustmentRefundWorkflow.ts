import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useRef, useState } from 'react';
import { api, session, tenantPath } from '../../../lib/api.ts';
import { localDate } from '../../../lib/dates.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import { uiText } from '../../../lib/i18n.ts';
import { can } from '../../../lib/state.ts';
import type { RecordRow } from '../../../types/erp.ts';

export interface AdjustmentRefundRow extends RecordRow {
  kind: 'credit_note' | 'debit_note';
  title: string;
  sourceDoc: RecordRow | undefined;
  docKind: 'invoice' | 'bill';
  party: string | undefined;
  refundRef: 'refund_credit_note' | 'refund_debit_note';
  docRef: 'invoice' | 'bill';
  alreadyRefunded: string;
  refundable: string;
}

export interface AdjustmentRefundFormState {
  amount: string;
  method: string;
  paymentDate: string;
}

export interface UseAdjustmentRefundWorkflowParams {
  rows: AdjustmentRefundRow[];
  load: () => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
}

export interface UseAdjustmentRefundWorkflowResult {
  selected: string;
  setSelected: Dispatch<SetStateAction<string>>;
  active: AdjustmentRefundRow | undefined;
  form: AdjustmentRefundFormState;
  setForm: Dispatch<SetStateAction<AdjustmentRefundFormState>>;
  busy: boolean;
  notice: string;
  selectForRefund: (row: AdjustmentRefundRow) => void;
  submit: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}

const today = localDate;
const storageKey = `osp.adjustment-refund-requests:${session.current()?.tenantId || 'tenant'}`;
const readRequests = (): Record<string, string> => {
  try { return JSON.parse(sessionStorage.getItem(storageKey) || '{}') as Record<string, string>; }
  catch { return {}; }
};

export function useAdjustmentRefundWorkflow({
  rows,
  load,
  setError,
}: UseAdjustmentRefundWorkflowParams): UseAdjustmentRefundWorkflowResult {
  const [selected, setSelected] = useState('');
  const [form, setForm] = useState<AdjustmentRefundFormState>({ amount: '', method: 'bank', paymentDate: today() });
  const [requestIds, setRequestIds] = useState<Record<string, string>>(readRequests);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const mounted = useRef(false);
  const active = rows.find((row) => row.id === selected);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  function selectForRefund(row: AdjustmentRefundRow): void {
    setSelected(row.id);
    setForm((current) => ({ ...current, amount: row.refundable }));
    setNotice('');
  }

  async function submit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (busy || !can('accounting.payment.create') || !active
      || compareDecimals(form.amount || 0, 0) <= 0
      || compareDecimals(form.amount, active.refundable) > 0) return;

    const row = active;
    setBusy(true);
    setError('');
    setNotice('');
    const requestId = requestIds[row.id] || crypto.randomUUID();
    const pendingRequests = { ...requestIds, [row.id]: requestId };
    setRequestIds(pendingRequests);
    try { sessionStorage.setItem(storageKey, JSON.stringify(pendingRequests)); }
    catch { /* still safe for retries within this session */ }

    try {
      const payment = await api<{ id?: string }>(tenantPath('/accounting/adjustment-refunds'), {
        method: 'POST',
        body: {
          kind: row.kind,
          adjustmentId: row.id,
          amount: String(form.amount),
          method: form.method,
          paymentDate: form.paymentDate,
          requestId,
        },
      });
      if (!mounted.current) return;
      setNotice(uiText('Đã ghi nhận payment hoàn tiền{payment} và tạo bút toán kế toán.')
        .replace('{payment}', payment?.id ? ` ${String(payment.id).slice(0, 8)}` : ''));
      setRequestIds((current) => {
        const next = { ...current };
        delete next[row.id];
        try { sessionStorage.setItem(storageKey, JSON.stringify(next)); }
        catch { /* optional retry storage */ }
        return next;
      });
      setForm((current) => ({ ...current, amount: '' }));
      await load();
    } catch (reason) {
      if (mounted.current) setError((reason as { message?: string })?.message || uiText('Không tạo được payment hoàn tiền. Có thể gửi lại an toàn.'));
    } finally {
      if (mounted.current) setBusy(false);
    }
  }

  return {
    selected, setSelected, active, form, setForm, busy, notice,
    selectForRefund, submit,
  };
}
