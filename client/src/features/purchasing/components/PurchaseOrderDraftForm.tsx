import React from 'react';
import type { FormEvent } from 'react';
import { compareDecimals } from '../../../lib/decimal.ts';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { PurchaseOrderDraftLine, PurchaseOrderFormState } from '../hooks/usePurchaseDraftWorkflow.ts';
import { PurchaseOrderLinesEditor } from './PurchaseLineEditors.tsx';

interface PurchaseOrderDraftFormProps {
  editingId: string;
  form: PurchaseOrderFormState;
  lines: PurchaseOrderDraftLine[];
  suppliers: Map<string, RecordRow>;
  warehouses: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  unitsFor: (productId: string) => RecordRow[];
  taxes: RecordRow[];
  taxById: Map<string, RecordRow>;
  total: string;
  busy: string;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  onFormChange: (field: keyof PurchaseOrderFormState, value: string) => void;
  onAddLine: () => void;
  onLineChange: (index: number, field: keyof PurchaseOrderDraftLine, value: string) => void;
  onRemoveLine: (index: number) => void;
  onExitEdit: () => void;
  lineValue: (line: PurchaseOrderDraftLine, taxes: Map<string, RecordRow>) => string;
  formatMoney: (value: DecimalLike, currency?: string) => string;
  label: (qname: string, rec: RecordRow | null | undefined) => string;
  t: TranslateFn;
}

export default function PurchaseOrderDraftForm({
  editingId,
  form,
  lines,
  suppliers,
  warehouses,
  products,
  unitsFor,
  taxes,
  taxById,
  total,
  busy,
  onSubmit,
  onFormChange,
  onAddLine,
  onLineChange,
  onRemoveLine,
  onExitEdit,
  lineValue,
  formatMoney,
  label,
  t,
}: PurchaseOrderDraftFormProps) {
  const nonPositiveTotal = (() => {
    try { return compareDecimals(total || 0, 0) <= 0; } catch { return true; }
  })();

  return <section className="card card-pad">
    <div className="row wrap">
      <h2>{t(editingId ? 'Sửa đơn mua nháp' : 'Lập đơn mua trực tiếp')}</h2>
      <span className="grow" />
      {editingId && <button className="btn btn-ghost btn-sm" type="button" onClick={onExitEdit}>{t('Thoát chỉnh sửa')}</button>}
    </div>
    <form onSubmit={onSubmit}>
      <div className="form-grid">
        <label className="field"><span className="label">{t('Nhà cung cấp *')}</span><select className="select" required value={form.supplier} onChange={(event) => onFormChange('supplier', event.target.value)}><option value="">{t('Chọn nhà cung cấp')}</option>{[...suppliers.values()].map((row) => <option key={row.id} value={row.id}>{label('master-data.party', row)}</option>)}</select></label>
        <label className="field"><span className="label">{t('Kho nhận *')}</span><select className="select" required value={form.warehouse} onChange={(event) => onFormChange('warehouse', event.target.value)}><option value="">{t('Chọn kho')}</option>{[...warehouses.values()].filter((row) => row.active !== false).map((row) => <option key={row.id} value={row.id}>{label('inventory.warehouse', row)}</option>)}</select></label>
        <label className="field"><span className="label">{t('Ngày giao dự kiến')}</span><input className="input" type="date" value={form.expected_date} onChange={(event) => onFormChange('expected_date', event.target.value)} /></label>
      </div>
      <div className="row wrap u-mt-14"><strong>{t('Vật tư / hàng hóa')}</strong><span className="grow" /><button className="btn btn-secondary btn-sm" type="button" disabled={!products.size} onClick={onAddLine}>{t('Thêm dòng')}</button></div>
      <PurchaseOrderLinesEditor lines={lines} products={products} unitsFor={unitsFor} taxes={taxes} taxById={taxById} onUpdate={onLineChange} onRemove={onRemoveLine} lineValue={lineValue} />
      <div className="row wrap u-mt-12"><span className="grow" /><strong>{t('Tổng dự kiến có thuế:')} {formatMoney(total)}</strong><button className="btn btn-primary" type="submit" disabled={Boolean(busy) || !products.size || !warehouses.size || nonPositiveTotal}>{t(editingId ? 'Lưu đơn mua nháp' : 'Tạo đơn mua nháp')}</button></div>
    </form>
  </section>;
}
