import React from 'react';
import type { FormEvent } from 'react';
import { compareDecimals } from '../../../lib/decimal.ts';
import { taxOptionLabel } from '../../../lib/tax.ts';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { PurchasingLineSummary, SupplierInvoiceAdjustmentLine } from '../domain/purchasingSelectors.ts';
import type { SupplierInvoiceFormState } from '../hooks/useSupplierInvoiceWorkflow.ts';
import SupplierInvoiceAdjustmentsEditor from './SupplierInvoiceAdjustmentsEditor.tsx';

export interface SupplierInvoiceDraftFormProps {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  lines: PurchasingLineSummary[];
  products: Map<string, RecordRow>;
  taxes: RecordRow[];
  taxById: Map<string, RecordRow>;
  selectedReceipts: RecordRow[];
  currencies: Map<string, RecordRow>;
  invoiceQuantities: Record<string, string>;
  invoicePrices: Record<string, string>;
  invoiceTaxes: Record<string, string>;
  invoiceAdjustments: SupplierInvoiceAdjustmentLine[];
  supplierInvoiceForm: SupplierInvoiceFormState;
  supplierInvoiceCurrency: RecordRow | undefined;
  supplierInvoiceIsBaseCurrency: boolean;
  supplierInvoiceRate: DecimalLike | undefined;
  baseCurrencyCode: string;
  invoiceableVariance: string;
  invoiceableTotal: string;
  invoiceAdjustmentsInvalid: boolean;
  invoiceForeignPriceMissing: boolean;
  busy: string;
  lineKey: (line: PurchasingLineSummary) => string;
  fmtMoney: (value: DecimalLike, currency?: string) => string;
  t: TranslateFn;
  onQuantityChange: (key: string, value: string) => void;
  onPriceChange: (key: string, value: string) => void;
  onCurrencyChange: (value: string) => void;
  onTaxChange: (key: string, value: string) => void;
  onAdjustmentsChange: (lines: SupplierInvoiceAdjustmentLine[]) => void;
  onFormChange: (field: keyof SupplierInvoiceFormState, value: string) => void;
}

