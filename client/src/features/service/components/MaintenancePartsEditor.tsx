import React from 'react';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { MaintenancePartDraft } from '../hooks/useMaintenanceWorkbenchWorkflow.ts';

interface MaintenancePartsEditorProps {
  parts: MaintenancePartDraft[];
  products: Map<string, RecordRow>;
  unitsFor: (productId: string) => RecordRow[];
  onAdd: () => void;
  onUpdate: (index: number, field: keyof MaintenancePartDraft, value: string) => void;
  onRemove: (index: number) => void;
  t: TranslateFn;
}

export default function MaintenancePartsEditor({ parts, products, unitsFor, onAdd, onUpdate, onRemove, t }: MaintenancePartsEditorProps) {
  return <>
    <div className="row wrap u-mt-12">
      <strong>{t('Vật tư dự kiến')}</strong>
      <span className="grow" />
      <button className="btn btn-secondary btn-sm" type="button" disabled={!products.size} onClick={onAdd}>{t('Thêm vật tư')}</button>
    </div>
    {parts.map((line, index) => <div className="row wrap u-mt-8" key={line.rowId}>
      <select className="select" required value={line.product} onChange={(event) => onUpdate(index, 'product', event.target.value)}>
        <option value="">{t('Chọn vật tư')}</option>
        {[...products.values()].filter((row) => row.active !== false && (row.tracked ?? row.kind === 'goods')).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}
      </select>
      {unitsFor(line.product).length > 0 && <select className="select" aria-label={t('Đơn vị tính')} value={line.uom || products.get(line.product)?.uom || ''} onChange={(event) => onUpdate(index, 'uom', event.target.value)}>
        {unitsFor(line.product).map((unit) => <option key={unit.id} value={unit.id}>{unit.name}{unit.base_uom ? ` (${unit.ratio} x ${t('cơ sở')})` : ` (${t('cơ sở')})`}</option>)}
      </select>}
      <input className="input num u-max-w-140" aria-label={t('Số lượng vật tư')} type="number" min="0.000001" step="any" required value={line.qty} onChange={(event) => onUpdate(index, 'qty', event.target.value)} />
      <button className="btn btn-ghost btn-sm" type="button" onClick={() => onRemove(index)}>{t('Bỏ')}</button>
    </div>)}
  </>;
}
