import React from 'react';
import { selectableTableRowProps } from '../../../lib/accessibility.ts';
import { fmtDate, fmtMoney, statusLabel, uiText } from '../../../lib/i18n.ts';
import { recordLabel } from '../../../lib/state.ts';
import type { RecordRow } from '../../../types/erp.ts';

interface PurchaseOrdersListProps {
  orders: RecordRow[];
  suppliers: Map<string, RecordRow>;
  selectedId: string;
  onSelect: (id: string) => void;
}

export default function PurchaseOrdersList({ orders, suppliers, selectedId, onSelect }: PurchaseOrdersListProps) {
  return <section className="card card-pad"><h2>{uiText('Đơn mua hàng')}</h2><div className="table-wrap"><table className="table"><thead><tr><th>{uiText('Nhà cung cấp')}</th><th>{uiText('Giao dự kiến')}</th><th>{uiText('Tổng')}</th><th>{uiText('Trạng thái')}</th></tr></thead><tbody>{orders.map((order) => <tr {...selectableTableRowProps} key={order.id} aria-selected={selectedId === order.id} className={[selectedId === order.id ? 'selected' : '', 'u-pointer'].filter(Boolean).join(' ')} onClick={() => onSelect(order.id)}><td><strong>{suppliers.has(order.supplier as string) ? recordLabel('master-data.party', suppliers.get(order.supplier as string)) : uiText('Nhà cung cấp')}</strong><div className="small muted">{order.source ? `${uiText('Nguồn')}: ${order.source}` : String(order.id).slice(0, 8)}</div></td><td>{fmtDate(order.expected_date)}</td><td>{fmtMoney(order.total || 0)}</td><td>{statusLabel(order.status || '')}</td></tr>)}</tbody></table></div></section>;
}
