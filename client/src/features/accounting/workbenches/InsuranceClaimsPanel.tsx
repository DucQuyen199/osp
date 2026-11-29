import type { Dispatch, FormEvent, SetStateAction } from 'react';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface ClaimFormState {
  number: string;
  policy: string;
  amount: string;
  incident_date: string;
  description: string;
}

export interface ClaimPayDraft {
  method?: string;
  expense_account?: string;
}

export interface InsuranceClaimsPanelProps {
  can: (perm: string) => boolean;
  claims: RecordRow[];
  loading: boolean;
  uiText: TranslateFn;
  claimForm: ClaimFormState;
  setClaimForm: Dispatch<SetStateAction<ClaimFormState>>;
  eligiblePolicies: RecordRow[];
  today: () => string;
  createClaim: (event: FormEvent<HTMLFormElement>) => void;
  policies: RecordRow[];
  parties: Map<string, RecordRow>;
  money: (value: DecimalLike | null | undefined) => string;
  claimPay: Record<string, ClaimPayDraft>;
  setClaimPay: Dispatch<SetStateAction<Record<string, ClaimPayDraft>>>;
  claimApprovalAmounts: Record<string, string>;
  setClaimApprovalAmounts: Dispatch<SetStateAction<Record<string, string>>>;
  claimAction: (claim: RecordRow, next: 'approved' | 'rejected') => void;
  claimRejectionReasons: Record<string, string>;
  setClaimRejectionReasons: Dispatch<SetStateAction<Record<string, string>>>;
  busy: boolean;
  payClaim: (claim: RecordRow) => void;
  accounts: RecordRow[];
  fmtDate: (s?: string | null) => string;
  statusLabel: (v: string) => string;
}

