import React from 'react';
import type { RecordRow } from '../../../types/erp.ts';

interface WebOrderListSectionProps {
  title: string;
  orders: RecordRow[];
  emptyMessage?: string;
  renderOrder: (order: RecordRow) => React.ReactNode;
}

function WebOrderListSection({ title, orders, emptyMessage, renderOrder }: WebOrderListSectionProps) {
  return <section className="ecommerce-order-section">
    <header><h2>{title}</h2><span className="badge plain">{orders.length}</span></header>
    <div className="ecommerce-orders">{orders.map(renderOrder)}{!orders.length && <div className="empty">{emptyMessage}</div>}</div>
  </section>;
}

interface WebOrderRegistersProps {
  draftOrders: RecordRow[];
  placedOrders: RecordRow[];
  cancelledOrders?: RecordRow[];
  renderOrder: (order: RecordRow) => React.ReactNode;
  draftTitle: string;
  draftEmptyMessage: string;
  placedTitle: string;
  placedEmptyMessage: string;
  cancelledTitle?: string;
  cancelledEmptyMessage?: string;
}

export default function WebOrderRegisters({
  draftOrders,
  placedOrders,
  cancelledOrders = [],
  renderOrder,
  draftTitle,
  draftEmptyMessage,
  placedTitle,
  placedEmptyMessage,
  cancelledTitle,
  cancelledEmptyMessage,
}: WebOrderRegistersProps) {
  return <>
    <WebOrderListSection
      title={draftTitle}
      orders={draftOrders}
      emptyMessage={draftEmptyMessage}
      renderOrder={renderOrder}
    />
    <WebOrderListSection
      title={placedTitle}
      orders={placedOrders}
      emptyMessage={placedEmptyMessage}
      renderOrder={renderOrder}
    />
    {cancelledTitle && <WebOrderListSection
      title={cancelledTitle}
      orders={cancelledOrders}
      emptyMessage={cancelledEmptyMessage}
      renderOrder={renderOrder}
    />}
  </>;
}
