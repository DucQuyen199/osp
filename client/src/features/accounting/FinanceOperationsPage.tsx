import { useMemo } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { fmtDate, statusLabel, fmtNumber, uiText } from '../../lib/i18n.ts';
import { can, recordLabel } from '../../lib/state.ts';
import type { DecimalLike, RecordRow } from '../../types/erp.ts';
import { useFinanceOperationsData } from './hooks/useFinanceOperationsData.ts';
import { useFinanceOperationsWorkflow } from './hooks/useFinanceOperationsWorkflow.ts';
import { useInsuranceWorkflow } from './hooks/useInsuranceWorkflow.ts';
import LoanRepaymentPanel from './workbenches/LoanRepaymentPanel.tsx';
import InsurancePolicyPanel from './workbenches/InsurancePolicyPanel.tsx';
import InsuranceClaimsPanel from './workbenches/InsuranceClaimsPanel.tsx';

const money = (value: DecimalLike | null | undefined): string => fmtNumber(String(value || 0), { maximumFractionDigits: 2 });

export default function FinanceOperationsPage() {
  useDocumentTitle(`${uiText('Điều hành cho vay và bảo hiểm')} · OSP Suite`);
  const { parties, accounts, loans, repayments, policies, claims, invoices, loading, loadError, load } = useFinanceOperationsData();
  const workflow = useFinanceOperationsWorkflow({ parties, load });
  const insurance = useInsuranceWorkflow({ parties, accounts, policies, claims, run: workflow.run });
  const {
    today, busy, error, notice, refresh,
    repaymentMethods, setRepaymentMethods, loanForm, setLoanForm,
    createLoan, loanAction, repaymentAction,
  } = workflow;
  const {
    policyForm, setPolicyForm, claimForm, setClaimForm, eligiblePolicies,
    claimPay, setClaimPay, policyCancellationReasons, setPolicyCancellationReasons,
    claimApprovalAmounts, setClaimApprovalAmounts, claimRejectionReasons, setClaimRejectionReasons,
    createPolicy, createClaim, payClaim, claimAction, policyAction,
  } = insurance;
  const invoiceByPolicy = useMemo(() => new Map<string, RecordRow>(invoices.filter((item) => item.source === 'policy').map((item) => [item.source_id, item])), [invoices]);
  const repaymentsByLoan = useMemo(() => {
    const map = new Map<string, RecordRow[]>();
    for (const repayment of repayments) map.set(repayment.loan, [...(map.get(repayment.loan) || []), repayment]);
    for (const rows of map.values()) rows.sort((a, b) => Number(a.installment_no) - Number(b.installment_no));
    return map;
  }, [repayments]);
  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Điều hành cho vay và bảo hiểm')}</h1><p className="sub">{uiText('Theo dõi hồ sơ qua các bước tiếp nhận, thẩm định, giải ngân hoặc chi trả và thu nợ.')}</p></div><button className="btn btn-secondary" type="button" disabled={loading || busy} onClick={refresh}>{uiText('Làm mới')}</button></div>
    {(error || loadError) && <div className="alert danger" role="alert">{uiText(error || loadError)}</div>}{notice && <div className="alert success" role="status">{uiText(notice)}</div>}
    <LoanRepaymentPanel {...{ can, loans, loading, uiText, loanForm, setLoanForm, parties, recordLabel, createLoan, busy, repaymentsByLoan, statusLabel, today, loanAction, repaymentMethods, setRepaymentMethods, repaymentAction, money }} />
    <InsurancePolicyPanel {...{ can, policies, loading, uiText, policyForm, setPolicyForm, parties, createPolicy, busy, recordLabel, invoiceByPolicy, fmtDate, statusLabel, policyCancellationReasons, setPolicyCancellationReasons, policyAction, money }} />
    <InsuranceClaimsPanel {...{ can, claims, loading, uiText, claimForm, setClaimForm, eligiblePolicies, today, createClaim, policies, parties, money, claimPay, setClaimPay, claimApprovalAmounts, setClaimApprovalAmounts, claimAction, claimRejectionReasons, setClaimRejectionReasons, busy, payClaim, accounts, fmtDate, statusLabel }} />
  </div>;
}