export default function InsuranceClaimsPanel({
  can,
  claims,
  loading,
  uiText,
  claimForm,
  setClaimForm,
  eligiblePolicies,
  today,
  createClaim,
  policies,
  parties,
  money,
  claimPay,
  setClaimPay,
  claimApprovalAmounts,
  setClaimApprovalAmounts,
  claimAction,
  claimRejectionReasons,
  setClaimRejectionReasons,
  busy,
  payClaim,
  accounts,
  fmtDate,
  statusLabel,
}: InsuranceClaimsPanelProps) {
  return (
    <>
    {can('insurance.claim.read') && <section className="card card-pad u-mt-20" ><h2>{uiText('Hồ sơ bồi thường')}</h2>
      {can('insurance.claim.create') && <form className="form-grid" onSubmit={createClaim}>
        <label className="field"><span className="label">{uiText('Mã hồ sơ *')}</span><input className="input" required value={claimForm.number} onChange={(e) => setClaimForm((x) => ({ ...x, number: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Hợp đồng áp dụng cho sự cố *')}</span><select className="select" required value={claimForm.policy} onChange={(e) => setClaimForm((x) => ({ ...x, policy: e.target.value }))}><option value="">{uiText('Chọn hợp đồng')}</option>{eligiblePolicies.map((policy) => <option key={policy.id} value={policy.id}>{policy.number} · {parties.get(policy.party)?.name || policy.product}</option>)}</select></label>
        <label className="field"><span className="label">{uiText('Số tiền yêu cầu *')}</span><input className="input num" required type="number" min="0.01" step="any" value={claimForm.amount} onChange={(e) => setClaimForm((x) => ({ ...x, amount: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Ngày sự cố *')}</span><input className="input" required type="date" max={today()} value={claimForm.incident_date} onChange={(e) => setClaimForm((x) => ({ ...x, incident_date: e.target.value }))} /></label>
        <label className="field full"><span className="label">{uiText('Mô tả sự cố')}</span><textarea className="textarea" value={claimForm.description} onChange={(e) => setClaimForm((x) => ({ ...x, description: e.target.value }))} /></label>
        <div className="row full"><span className="grow" /><button className="btn btn-primary" disabled={busy || loading || !eligiblePolicies.length}>{uiText('Tiếp nhận hồ sơ')}</button></div>
      </form>}
      {!claims.length && !loading ? <div className="empty">{uiText('Chưa có hồ sơ bồi thường.')}</div> : <div className="table-wrap u-mt-12" ><table className="table"><thead><tr><th>{uiText('Mã hồ sơ')}</th><th>{uiText('Hợp đồng')}</th><th>{uiText('Sự cố')}</th><th>{uiText('Yêu cầu / duyệt')}</th><th>{uiText('Trạng thái')}</th><th>{uiText('Thẩm định / chi trả')}</th></tr></thead><tbody>{claims.map((claim) => {
        const policy = policies.find((item) => item.id === claim.policy); const pay = claimPay[claim.id] || {};
        const canApprove = can('insurance.claim.approved') && can('insurance.claim.update');
        const canReject = can('insurance.claim.rejected') && can('insurance.claim.update');
        const canPay = can('insurance.claim.paid') && can('insurance.claim.update');
        return <tr key={claim.id}><td>{claim.number}<div className="small muted">{claim.description}</div>{claim.status === 'rejected' && claim.rejection_reason && <div className="small">{uiText('Lý do từ chối:')} {claim.rejection_reason}</div>}</td><td>{policy?.number || uiText('Hợp đồng')}</td><td>{fmtDate(claim.incident_date)}</td><td><div>{uiText('Yêu cầu:')} {money(claim.amount)}</div>{claim.status === 'submitted' && canApprove ? <label className="field"><span className="small muted">{uiText('Số tiền duyệt')}</span><input className="input num" aria-label={uiText('Số tiền bồi thường được duyệt')} type="number" min="0.01" max={claim.amount} step="any" value={claimApprovalAmounts[claim.id] ?? claim.amount} onChange={(event) => setClaimApprovalAmounts((current) => ({ ...current, [claim.id]: event.target.value }))} /></label> : claim.approved_amount != null && <div className="small">{uiText('Duyệt:')} {money(claim.approved_amount)}</div>}</td><td>{statusLabel(claim.status || '')}</td><td className="row wrap">{claim.status === 'submitted' && canApprove && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => claimAction(claim, 'approved')}>{uiText('Duyệt')}</button>}{claim.status === 'submitted' && canReject && <><label className="field"><span className="small muted">{uiText('Lý do từ chối *')}</span><textarea className="textarea" rows={2} maxLength={1000} value={claimRejectionReasons[claim.id] || ''} onChange={(event) => setClaimRejectionReasons((current) => ({ ...current, [claim.id]: event.target.value }))} /></label><button className="btn btn-ghost btn-sm" disabled={busy || (claimRejectionReasons[claim.id] || '').trim().length < 5} onClick={() => claimAction(claim, 'rejected')}>{uiText('Từ chối')}</button></>}{claim.status === 'approved' && canPay && <><select className="select" aria-label={uiText('Phương thức chi trả')} value={pay.method || ''} onChange={(e) => setClaimPay((x) => ({ ...x, [claim.id]: { ...pay, method: e.target.value } }))}><option value="">{uiText('Phương thức')}</option><option value="bank">{uiText('Ngân hàng')}</option><option value="cash">{uiText('Tiền mặt')}</option></select><select className="select" aria-label={uiText('Tài khoản chi phí bồi thường')} value={pay.expense_account || ''} onChange={(e) => setClaimPay((x) => ({ ...x, [claim.id]: { ...pay, expense_account: e.target.value } }))}><option value="">{uiText('Tài khoản chi phí')}</option>{accounts.filter((a) => a.kind === 'expense').map((a) => <option key={a.id} value={a.id}>{a.code} · {a.name}</option>)}</select><button className="btn btn-primary btn-sm" disabled={busy || !pay.method || !pay.expense_account} onClick={() => payClaim(claim)}>{uiText('Chi trả')}</button></>}</td></tr>;
      })}</tbody></table></div>}
      <p className="small muted">{uiText('Chỉ chi trả sau phê duyệt. Khi chi trả, hệ thống yêu cầu tài khoản chi phí và phương thức tiền mặt/ngân hàng rồi tự ghi bút toán.')}</p>
    </section>}
    </>
  );
}
