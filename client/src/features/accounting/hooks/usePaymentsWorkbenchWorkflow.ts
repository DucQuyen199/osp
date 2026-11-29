import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { textDialog } from '../../../lib/feedback.ts';
import { uiText } from '../../../lib/i18n.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import type { RecordRow } from '../../../types/erp.ts';

export interface PaymentTransactionFormState {
  provider: string;
  method: string;
  party: string;
  amount: string;
  invoice: string;
  bill: string;
  reference: string;
}

export interface PaymentRefundFormState {
  payment_txn: string;
  amount: string;
  reference: string;
}

export interface UsePaymentsWorkbenchWorkflowParams {
  parties: Map<string, RecordRow>;
  load: (quiet?: boolean) => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
}

export interface UsePaymentsWorkbenchWorkflowResult {
  form: PaymentTransactionFormState;
  setForm: Dispatch<SetStateAction<PaymentTransactionFormState>>;
  refundForm: PaymentRefundFormState;
  setRefundForm: Dispatch<SetStateAction<PaymentRefundFormState>>;
  busy: string;
  notice: string;
  createTransaction: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  recordOutcome: (transaction: RecordRow, action: 'succeeded' | 'failed') => Promise<void>;
  createRefund: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  recordRefund: (refund: RecordRow, action: 'succeeded' | 'failed') => Promise<void>;
}

const emptyRefundForm = (): PaymentRefundFormState => ({ payment_txn: '', amount: '', reference: '' });

export function usePaymentsWorkbenchWorkflow({
  parties,
  load,
  setError,
}: UsePaymentsWorkbenchWorkflowParams): UsePaymentsWorkbenchWorkflowResult {
  const [form, setForm] = useState<PaymentTransactionFormState>({
    provider: 'bank', method: 'transfer', party: '', amount: '', invoice: '', bill: '', reference: '',
  });
  const [refundForm, setRefundForm] = useState<PaymentRefundFormState>(emptyRefundForm);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setForm((current) => ({ ...current, party: current.party && parties.has(current.party) ? current.party : [...parties.keys()][0] || '' }));
  }, [parties]);

  async function run(key: string, operation: () => Promise<void>, message: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); await load(true); setNotice(message); }
    catch (reason) { setError((reason as { message?: string })?.message || uiText('Thao tác không thành công.')); }
    finally { setBusy(''); }
  }

  async function createTransaction(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (compareDecimals(form.amount || 0, 0) <= 0 || !form.party || Boolean(form.invoice) === Boolean(form.bill)) {
      setError(uiText('Chọn đúng một hóa đơn bán hoặc hóa đơn mua và nhập số tiền hợp lệ.'));
      return;
    }
    const payload: Record<string, unknown> = {
      provider: form.provider, method: form.method, party: form.party, amount: String(form.amount),
      ...(form.invoice ? { invoice: form.invoice } : { bill: form.bill }),
      ...(form.reference.trim() ? { reference: form.reference.trim() } : {}),
    };
    await run('transaction:create', async () => {
      await api(dataPath('payments.payment_txn'), { method: 'POST', body: payload });
      setForm((current) => ({ ...current, amount: '', reference: '', invoice: '', bill: '' }));
    }, uiText('Đã tạo giao dịch chờ kết quả nhà cung cấp.'));
  }

  async function recordOutcome(transaction: RecordRow, action: 'succeeded' | 'failed'): Promise<void> {
    const reference = await textDialog({
      title: uiText(action === 'succeeded' ? 'Ghi nhận thanh toán thành công' : 'Ghi nhận giao dịch thất bại'),
      message: '',
      label: uiText(action === 'succeeded' ? 'Mã giao dịch nhà cung cấp trả về' : 'Mã tham chiếu (nếu đã có)'),
      initialValue: transaction.reference || '', minLength: 0, maxLength: 500, confirmLabel: uiText('Lưu'),
    });
    if (reference === null) return;
    await run(`${transaction.id}:${action}`, async () => {
      const normalizedReference = reference.trim();
      const changed = normalizedReference !== (transaction.reference || '');
      await api(dataPath('payments.payment_txn', transaction.id, action), {
        method: 'POST', ...(changed ? { body: { reference: normalizedReference } } : {}),
      });
    }, uiText(action === 'succeeded' ? 'Đã ghi nhận thanh toán thành công và cập nhật công nợ.' : 'Đã ghi nhận giao dịch thất bại.'));
  }

  async function createRefund(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!refundForm.payment_txn || compareDecimals(refundForm.amount || 0, 0) <= 0) return;
    await run('refund:create', async () => {
      await api(dataPath('payments.payment_refund'), {
        method: 'POST',
        body: {
          payment_txn: refundForm.payment_txn,
          amount: String(refundForm.amount),
          ...(refundForm.reference.trim() ? { reference: refundForm.reference.trim() } : {}),
        },
      });
      setRefundForm(emptyRefundForm());
    }, uiText('Đã tạo hồ sơ hoàn tiền chờ xử lý.'));
  }

  async function recordRefund(refund: RecordRow, action: 'succeeded' | 'failed'): Promise<void> {
    const reference = await textDialog({
      title: uiText(action === 'succeeded' ? 'Ghi nhận hoàn tiền thành công' : 'Ghi nhận hoàn tiền thất bại'),
      message: '',
      label: uiText(action === 'succeeded' ? 'Mã hoàn tiền nhà cung cấp trả về' : 'Ghi chú hoặc mã tham chiếu (nếu có)'),
      initialValue: refund.reference || '', minLength: 0, maxLength: 500, confirmLabel: uiText('Lưu'),
    });
    if (reference === null) return;
    await run(`${refund.id}:${action}`, async () => {
      const normalizedReference = reference.trim();
      const changed = normalizedReference !== (refund.reference || '');
      await api(dataPath('payments.payment_refund', refund.id, action), {
        method: 'POST', ...(changed ? { body: { reference: normalizedReference } } : {}),
      });
    }, uiText(action === 'succeeded' ? 'Đã ghi nhận hoàn tiền; sổ kế toán được cập nhật.' : 'Đã ghi nhận hoàn tiền thất bại.'));
  }

  return { form, setForm, refundForm, setRefundForm, busy, notice, createTransaction, recordOutcome, createRefund, recordRefund };
}
