import { type FormEvent, useCallback, useEffect, useState } from 'react';
import { api, dataPath, tenantPath } from '../../../lib/api.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import { app, can, loadAllResponse, loadIndependentData } from '../../../lib/state.ts';
import type { DecimalLike, ListResponse, RecordRow, TranslateFn, UserInfo } from '../../../types/erp.ts';

export const approvalTargets = [
  'purchasing.purchase_order', 'purchasing.supplier_invoice', 'purchasing.purchase_requisition',
  'payroll.payroll_run', 'inventory.stock_count', 'sales.sales_return', 'purchasing.purchase_return',
  'expense.expense_claim', 'hrm.leave_request', 'accounting.settlement_batch', 'accounting.journal_entry', 'contract.amendment',
  'consolidation.elimination_journal', 'manufacturing.conditional_acceptance',
];

export interface ApprovalRuleFormState {
  name: string;
  entity: string;
  min_amount: string;
  variance_tolerance: string;
  roles: string[];
  users: string[];
}

export const blankApprovalRule: ApprovalRuleFormState = {
  name: '',
  entity: approvalTargets[0],
  min_amount: '',
  variance_tolerance: '',
  roles: [],
  users: [],
};

const requestRows = (response: ListResponse<RecordRow> | null | undefined): RecordRow[] =>
  Array.isArray(response?.items) ? response.items : [];
const decimalInput = (value: DecimalLike | null | undefined): string =>
  String(value ?? '').trim().replace(/^([+-]?)\./, (_, sign: string) => `${sign}0.`);
const emptyList = (): ListResponse<RecordRow> => ({ items: [] });
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function ruleApprovers(value: unknown): { roles: string[]; users: string[] } {
  if (Array.isArray(value)) return {
    roles: value.filter((entry): entry is string => typeof entry === 'string' && Boolean(app.meta?.roles?.[entry])),
    users: value.filter((entry): entry is string => typeof entry === 'string' && !app.meta?.roles?.[entry]),
  };
  if (!value || typeof value !== 'object') return { roles: [], users: [] };
  const record = value as { roles?: unknown; users?: unknown; userIds?: unknown };
  return {
    roles: Array.isArray(record.roles) ? record.roles.filter((entry): entry is string => typeof entry === 'string') : [],
    users: [...(Array.isArray(record.users) ? record.users : []), ...(Array.isArray(record.userIds) ? record.userIds : [])]
      .filter((entry): entry is string => typeof entry === 'string'),
  };
}

export function useApprovalWorkbenchWorkflow({ t }: { t: TranslateFn }) {
  const [requests, setRequests] = useState<RecordRow[]>([]);
  const [rules, setRules] = useState<RecordRow[]>([]);
  const [approverUsers, setApproverUsers] = useState<UserInfo[]>([]);
  const [selectedId, setSelectedId] = useState('');
  const [ruleForm, setRuleForm] = useState<ApprovalRuleFormState>(blankApprovalRule);
  const [editingRuleId, setEditingRuleId] = useState('');
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false): Promise<void> => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const canListApprovers = [
        'workflow-approval.approval_rule.read',
        'workflow-approval.approval_rule.create',
        'workflow-approval.approval_rule.update',
      ].some((permission) => can(permission));
      const { data: reads, errors } = await loadIndependentData({
        requests: can('workflow-approval.approval_request.read') ? loadAllResponse('workflow-approval.approval_request') : Promise.resolve(emptyList()),
        rules: can('workflow-approval.approval_rule.read') ? loadAllResponse('workflow-approval.approval_rule') : Promise.resolve(emptyList()),
        users: canListApprovers ? api<UserInfo[]>(tenantPath('/approvals/approvers')) : Promise.resolve<UserInfo[]>([]),
      }, { requests: emptyList(), rules: emptyList(), users: [] });
      const nextRequests = requestRows(reads.requests).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      if (isLatest()) {
        setRequests(nextRequests);
        setRules(requestRows(reads.rules));
        setApproverUsers(Array.isArray(reads.users) ? reads.users : []);
        setSelectedId((id) => nextRequests.some((row) => row.id === id) ? id : nextRequests.find((row) => row.status === 'pending')?.id || nextRequests[0]?.id || '');
        if (errors.length) setError(errors.map((reason) => errorMessage(reason, t('Không tải được hàng chờ phê duyệt.'))).join(' · '));
      }
    } catch (reason) {
      if (isLatest()) setError(errorMessage(reason, t('Không tải được hàng chờ phê duyệt.')));
    } finally { if (isLatest()) setLoading(false); }
  }, [latestRequest, t]);

  useEffect(() => { load(); }, [load]);

  async function run(key: string, operation: () => Promise<void>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); await load(true); if (success) setNotice(success); }
    catch (reason) { setError(errorMessage(reason, t('Thao tác không thành công.'))); await load(true); }
    finally { setBusy(''); }
  }

  async function decide(request: RecordRow, action: 'approved' | 'rejected'): Promise<void> {
    const message = action === 'approved'
      ? t('Đã duyệt; hồ sơ nghiệp vụ được chuyển trạng thái tự động.')
      : t('Đã từ chối; hồ sơ nghiệp vụ được cập nhật theo luồng từ chối.');
    await run(`${request.id}:${action}`, () => api(dataPath('workflow-approval.approval_request', request.id, action), { method: 'POST' }), message);
  }

  function editRule(rule: RecordRow): void {
    const approvers = ruleApprovers(rule.approvers);
    setEditingRuleId(rule.id);
    setRuleForm({
      name: String(rule.name || ''),
      entity: String(rule.entity || approvalTargets[0]),
      min_amount: rule.min_amount == null ? '' : String(rule.min_amount),
      variance_tolerance: rule.variance_tolerance == null ? '' : String(rule.variance_tolerance),
      roles: approvers.roles,
      users: approvers.users,
    });
  }
  function resetRule(): void { setEditingRuleId(''); setRuleForm(blankApprovalRule); }

  async function saveRule(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload = {
      name: ruleForm.name.trim(), entity: ruleForm.entity,
      min_amount: ruleForm.min_amount.trim() === '' ? null : decimalInput(ruleForm.min_amount),
      ...(ruleForm.entity === 'purchasing.supplier_invoice' && ruleForm.variance_tolerance.trim() !== '' ? { variance_tolerance: decimalInput(ruleForm.variance_tolerance) } : {}),
      approvers: { roles: ruleForm.roles, ...(ruleForm.users.length ? { users: ruleForm.users } : {}) },
    };
    const qname = 'workflow-approval.approval_rule';
    await run('rule:save', async () => {
      if (editingRuleId) await api(dataPath(qname, editingRuleId), { method: 'PATCH', body: payload });
      else await api(dataPath(qname), { method: 'POST', body: payload });
      resetRule();
    }, editingRuleId ? t('Đã cập nhật quy tắc phê duyệt.') : t('Đã tạo quy tắc phê duyệt.'));
  }

  return {
    requests, rules, approverUsers, selectedId, setSelectedId,
    ruleForm, setRuleForm, editingRuleId, busy, loading, error, notice,
    load, decide, editRule, resetRule, saveRule,
  };
}
