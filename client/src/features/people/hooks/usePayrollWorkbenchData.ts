import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import payrollEnglish from '../payroll.en.ts';

interface PayrollDataset {
  runs: RecordRow[];
  payslips: RecordRow[];
  employees: Map<string, RecordRow>;
  approvalRequests: RecordRow[];
  taxDeductions: RecordRow[];
  taxPolicies: RecordRow[];
}

export interface PayrollWorkbenchData extends PayrollDataset {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

const t = (text: string): string => uiTextWith(text, payrollEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): PayrollDataset => ({
  runs: [], payslips: [], employees: new Map(), approvalRequests: [], taxDeductions: [], taxPolicies: [],
});

/** Loads payroll runs, payslips, tax policies, deductions, approvals, and employees independently. */
export function usePayrollWorkbenchData(workflowApproval: boolean): PayrollWorkbenchData {
  const [data, setData] = useState<PayrollDataset>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        runs: can('payroll.payroll_run.read') ? loadAllResponse<RecordRow>('payroll.payroll_run') : Promise.resolve(emptyResponse()),
        payslips: can('payroll.payslip.read') ? loadAllResponse<RecordRow>('payroll.payslip') : Promise.resolve(emptyResponse()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
        approvalRequests: workflowApproval && can('workflow-approval.approval_request.read') ? loadAllResponse<RecordRow>('workflow-approval.approval_request') : Promise.resolve(emptyResponse()),
        taxDeductions: can('payroll.tax_deduction.read') ? loadAllResponse<RecordRow>('payroll.tax_deduction') : Promise.resolve(emptyResponse()),
        taxPolicies: can('payroll.tax_policy.read') ? loadAllResponse<RecordRow>('payroll.tax_policy') : Promise.resolve(emptyResponse()),
      }, {
        runs: emptyResponse(), payslips: emptyResponse(), employees: emptyMap(),
        approvalRequests: emptyResponse(), taxDeductions: emptyResponse(), taxPolicies: emptyResponse(),
      });
      if (!isLatest()) return;
      const runs = [...itemsOf(reads.runs)].sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setData({
        runs,
        payslips: itemsOf(reads.payslips),
        employees: reads.employees,
        approvalRequests: itemsOf(reads.approvalRequests),
        taxDeductions: itemsOf(reads.taxDeductions),
        taxPolicies: itemsOf(reads.taxPolicies),
      });
      if (errors.length) setError(errors.map((reason) => t((reason as Error | undefined)?.message || 'Không tải được bảng lương.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t((reason as Error).message || 'Không tải được bảng lương.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [workflowApproval, latestRequest]);

  useEffect(() => { void load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
