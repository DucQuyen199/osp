import { type Dispatch, type FormEvent, type SetStateAction, useCallback, useEffect, useMemo, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { addDecimals, compareDecimals } from '../../../lib/decimal.ts';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs, app } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';

export interface ExpenseLineDraft {
  rowId: string;
  description: string;
  amount: string;
  account_code: string;
}

export interface ExpenseFormState {
  employee: string;
  payment_date: string;
  payment_method: string;
  note: string;
}

export interface ExpenseStats {
  draft: number;
  pending: number;
  approved: number;
  paid: number;
}

export type ExpenseClaimVerb = 'submitted' | 'approved' | 'rejected' | 'paid';

export interface UseExpenseWorkbenchWorkflowResult {
  claims: RecordRow[];
  employees: Map<string, RecordRow>;
  accounts: RecordRow[];
  loading: boolean;
  error: string;
  notice: string;
  busy: string;
  selected: RecordRow | undefined;
  selectedId: string;
  setSelectedId: Dispatch<SetStateAction<string>>;
  form: ExpenseFormState;
  setForm: Dispatch<SetStateAction<ExpenseFormState>>;
  lines: ExpenseLineDraft[];
  addLine: () => void;
  removeLine: (index: number) => void;
  updateLine: (index: number, field: keyof Omit<ExpenseLineDraft, 'rowId'>, value: string) => void;
  total: string;
  stats: ExpenseStats;
  workflowApproval: boolean;
  load: (quiet?: boolean) => Promise<void>;
  createClaim: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  claimAction: (row: RecordRow, verb: ExpenseClaimVerb) => Promise<void>;
  requestFor: (row: RecordRow) => RecordRow | undefined;
  paymentFor: (row: RecordRow) => RecordRow | undefined;
}

