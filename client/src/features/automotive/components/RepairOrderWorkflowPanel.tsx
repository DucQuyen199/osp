import React, { type FormEvent } from 'react';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { QuoteDraft, RepairLineDraft } from '../hooks/useAutoServiceWorkshopWorkflow.ts';
import RepairQuoteEditor from './RepairQuoteEditor.tsx';

export interface EstimateLineView {
  key: string;
  productName: string;
  qty: DecimalLike;
  unitName: string;
  total: string;
}

export interface RepairOrderActions {
  showEditQuote?: boolean;
  editQuote?: boolean;
  approve?: boolean;
  decline?: boolean;
  start?: boolean;
  complete?: boolean;
  deliver?: boolean;
}

interface RepairOrderWorkflowPanelProps {
  order: RecordRow;
  quoteDraft: QuoteDraft | null;
  products: Map<string, RecordRow>;
  productChoices: RecordRow[];
  warehouses: Map<string, RecordRow>;
  unitsFor: (productId: string) => RecordRow[];
  unitRatio: (line: RepairLineDraft) => DecimalLike;
  fmtMoney: (n: DecimalLike) => string;
  fmtDateTime: (s?: string | null) => string;
  fmtNumber: (n: DecimalLike) => string;
  statusLabel: (v: string) => string;
  estimateLines: EstimateLineView[];
  totalLabel: string;
  invoiceHref: string;
  invoiceCode: string;
  vehicleOrders: RecordRow[];
  declineReason: string;
  canSubmitDecline: boolean;
  actions: RepairOrderActions;
  busy: string;
  t: TranslateFn;
  onStartQuoteEdit: () => void;
  onDraftChange: (field: 'complaint' | 'warehouseId', value: string) => void;
  onLineChange: (index: number, field: keyof RepairLineDraft, value: string) => void;
  onAddLine: () => void;
  onRemoveLine: (index: number) => void;
  onSaveQuoteEdit: (event: FormEvent<HTMLFormElement>) => void;
  onCancelQuoteEdit: () => void;
  onTransition: (action: string) => void;
  onDeclineReasonChange: (value: string) => void;
}

export default function RepairOrderWorkflowPanel({
  order,
  quoteDraft,
  products,
  productChoices,
  warehouses,
  unitsFor,
  unitRatio,
  fmtMoney,
  fmtDateTime,
  fmtNumber,
  statusLabel,
  estimateLines,
  totalLabel,
  invoiceHref,
  invoiceCode,
  vehicleOrders,
  declineReason,
  canSubmitDecline,
  actions,
  busy,
  t,
  onStartQuoteEdit,
  onDraftChange,
  onLineChange,
  onAddLine,
  onRemoveLine,
  onSaveQuoteEdit,
  onCancelQuoteEdit,
  onTransition,
  onDeclineReasonChange,
}: RepairOrderWorkflowPanelProps) {
  return <>
    {actions.showEditQuote && <button type="button" className="btn" disabled={Boolean(busy)} onClick={onStartQuoteEdit}>{t('Điều chỉnh báo giá')}</button>}
    {actions.editQuote && quoteDraft && <RepairQuoteEditor draft={quoteDraft} products={products} productChoices={productChoices} warehouses={warehouses} unitsFor={unitsFor} unitRatio={unitRatio} fmtMoney={fmtMoney} t={t} busy={busy === `${order.id}:quote`} onDraftChange={onDraftChange} onLineChange={onLineChange} onAddLine={onAddLine} onRemoveLine={onRemoveLine} onSubmit={onSaveQuoteEdit} onCancel={onCancelQuoteEdit} />}
    <h3>{t('Báo giá')}</h3>
    <ul className="workshop-estimate">{estimateLines.map((line) => <li key={line.key}><span>{line.productName || t('Sản phẩm')} × {line.qty} {line.unitName}</span><strong className="num">{line.total}</strong></li>)}</ul>
    <div className="workshop-total"><span>{t('Tổng cộng')}</span><strong className="num">{totalLabel}</strong></div>
    {invoiceHref && <a className="btn" href={invoiceHref}>{t('Mở hóa đơn')} {invoiceCode}</a>}
    <div className="workshop-actions">
      {actions.approve && <button className="btn btn-primary" type="button" onClick={() => onTransition('approved')} disabled={!!busy}>{t('Khách duyệt báo giá')}</button>}
      {actions.decline && <div className="workshop-decline"><label className="field"><span>{t('Lý do khách từ chối báo giá *')}</span><textarea className="input textarea" rows={2} minLength={5} maxLength={500} value={declineReason} onChange={(event) => onDeclineReasonChange(event.target.value)} placeholder={t('Ví dụ: khách chưa đồng ý chi phí sửa chữa')} /></label><button className="btn" type="button" disabled={!!busy || !canSubmitDecline} onClick={() => onTransition('quote_declined')}>{t('Ghi nhận khách từ chối')}</button></div>}
      {actions.start && <button className="btn btn-primary" type="button" onClick={() => onTransition('started')} disabled={!!busy}>{t('Bắt đầu sửa chữa')}</button>}
      {actions.complete && <button className="btn btn-primary" type="button" onClick={() => onTransition('completed')} disabled={!!busy}>{t('Hoàn tất, xuất phụ tùng và lập hóa đơn')}</button>}
      {actions.deliver && <button className="btn btn-primary" type="button" onClick={() => onTransition('delivered')} disabled={!!busy}>{t('Bàn giao xe')}</button>}
    </div>
    <details className="workshop-history"><summary>{t('Lịch sử xe')} ({vehicleOrders.length} {t('lệnh')})</summary>{vehicleOrders.map((historyOrder) => <div className="workshop-history-row" key={historyOrder.id}><span>{fmtDateTime(historyOrder.created_at)} · {historyOrder.odometer_reading == null ? t('Chưa ghi số km') : `${fmtNumber(historyOrder.odometer_reading)} km`} · {historyOrder.complaint || t('Bảo dưỡng')}</span><strong>{statusLabel(historyOrder.status || '')} · {fmtMoney(historyOrder.total || 0)}</strong></div>)}</details>
  </>;
}
