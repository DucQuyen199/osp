import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.js';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.js';
import { useLatestRequest } from '../../../lib/useLatestRequest.js';
import payrollEnglish from '../payroll.en.js';

const t = (text) => uiTextWith(text, payrollEnglish);
const itemsOf = (response) => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = () => ({ items: [] });
const emptyMap = () => new Map();
const emptyData = () => ({
  runs: [], payslips: [], employees: new Map(), approvalRequests: [], taxDeductions: [], taxPolicies: [],
});

/** Loads payroll runs, payslips, tax policies, deductions, approvals, and employees independently. */
export function usePayrollWorkbenchData(workflowApproval) {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        runs: can('payroll.payroll_run.read') ? loadAllResponse('payroll.payroll_run') : Promise.resolve(emptyResponse()),
        payslips: can('payroll.payslip.read') ? loadAllResponse('payroll.payslip') : Promise.resolve(emptyResponse()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
        approvalRequests: workflowApproval && can('workflow-approval.approval_request.read') ? loadAllResponse('workflow-approval.approval_request') : Promise.resolve(emptyResponse()),
        taxDeductions: can('payroll.tax_deduction.read') ? loadAllResponse('payroll.tax_deduction') : Promise.resolve(emptyResponse()),
        taxPolicies: can('payroll.tax_policy.read') ? loadAllResponse('payroll.tax_policy') : Promise.resolve(emptyResponse()),
      }, {
        runs: emptyResponse(), payslips: emptyResponse(), employees: emptyMap(),
        approvalRequests: emptyResponse(), taxDeductions: emptyResponse(), taxPolicies: emptyResponse(),
      });
      if (!isLatest()) return;
      const runs = itemsOf(reads.runs).sort((a, b) => String(b.period || '').localeCompare(String(a.period || '')) || String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setData({
        runs,
        payslips: itemsOf(reads.payslips),
        employees: reads.employees,
        approvalRequests: itemsOf(reads.approvalRequests),
        taxDeductions: itemsOf(reads.taxDeductions),
        taxPolicies: itemsOf(reads.taxPolicies),
      });
      if (errors.length) setError(errors.map((reason) => t(reason?.message || 'Không tải được bảng lương.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t(reason.message || 'Không tải được bảng lương.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [workflowApproval, latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
