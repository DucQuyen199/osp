import { Fragment, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface LoanFormState {
  party: string;
  principal: string;
  rate: string;
  term_months: string;
  first_due_date: string;
  method: string;
}

export interface LoanRepaymentPanelProps {
  can: (perm: string) => boolean;
  loans: RecordRow[];
  loading: boolean;
  uiText: TranslateFn;
  loanForm: LoanFormState;
  setLoanForm: Dispatch<SetStateAction<LoanFormState>>;
  parties: Map<string, RecordRow>;
  recordLabel: (qname: string, rec: RecordRow | null | undefined) => string;
  createLoan: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  repaymentsByLoan: Map<string, RecordRow[]>;
  statusLabel: (v: string) => string;
  today: () => string;
  loanAction: (loan: RecordRow, next: string) => void;
  repaymentMethods: Record<string, string>;
  setRepaymentMethods: Dispatch<SetStateAction<Record<string, string>>>;
  repaymentAction: (row: RecordRow, next: string) => void;
  money: (value: DecimalLike | null | undefined) => string;
}

export default function LoanRepaymentPanel({
  can,
  loans,
  loading,
  uiText,
  loanForm,
  setLoanForm,
  parties,
  recordLabel,
  createLoan,
  busy,
  repaymentsByLoan,
  statusLabel,
  today,
  loanAction,
  repaymentMethods,
  setRepaymentMethods,
  repaymentAction,
  money,
}: LoanRepaymentPanelProps) {
  return (
    <>
    {can('lending.loan.read') && <section className="card card-pad"><h2>{uiText('Khoản vay và trả nợ')}</h2>
      {can('lending.loan.create') && <form className="form-grid" onSubmit={createLoan}>
        <label className="field"><span className="label">{uiText('Người vay *')}</span><select className="select" required value={loanForm.party} onChange={(e) => setLoanForm((x) => ({ ...x, party: e.target.value }))}><option value="">{uiText('Chọn người vay')}</option>{[...parties.values()].map((party) => <option key={party.id} value={party.id}>{recordLabel('master-data.party', party)}</option>)}</select></label>
        <label className="field"><span className="label">{uiText('Số tiền vay *')}</span><input className="input num" required type="number" min="0.01" step="any" value={loanForm.principal} onChange={(e) => setLoanForm((x) => ({ ...x, principal: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Lãi suất năm (%) *')}</span><input className="input num" required type="number" min="0" max="1000" step="any" value={loanForm.rate} onChange={(e) => setLoanForm((x) => ({ ...x, rate: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Kỳ hạn (tháng) *')}</span><input className="input num" required type="number" min="1" max="600" step="1" value={loanForm.term_months} onChange={(e) => setLoanForm((x) => ({ ...x, term_months: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Ngày đến hạn kỳ đầu theo hợp đồng *')}</span><input className="input" required type="date" value={loanForm.first_due_date} onChange={(e) => setLoanForm((x) => ({ ...x, first_due_date: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Phương thức giải ngân *')}</span><select className="select" required value={loanForm.method} onChange={(e) => setLoanForm((x) => ({ ...x, method: e.target.value }))}><option value="bank">{uiText('Ngân hàng')}</option><option value="cash">{uiText('Tiền mặt')}</option></select></label>
        <div className="row full"><span className="grow" /><button className="btn btn-primary" disabled={busy || loading || !loanForm.party}>{uiText('Tiếp nhận hồ sơ vay')}</button></div>
      </form>}
      {!loans.length && !loading ? <div className="empty">{uiText('Chưa có hồ sơ vay.')}</div> : <div className="table-wrap u-mt-12" ><table className="table"><thead><tr><th>{uiText('Người vay')}</th><th>{uiText('Gốc')}</th><th>{uiText('Lãi năm')}</th><th>{uiText('Kỳ hạn')}</th><th>{uiText('Kỳ đầu')}</th><th>{uiText('Trạng thái')}</th><th>{uiText('Thao tác')}</th></tr></thead><tbody>{loans.map((loan) => { const schedule = repaymentsByLoan.get(loan.id) || []; const paid = schedule.filter((r) => r.status === 'paid').length; return <Fragment key={loan.id}><tr><td>{parties.get(loan.party) ? recordLabel('master-data.party', parties.get(loan.party)) : uiText('Người vay')}</td><td>{money(loan.principal)}</td><td>{loan.rate}%</td><td>{loan.term_months} {uiText('tháng')}</td><td>{loan.first_due_date || '—'}</td><td>{statusLabel(loan.status || '')}{['disbursed', 'defaulted'].includes(loan.status || '') && <div className="small muted">{uiText('Đã thu')} {paid}/{schedule.length} {uiText('kỳ')}</div>}</td><td className="row wrap">{loan.status === 'applied' && can('lending.loan.approved') && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => loanAction(loan, 'approved')}>{uiText('Duyệt')}</button>}{loan.status === 'applied' && can('lending.loan.rejected') && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => loanAction(loan, 'rejected')}>{uiText('Từ chối')}</button>}{loan.status === 'approved' && can('lending.loan.disbursed') && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => loanAction(loan, 'disbursed')}>{uiText('Giải ngân')}</button>}{['disbursed', 'defaulted'].includes(loan.status || '') && can('lending.loan.closed') && <button className="btn btn-secondary btn-sm" disabled={busy || paid !== schedule.length || !schedule.length} onClick={() => loanAction(loan, 'closed')}>{uiText('Đóng khoản vay')}</button>}{loan.status === 'disbursed' && can('lending.loan.defaulted') && <button className="btn btn-ghost btn-sm" disabled={busy || !schedule.some((r) => r.status === 'overdue')} onClick={() => loanAction(loan, 'defaulted')}>{uiText('Chuyển nợ xấu')}</button>}</td></tr>{schedule.map((row) => <tr key={row.id}><td className="small muted">{uiText('Kỳ')} {row.installment_no} · {row.due_date}</td><td>{money(row.amount)}</td><td>{uiText('Gốc')} {money(row.principal_component)}</td><td>{uiText('Lãi')} {money(row.interest_component)}</td><td>{statusLabel(row.status || '')}</td><td className="row wrap">{['due', 'overdue'].includes(row.status || '') && can('lending.repayment.paid') && <><select className="select" aria-label={uiText('Phương thức thu kỳ trả nợ')} value={repaymentMethods[row.id] || row.method || ''} disabled={!can('lending.repayment.update')} onChange={(e) => setRepaymentMethods((current) => ({ ...current, [row.id]: e.target.value }))}><option value="">{uiText('Phương thức thu')}</option><option value="bank">{uiText('Ngân hàng')}</option><option value="cash">{uiText('Tiền mặt')}</option></select><button className="btn btn-primary btn-sm" disabled={busy || !['cash', 'bank'].includes(repaymentMethods[row.id] || row.method)} onClick={() => repaymentAction(row, 'paid')}>{uiText('Ghi nhận đã thu')}</button></>}{row.status === 'due' && row.due_date < today() && can('lending.repayment.overdue') && <button className="btn btn-ghost btn-sm" disabled={busy} onClick={() => repaymentAction(row, 'overdue')}>{uiText('Đánh dấu quá hạn')}</button>}</td></tr>)}</Fragment>; })}</tbody></table></div>}
      <p className="small muted">{uiText('Giải ngân sinh lịch niên kim và bút toán. Kỳ trả nợ được đối chiếu gốc/lãi theo lịch; khoản vay chỉ đóng khi đã thu đủ mọi kỳ.')}</p>
    </section>}
    </>
  );
}