export default function SupplierInvoiceDraftForm({
  onSubmit, lines, products, taxes, taxById, selectedReceipts, currencies,
  invoiceQuantities, invoicePrices, invoiceTaxes, invoiceAdjustments,
  supplierInvoiceForm, supplierInvoiceCurrency, supplierInvoiceIsBaseCurrency,
  supplierInvoiceRate, baseCurrencyCode, invoiceableVariance, invoiceableTotal,
  invoiceAdjustmentsInvalid, invoiceForeignPriceMissing, busy, lineKey, fmtMoney, t,
  onQuantityChange, onPriceChange, onCurrencyChange, onTaxChange, onAdjustmentsChange, onFormChange,
}: SupplierInvoiceDraftFormProps) {
  const nonPositiveTotal = (() => {
    try { return compareDecimals(invoiceableTotal || 0, 0) <= 0; } catch { return true; }
  })();
  const currencyCode = String(supplierInvoiceCurrency?.code || baseCurrencyCode);

  return <form className="card card-pad u-mt-14" onSubmit={onSubmit}>
    <h3>{t('Ghi nhận hóa đơn nhà cung cấp')}</h3>
    <p className="small muted">{t('Đối chiếu số lượng đã nhận; nhập giá, thuế và phí hoặc chiết khấu theo hóa đơn. Chênh lệch giá và cách hạch toán điều chỉnh được thể hiện trước khi duyệt.')}</p>
    <div className="form-grid">
      <div className="field full"><span className="label">{t('Dòng hàng trên hóa đơn')}</span>{lines.length === 0 && <p className="small muted">{t('Đã lập hóa đơn hết số hàng đã nhận; có thể ghi nhận hóa đơn phí/chiết khấu phát sinh sau.')}</p>}{lines.map((line) => {
        const key = lineKey(line);
        const productName = String(products.get(line.product)?.name || t('hàng hóa'));
        return <div className="row wrap u-heading-divider" key={key}>
          <span className="grow">{products.get(line.product)?.name || t('Hàng hóa')}<span className="small muted"> {t('· giá PO')} {fmtMoney(line.price, baseCurrencyCode)} {t('· thuế PO')} {(line.tax ? taxById.get(line.tax)?.name : undefined) || t('Không thuế')} ({line.tax_rate || 0}%) · {t('còn lập hóa đơn')} {line.qty}</span></span>
          <label className="field"><span className="label">{t('SL')}</span><input className="input num u-max-w-110" aria-label={`${t('Số lượng hóa đơn')} ${productName}`} type="number" min="0" max={line.qty} step="any" value={invoiceQuantities[key] ?? line.qty} onChange={(e) => onQuantityChange(key, e.target.value)} /></label>
          <label className="field"><span className="label">{t('Đơn giá HĐ (')}{currencyCode})</span><input className="input num u-max-w-140" aria-label={`${t('Đơn giá hóa đơn')} ${productName}`} type="number" min="0" step="any" value={invoicePrices[key] ?? (supplierInvoiceIsBaseCurrency ? line.price : '')} onChange={(e) => onPriceChange(key, e.target.value)} /></label>
          <label className="field"><span className="label">{t('Thuế HĐ')}</span><select className="input" aria-label={`${t('Thuế hóa đơn')} ${productName}`} value={invoiceTaxes[key] ?? (line.tax || '__po__')} onChange={(e) => onTaxChange(key, e.target.value)}><option value="__po__">{t('Theo PO')}</option>{taxes.map((tax) => <option key={tax.id} value={tax.id}>{taxOptionLabel(tax)}</option>)}</select></label>
        </div>;
      })}</div>
      <SupplierInvoiceAdjustmentsEditor lines={invoiceAdjustments} onChange={onAdjustmentsChange} receipts={selectedReceipts} taxes={taxes} currencyCode={currencyCode} />
      <label className="field"><span className="label">{t('Số hóa đơn nhà cung cấp *')}</span><input className="input" required value={supplierInvoiceForm.invoice_number} onChange={(e) => onFormChange('invoice_number', e.target.value)} /></label>
      <label className="field"><span className="label">{t('Ngày hóa đơn *')}</span><input className="input" type="date" required value={supplierInvoiceForm.issue_date} onChange={(e) => onFormChange('issue_date', e.target.value)} /></label>
      <label className="field"><span className="label">{t('Tiền tệ hóa đơn')}</span><select className="input" required value={supplierInvoiceForm.currency} onChange={(e) => { onCurrencyChange(e.target.value); }}><option value="">{t('Chọn tiền tệ')}</option>{[...currencies.values()].sort((a, b) => String(a.code).localeCompare(String(b.code))).map((currency) => <option key={currency.id} value={currency.id}>{currency.code} · {currency.name || currency.code}</option>)}</select><span className="small muted">{supplierInvoiceRate
        ? t('Tỷ giá ngày hóa đơn: 1 {currency} = {rate} {base}')
          .replace('{currency}', currencyCode)
          .replace('{rate}', String(supplierInvoiceRate))
          .replace('{base}', baseCurrencyCode)
        : t('Chưa có tỷ giá đến ngày hóa đơn.')}</span></label>
      <label className="field"><span className="label">{t('Hạn thanh toán')}</span><input className="input" type="date" min={supplierInvoiceForm.issue_date} value={supplierInvoiceForm.due_date} onChange={(e) => onFormChange('due_date', e.target.value)} /></label>
      <label className="field full"><span className="label">{t('Lý do tranh chấp (nếu có)')}</span><textarea className="input" rows={2} value={supplierInvoiceForm.dispute_reason} onChange={(e) => onFormChange('dispute_reason', e.target.value)} placeholder={t('Ví dụ: sai số lượng, sai thuế suất hoặc thiếu chứng từ')} /></label>
      <div className="row"><span className="grow small muted">{t('Chênh lệch ròng sau quy đổi:')} {fmtMoney(invoiceableVariance, baseCurrencyCode)}</span><button className="btn btn-secondary" type="submit" disabled={Boolean(busy) || nonPositiveTotal || invoiceAdjustmentsInvalid || invoiceForeignPriceMissing || !supplierInvoiceRate}>{t('Lưu nháp ·')} {fmtMoney(invoiceableTotal, currencyCode)}</button></div>
    </div>
  </form>;
}
