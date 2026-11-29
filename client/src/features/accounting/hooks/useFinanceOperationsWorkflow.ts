import { type Dispatch, type FormEvent, type SetStateAction, useEffect, useState } from 'react';
import { addCalendarMonths, localDate } from '../../../lib/dates.ts';
import { api, dataPath } from '../../../lib/api.ts';
import { statusLabel, uiText } from '../../../lib/i18n.ts';
import type { RecordRow } from '../../../types/erp.ts';
import type { LoanFormState } from '../workbenches/LoanRepaymentPanel.tsx';

const today = localDate;
const defaultFirstDueDate = (): string => addCalendarMonths(today(), 1);
const action = async (entity: string, row: RecordRow, next: string): Promise<unknown> =>
  api(dataPath(entity, row.id, next), { method: 'POST' });

export interface UseFinanceOperationsWorkflowParams {
  parties: Map<string, RecordRow>;
  load: () => Promise<void>;
}

export interface UseFinanceOperationsWorkflowResult {
  today: () => string;
  busy: boolean;
  error: string;
  notice: string;
  refresh: () => void;
  repaymentMethods: Record<string, string>;
  setRepaymentMethods: Dispatch<SetStateAction<Record<string, string>>>;
  loanForm: LoanFormState;
  setLoanForm: Dispatch<SetStateAction<LoanFormState>>;
  createLoan: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  loanAction: (loan: RecordRow, next: string) => Promise<void>;
  repaymentAction: (row: RecordRow, next: string) => Promise<void>;
  run: (operation: () => Promise<unknown>, fallback: string) => Promise<void>;
}

export function useFinanceOperationsWorkflow({
  parties,
  load,
}: UseFinanceOperationsWorkflowParams): UseFinanceOperationsWorkflowResult {
  const [repaymentMethods, setRepaymentMethods] = useState<Record<string, string>>({});
  const [loanForm, setLoanForm] = useState<LoanFormState>({ party: '', principal: '', rate: '', term_months: '12', first_due_date: defaultFirstDueDate(), method: 'bank' });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setLoanForm((current) => ({ ...current, party: current.party || [...parties.keys()][0] || '' }));
  }, [parties]);

  async function run(operation: () => Promise<unknown>, fallback: string): Promise<void> {
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await operation();
      if (typeof result === 'string') setNotice(result);
      await load();
    } catch (reason) {
      setError((reason as { message?: string })?.message || fallback);
    } finally {
      setBusy(false);
    }
  }
  async function createLoan(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run(async () => {
      await api(dataPath('lending.loan'), { method: 'POST', body: { ...loanForm, principal: String(loanForm.principal), rate: String(loanForm.rate), term_months: Number(loanForm.term_months), status: 'applied' } });
      setLoanForm((current) => ({ ...current, principal: '', rate: '' }));
      setNotice(uiText('Đã tiếp nhận hồ sơ vay ở trạng thái chờ thẩm định.'));
    }, uiText('Không thể tiếp nhận hồ sơ vay.'));
  }
  async function loanAction(loan: RecordRow, next: string): Promise<void> {
    await run(async () => {
      await action('lending.loan', loan, next);
      setNotice(next === 'disbursed' ? uiText('Đã giải ngân; hệ thống tạo lịch trả nợ và bút toán giải ngân.') : `${uiText('Đã cập nhật khoản vay')}: ${statusLabel(next)}.`);
    }, uiText('Không thể cập nhật khoản vay.'));
  }
  async function repaymentAction(row: RecordRow, next: string): Promise<void> {
    await run(async () => {
      const method = repaymentMethods[row.id] || row.method;
      if (next === 'paid' && !['cash', 'bank'].includes(method)) throw new Error(uiText('Chọn phương thức thu tiền trước khi ghi nhận thanh toán.'));
      if (next === 'paid' && row.method !== method) await api(dataPath('lending.repayment', row.id), { method: 'PATCH', body: { method } });
      await action('lending.repayment', row, next);
      setNotice(next === 'paid' ? uiText('Đã ghi nhận thu kỳ trả nợ và hạch toán.') : uiText('Đã chuyển kỳ trả nợ sang quá hạn.'));
    }, uiText('Không thể cập nhật kỳ trả nợ.'));
  }
  const refresh = (): void => { setError(''); void load(); };

  return {
    today, busy, error, notice, refresh,
    repaymentMethods, setRepaymentMethods, loanForm, setLoanForm,
    createLoan, loanAction, repaymentAction, run,
  };
}