const itemsOf = <T,>(response: ListResponse<T> | null | undefined): T[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const action = (entity: string, row: RecordRow, verb: string): Promise<unknown> =>
  api(dataPath(entity, row.id, verb), { method: 'POST' });
const blankExpenseLine = (account_code = ''): ExpenseLineDraft => ({
  rowId: crypto.randomUUID(), description: '', amount: '', account_code,
});

export function useExpenseWorkbenchWorkflow(): UseExpenseWorkbenchWorkflowResult {
  const [claims, setClaims] = useState<RecordRow[]>([]);
  const [employees, setEmployees] = useState<Map<string, RecordRow>>(new Map());
  const [accounts, setAccounts] = useState<RecordRow[]>([]);
  const [payments, setPayments] = useState<RecordRow[]>([]);
  const [approvalRequests, setApprovalRequests] = useState<RecordRow[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState<ExpenseFormState>({ employee: '', payment_date: '', payment_method: 'bank', note: '' });
  const [lines, setLines] = useState<ExpenseLineDraft[]>(() => [blankExpenseLine()]);
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const workflowApproval = app.meta?.modules?.some((module) => module.id === 'workflow-approval') || false;
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        claims: can('expense.expense_claim.read') ? loadAllResponse('expense.expense_claim') : Promise.resolve(emptyResponse()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
        accounts: can('accounting.account.read') ? loadRefs('accounting.account') : Promise.resolve(emptyMap()),
        payments: can('accounting.payment.read') ? loadAllResponse('accounting.payment') : Promise.resolve(emptyResponse()),
        approvalRequests: workflowApproval && can('workflow-approval.approval_request.read') ? loadAllResponse('workflow-approval.approval_request') : Promise.resolve(emptyResponse()),
      }, {
        claims: emptyResponse(), employees: emptyMap(), accounts: emptyMap(), payments: emptyResponse(), approvalRequests: emptyResponse(),
      });
      const claimRows = itemsOf(reads.claims).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      const expenseAccounts = [...reads.accounts.values()].filter((row) => row.kind === 'expense').sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')));
      if (isLatest()) {
        setClaims(claimRows); setEmployees(reads.employees); setAccounts(expenseAccounts); setPayments(itemsOf(reads.payments)); setApprovalRequests(itemsOf(reads.approvalRequests));
        setSelectedId((id) => claimRows.some((row) => row.id === id) ? id : claimRows[0]?.id || '');
        setForm((current) => ({ ...current, employee: current.employee || [...reads.employees.values()].find((row) => row.status === 'active')?.id || '' }));
        setLines((current) => current.map((line) => ({ ...line, account_code: line.account_code || expenseAccounts[0]?.code || '' })));
        if (errors.length) {
          setError(errors.map((reason) => (reason as { message?: string })?.message || uiText('Không tải được đề nghị chi phí.')).join(' · '));
        }
      }
    } catch (reason) { if (isLatest()) setError((reason as { message?: string })?.message || uiText('Không tải được đề nghị chi phí.')); }
    finally { if (isLatest()) setLoading(false); }
  }, [workflowApproval, latestRequest]);

  useEffect(() => { void load(); }, [load]);

  const selected = claims.find((row) => row.id === selectedId);
  const stats: ExpenseStats = useMemo(() => ({
    draft: claims.filter((row) => ['draft', 'rejected'].includes(row.status || '')).length,
    pending: claims.filter((row) => row.status === 'submitted').length,
    approved: claims.filter((row) => row.status === 'approved').length,
    paid: claims.filter((row) => row.status === 'paid').length,
  }), [claims]);
  const total = addDecimals(lines.map((line) => line.amount || 0));

  async function run(key: string, operation: () => Promise<unknown>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); setNotice(success); await load(true); }
    catch (reason) { setError((reason as { message?: string })?.message || uiText('Thao tác không thành công.')); await load(true); }
    finally { setBusy(''); }
  }

  async function createClaim(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const claimItems = lines
      .filter((line) => line.account_code && compareDecimals(line.amount || 0, 0) > 0)
      .map((line) => ({ description: line.description.trim() || undefined, amount: String(line.amount), account_code: line.account_code }));
    if (!claimItems.length) { setError(uiText('Thêm ít nhất một khoản chi hợp lệ.')); return; }
    await run('claim:create', async () => {
      const claim = await api<RecordRow>(dataPath('expense.expense_claim'), { method: 'POST', body: { ...form, items: claimItems, note: form.note.trim() || undefined } });
      await action('expense.expense_claim', claim, 'submitted'); setSelectedId(claim.id);
      setForm((current) => ({ ...current, payment_date: '', note: '' })); setLines([blankExpenseLine(accounts[0]?.code || '')]);
    }, uiText('Đã gửi đề nghị chi. Tổng tiền được tính từ các khoản chi; tài khoản và nhân viên được kiểm tra trước khi phê duyệt.'));
  }

  async function claimAction(row: RecordRow, verb: ExpenseClaimVerb): Promise<void> {
    const messages: Record<ExpenseClaimVerb, string> = {
      submitted: 'Đã gửi lại đề nghị chi.',
      approved: 'Đã duyệt; kế toán đã ghi bút toán chi phí và công nợ nhân viên.',
      rejected: 'Đã từ chối đề nghị chi.',
      paid: 'Đã ghi nhận hoàn ứng/thanh toán và tạo payment kế toán.',
    };
    await run(`${row.id}:${verb}`, () => action('expense.expense_claim', row, verb), uiText(messages[verb]));
  }

  const requestFor = (row: RecordRow): RecordRow | undefined =>
    approvalRequests.find((request) => request.entity === 'expense.expense_claim' && request.record_id === row.id);
  const paymentFor = (row: RecordRow): RecordRow | undefined =>
    payments.find((payment) => payment.source === 'expense_claim' && payment.source_id === row.id);
  const updateLine = (index: number, field: keyof Omit<ExpenseLineDraft, 'rowId'>, value: string): void =>
    setLines((current) => current.map((line, i) => i === index ? { ...line, [field]: value } : line));
  const addLine = (): void => setLines((current) => [...current, blankExpenseLine(accounts[0]?.code || '')]);
  const removeLine = (index: number): void => setLines((current) => current.filter((_, i) => i !== index));

  return {
    claims, employees, accounts, loading, error, notice, busy, selected, selectedId, setSelectedId,
    form, setForm, lines, addLine, removeLine, updateLine, total, stats, workflowApproval,
    load, createClaim, claimAction, requestFor, paymentFor,
  };
}
