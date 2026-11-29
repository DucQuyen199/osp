import React from 'react';
import type { FormEvent } from 'react';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { PurchaseRequisitionDraftLine, PurchaseRequisitionFormState } from '../hooks/usePurchaseDraftWorkflow.ts';
import { RequisitionLinesEditor } from './PurchaseLineEditors.tsx';

interface PurchaseRequisitionFormProps {
  editingId: string;
  form: PurchaseRequisitionFormState;
  lines: PurchaseRequisitionDraftLine[];
  suppliers: Map<string, RecordRow>;
  warehouses: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  unitsFor: (productId: string) => RecordRow[];
  busy: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFormChange: (field: keyof PurchaseRequisitionFormState, value: string) => void;
  onAddLine: () => void;
  onProductChange: (index: number, productId: string) => void;
  onLineChange: (index: number, field: keyof PurchaseRequisitionDraftLine, value: string) => void;
  onRemoveLine: (index: number) => void;
  onExitEdit: () => void;
  label: (qname: string, rec: RecordRow | null | undefined) => string;
  t: TranslateFn;
}

export default function PurchaseRequisitionForm({
  editingId,
  form,
  lines,
  suppliers,
  warehouses,
  products,
  unitsFor,
  busy,
  onSubmit,
  onFormChange,
  onAddLine,
  onProductChange,
  onLineChange,
  onRemoveLine,
  onExitEdit,
  label,
  t,
}: PurchaseRequisitionFormProps) {
  return <section className="card card-pad">
    <div className="row wrap">
      <h2>{t(editingId ? 'Sửa đề nghị mua nháp' : 'Đề nghị mua nội bộ')}</h2>
      <span className="grow" />
      {editingId && <button className="btn btn-ghost btn-sm" type="button" onClick={onExitEdit}>{t('Thoát chỉnh sửa')}</button>}
    </div>
    <p className="small muted">{t('Ghi nhu cầu hàng hóa và kho nhận. Sau khi phê duyệt, hệ thống sinh đơn mua nháp có liên kết nguồn; đơn mua vẫn cần giá và phê duyệt riêng trước khi đặt hàng.')}</p>
    <form onSubmit={onSubmit}>
      <div className="form-grid">
        <label className="field"><span className="label">{t('Phương thức mua')} *</span><select className="select" value={form.sourcing_method} onChange={(event) => onFormChange('sourcing_method', event.target.value)}><option value="direct">{t('Mua trực tiếp')}</option><option value="competitive">{t('So sánh báo giá nhà cung cấp')}</option></select></label>
        <label className="field"><span className="label">{t('Nhà cung cấp')} *</span><select className="select" required={form.sourcing_method === 'direct'} disabled={form.sourcing_method === 'competitive'} value={form.supplier} onChange={(event) => onFormChange('supplier', event.target.value)}><option value="">{t('Chọn nhà cung cấp')}</option>{[...suppliers.values()].map((row) => <option key={row.id} value={row.id}>{label('master-data.party', row)}</option>)}</select></label>
        <label className="field"><span className="label">{t('Kho nhận')} *</span><select className="select" required value={form.warehouse} onChange={(event) => onFormChange('warehouse', event.target.value)}><option value="">{t('Chọn kho')}</option>{[...warehouses.values()].filter((row) => row.active !== false).map((row) => <option key={row.id} value={row.id}>{label('inventory.warehouse', row)}</option>)}</select></label>
        <label className="field"><span className="label">{t('Người yêu cầu')}</span><input className="input" maxLength={160} value={form.requested_by} onChange={(event) => onFormChange('requested_by', event.target.value)} /></label>
        <label className="field"><span className="label">{t('Lý do / mục đích')}</span><input className="input" maxLength={500} value={form.reason} onChange={(event) => onFormChange('reason', event.target.value)} /></label>
      </div>
      <div className="row wrap u-mt-12">
        <strong>{t('Danh sách hàng cần mua')}</strong><span className="grow" />
        <button className="btn btn-secondary btn-sm" type="button" disabled={!products.size} onClick={onAddLine}>{t('Thêm dòng')}</button>
      </div>
      <RequisitionLinesEditor lines={lines} products={products} unitsFor={unitsFor} onProductChange={onProductChange} onChange={onLineChange} onRemove={onRemoveLine} />
      <div className="row u-mt-12"><span className="grow" /><button className="btn btn-primary" type="submit" disabled={Boolean(busy) || !products.size || !warehouses.size}>{t(editingId ? 'Lưu đề nghị nháp' : 'Tạo đề nghị nháp')}</button></div>
    </form>
  </section>;
}
