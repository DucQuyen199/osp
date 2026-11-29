import React from 'react';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { OrderOutputDraft } from '../hooks/useManufacturingWipWorkflow.ts';
import ProductionOrderCard from './ProductionOrderCard.tsx';

export interface ProductionOrdersListProps {
  orders: RecordRow[];
  products: Map<string, RecordRow>;
  workCenters: Map<string, RecordRow>;
  outputDrafts: Record<string, OrderOutputDraft>;
  busy: string;
  formatQuantity: (value: DecimalLike | null | undefined) => string;
  onOutputChange: (orderId: string, field: keyof OrderOutputDraft, value: string) => void;
  onAction: (order: RecordRow, action: string) => void | Promise<void>;
  t: TranslateFn;
}

export default function ProductionOrdersList({
  orders,
  products,
  workCenters,
  outputDrafts,
  busy,
  formatQuantity,
  onOutputChange,
  onAction,
  t,
}: ProductionOrdersListProps) {
  return <div className="manufacturing-orders">
    <h3>{t('Lệnh sản xuất')}</h3>
    {orders.map((order) => <ProductionOrderCard
      key={order.id}
      order={order}
      productName={products.get(order.product)?.name}
      workCenterName={workCenters.get(order.work_center)?.name}
      draft={outputDrafts[order.id] || {}}
      busy={busy}
      formatQty={formatQuantity}
      t={t}
      onOutputChange={(field, value) => onOutputChange(order.id, field, value)}
      onAction={onAction}
    />)}
    {!orders.length && <p className="small muted">{t('Chưa có lệnh sản xuất.')}</p>}
  </div>;
}
