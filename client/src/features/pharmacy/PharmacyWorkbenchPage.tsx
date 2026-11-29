import React from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { localDate } from '../../lib/dates.ts';
import { statusLabel, fmtNumber, uiTextWith } from '../../lib/i18n.ts';
import { addDecimals, compareDecimals, subtractDecimals } from '../../lib/decimal.ts';
import { can, recordLabel } from '../../lib/state.ts';
import type { RecordRow } from '../../types/erp.ts';
import pharmacyEnglish from './pharmacy.en.ts';
import PrescriptionForm from './components/PrescriptionForm.tsx';
import PrescriptionRegister from './components/PrescriptionRegister.tsx';
import type { PrescriptionDisplayLine } from './components/PrescriptionRegister.tsx';
import ReturnedMedicineInspectionCard from './components/ReturnedMedicineInspectionCard.tsx';
import { usePharmacyWorkbenchData } from './hooks/usePharmacyWorkbenchData.ts';
import { usePharmacyWorkbenchWorkflow } from './hooks/usePharmacyWorkbenchWorkflow.ts';

const t = (text: string): string => uiTextWith(text, pharmacyEnglish);
const today = localDate;

export default function PharmacyWorkbenchPage() {
  useDocumentTitle(`${t('Quản lý đơn thuốc')} · OSP Suite`);
  const {
    products, units, parties, prescriptions, returnInspections, returnDispositions,
    setReturnDispositions, dispensedByPrescription, dispensedDataAvailable,
    loading, error, setError, load,
  } = usePharmacyWorkbenchData({ t });
  const {
    disposalDrafts, updateDisposalDraft, editingId, form, lines, busy, notice,
    updateForm, updateLine, addLine, removeLine, createPrescription, editPrescription, cancelEdit,
    transition, failReturnedMedicine, disposeReturnedMedicine,
  } = usePharmacyWorkbenchWorkflow({ products, returnDispositions, setReturnDispositions, load, setError, t });

  const unitsFor = (productId: string): RecordRow[] => {
    const baseUnit = products.find((product) => product.id === productId)?.uom;
    return baseUnit ? [...units.values()].filter((unit) => unit.active !== false && (unit.id === baseUnit || unit.base_uom === baseUnit)) : [];
  };
  const productName = (id: string): string => String(products.find((product) => product.id === id)?.name || `${t('Sản phẩm')} ${String(id || '').slice(0, 8)}`);
  const prescriptionLines = (prescription: RecordRow): PrescriptionDisplayLine[] => {
    const items = Array.isArray(prescription.items) ? (prescription.items as RecordRow[]) : [];
    const dispensed = dispensedByPrescription.get(prescription.id) || new Map<string, string>();
    const prescribedByProduct = new Map<string, string>();
    for (const item of items) {
      const productId = String(item.product);
      const quantity = item.base_qty ?? item.qty ?? 0;
      prescribedByProduct.set(productId, addDecimals([prescribedByProduct.get(productId) || '0', quantity]));
    }
    const shown = new Set<string>();
    return items.map((item) => {
      const productId = String(item.product);
      const firstForProduct = !shown.has(productId);
      shown.add(productId);
      const prescribed = prescribedByProduct.get(productId) || '0';
      const dispensedQty = dispensed.get(productId) || '0';
      const product = products.find((row) => row.id === productId);
      const baseUnit = String(item.base_uom || product?.uom || '');
      return {
        product: productId,
        qty: item.qty ?? 0,
        dosage: item.dosage ? String(item.dosage) : undefined,
        unitName: String(item.uom_name || units.get(String(item.uom || ''))?.name || ''),
        balance: firstForProduct ? {
          prescribed,
          dispensed: dispensedDataAvailable ? dispensedQty : null,
          remaining: dispensedDataAvailable ? (compareDecimals(subtractDecimals(prescribed, dispensedQty), '0') < 0 ? '0' : subtractDecimals(prescribed, dispensedQty)) : null,
          unit: String(units.get(baseUnit)?.name || t('đơn vị gốc')),
        } : null,
      };
    });
  };
  return <div className="page">
    <div className="page-head"><div><h1>{t('Đơn thuốc nhà thuốc')}</h1><p className="sub">{t('Ghi nhận đơn, kiểm tra thông tin và xác minh trước khi bán thuốc kê đơn tại POS.')}</p></div><button className="btn btn-secondary" type="button" disabled={loading || busy} onClick={() => void load()}>{t('Làm mới')}</button></div>
    {error && <div className="alert danger" role="alert">{t(error)}</div>}{notice && <div className="alert success" role="status">{t(notice)}</div>}
    <PrescriptionForm
      form={form}
      parties={parties}
      lines={lines}
      products={products}
      unitsFor={unitsFor}
      recordLabel={recordLabel}
      busy={busy}
      editing={Boolean(editingId)}
      canSubmit={editingId ? can('pharmacy.prescription.update') : can('pharmacy.prescription.create')}
      today={today()}
      t={t}
      onFormChange={updateForm}
      onLineChange={updateLine}
      onAddLine={addLine}
      onRemoveLine={removeLine}
      onSubmit={createPrescription}
      onCancel={cancelEdit}
    />
    <section className="card card-pad stack">
      <div className="row wrap"><div><h2>{t('Thuốc khách trả đang cách ly')}</h2><p className="small muted">{t('Thuốc trả từ đơn thuốc được giữ ngoài tồn bán. Dược sĩ ghi nhận không đạt, sau đó ghi sổ hủy có lý do.')}</p></div><span className="grow" /><button className="btn btn-secondary" type="button" disabled={loading || busy} onClick={() => void load()}>{t('Làm mới')}</button></div>
      {!can('quality.inspection.read') ? <div className="empty">{t('Cần quyền đọc phiếu chất lượng để xem thuốc trả đang cách ly.')}</div> : loading ? <div className="skeleton" data-h="row" /> : returnInspections.length === 0 ? <div className="empty">{t('Chưa có thuốc khách trả đang cách ly.')}</div> : returnInspections.map((inspection) => {
        const disposed = addDecimals(returnDispositions.filter((item) => item.inspection === inspection.id && item.status === 'posted').map((item) => item.qty || 0));
        const remaining = compareDecimals(subtractDecimals(inspection.qty || 0, disposed), '0') < 0 ? '0' : subtractDecimals(inspection.qty || 0, disposed);
        const draft = disposalDrafts[inspection.id] || {};
        return <ReturnedMedicineInspectionCard
          key={inspection.id}
          productLabel={productName(String(inspection.product || ''))}
          remaining={remaining}
          canDispose={compareDecimals(remaining, '0') > 0}
          remainingLabel={fmtNumber(remaining)}
          statusLabel={statusLabel(String(inspection.status || ''))}
          sourceId={String(inspection.source_id || '').slice(0, 8)}
          lot={inspection.lot ? String(inspection.lot).slice(0, 12) : ''}
          note={inspection.note ? String(inspection.note) : undefined}
          draft={draft}
          busy={busy}
          showFailAction={inspection.status === 'pending' && can('quality.inspection.update') && can('quality.inspection.failed')}
          showDispositionForm={inspection.status === 'failed' && compareDecimals(remaining, '0') > 0 && can('pharmacy.return_disposition.create') && can('pharmacy.return_disposition.posted')}
          fullyDisposed={compareDecimals(remaining, '0') <= 0}
          t={t}
          onFail={() => failReturnedMedicine(inspection)}
          onSubmit={(event) => disposeReturnedMedicine(event, inspection)}
          onQuantityChange={(value) => updateDisposalDraft(inspection.id, 'qty', value)}
          onNoteChange={(value) => updateDisposalDraft(inspection.id, 'note', value)}
        />;
      })}
    </section>
    <PrescriptionRegister
      loading={loading}
      prescriptions={prescriptions}
      parties={parties}
      busy={busy}
      canUpdate={can('pharmacy.prescription.update')}
      canVerify={can('pharmacy.prescription.verified')}
      canCancel={can('pharmacy.prescription.cancelled')}
      prescriptionLines={prescriptionLines}
      dispensedDataAvailable={dispensedDataAvailable}
      productName={productName}
      onEdit={editPrescription}
      onTransition={transition}
      t={t}
    />
  </div>;
}
