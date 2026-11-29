import type { Dispatch, FormEvent, SetStateAction } from 'react';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface PolicyFormState {
  number: string;
  party: string;
  product: string;
  premium: string;
  coverage_limit: string;
  start_date: string;
  end_date: string;
}

export interface InsurancePolicyPanelProps {
  can: (perm: string) => boolean;
  policies: RecordRow[];
  loading: boolean;
  uiText: TranslateFn;
  policyForm: PolicyFormState;
  setPolicyForm: Dispatch<SetStateAction<PolicyFormState>>;
  parties: Map<string, RecordRow>;
  createPolicy: (event: FormEvent<HTMLFormElement>) => void;
  busy: boolean;
  recordLabel: (qname: string, rec: RecordRow | null | undefined) => string;
  invoiceByPolicy: Map<string, RecordRow>;
  fmtDate: (s?: string | null) => string;
  statusLabel: (v: string) => string;
  policyCancellationReasons: Record<string, string>;
  setPolicyCancellationReasons: Dispatch<SetStateAction<Record<string, string>>>;
  policyAction: (policy: RecordRow, next: string) => void;
  money: (value: DecimalLike | null | undefined) => string;
}

export default function InsurancePolicyPanel({
  can,
  policies,
  loading,
  uiText,
  policyForm,
  setPolicyForm,
  parties,
  createPolicy,
  busy,
  recordLabel,
  invoiceByPolicy,
  fmtDate,
  statusLabel,
  policyCancellationReasons,
  setPolicyCancellationReasons,
  policyAction,
  money,
}: InsurancePolicyPanelProps) {
  return (
    <>
    {can('insurance.policy.read') && <section className="card card-pad u-mt-20" ><h2>{uiText('Hợp đồng và phí bảo hiểm')}</h2>
      {can('insurance.policy.create') && <form className="form-grid" onSubmit={createPolicy}>
        <label className="field"><span className="label">{uiText('Số hợp đồng *')}</span><input className="input" required value={policyForm.number} onChange={(e) => setPolicyForm((x) => ({ ...x, number: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Bên mua *')}</span><select className="select" required value={policyForm.party} onChange={(e) => setPolicyForm((x) => ({ ...x, party: e.target.value }))}><option value="">{uiText('Chọn khách hàng')}</option>{[...parties.values()].map((party) => <option key={party.id} value={party.id}>{recordLabel('master-data.party', party)}</option>)}</select></label>
        <label className="field"><span className="label">{uiText('Sản phẩm bảo hiểm *')}</span><input className="input" required value={policyForm.product} onChange={(e) => setPolicyForm((x) => ({ ...x, product: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Phí bảo hiểm *')}</span><input className="input num" required type="number" min="0.01" step="any" value={policyForm.premium} onChange={(e) => setPolicyForm((x) => ({ ...x, premium: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Hạn mức bảo hiểm *')}</span><input className="input num" required type="number" min="0.01" step="any" value={policyForm.coverage_limit} onChange={(e) => setPolicyForm((x) => ({ ...x, coverage_limit: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Hiệu lực từ *')}</span><input className="input" type="date" required value={policyForm.start_date} onChange={(e) => setPolicyForm((x) => ({ ...x, start_date: e.target.value }))} /></label>
        <label className="field"><span className="label">{uiText('Đến ngày *')}</span><input className="input" type="date" required min={policyForm.start_date} value={policyForm.end_date} onChange={(e) => setPolicyForm((x) => ({ ...x, end_date: e.target.value }))} /></label>
        <div className="row full"><span className="grow" /><button className="btn btn-primary" disabled={busy || loading || !policyForm.party}>{uiText('Tạo báo giá')}</button></div>
      </form>}
      {!policies.length && !loading ? <div className="empty">{uiText('Chưa có hợp đồng bảo hiểm.')}</div> : <div className="table-wrap u-mt-12" ><table className="table"><thead><tr><th>{uiText('Số hợp đồng')}</th><th>{uiText('Khách hàng')}</th><th>{uiText('Sản phẩm')}</th><th>{uiText('Phí')}</th><th>{uiText('Thời hạn')}</th><th>{uiText('Trạng thái / hóa đơn phí')}</th><th>{uiText('Thao tác')}</th></tr></thead><tbody>{policies.map((policy) => { const invoice = invoiceByPolicy.get(policy.id); return <tr key={policy.id}><td>{policy.number}</td><td>{parties.get(policy.party) ? recordLabel('master-data.party', parties.get(policy.party)) : uiText('Khách hàng')}</td><td>{policy.product}</td><td>{money(policy.premium)}</td><td>{fmtDate(policy.start_date)} – {fmtDate(policy.end_date)}</td><td>{statusLabel(policy.status || '')}{policy.cancellation_reason && <div className="small muted">{uiText('Lý do hủy:')} {policy.cancellation_reason}</div>}{invoice && <div><a href={`#/e/accounting/invoice/${invoice.id}`}>{statusLabel(invoice.status || '')} · {uiText('xem hóa đơn phí')}</a></div>}</td><td className="row wrap">{policy.status === 'quoted' && can('insurance.policy.activated') && <button className="btn btn-primary btn-sm" disabled={busy} onClick={() => policyAction(policy, 'activated')}>{uiText('Kích hoạt')}</button>}{['quoted', 'active'].includes(policy.status || '') && can('insurance.policy.cancelled') && <><label className="field"><span className="small muted">{uiText('Lý do hủy (5–500 ký tự)')}</span><input className="input" maxLength={500} value={policyCancellationReasons[policy.id] || ''} onChange={(event) => setPolicyCancellationReasons((current) => ({ ...current, [policy.id]: event.target.value }))} /></label><button className="btn btn-ghost btn-sm" disabled={busy || (policyCancellationReasons[policy.id] || '').trim().length < 5} onClick={() => policyAction(policy, 'cancelled')}>{uiText('Hủy')}</button></>}</td></tr>; })}</tbody></table></div>}
    </section>}
    </>
  );
}
