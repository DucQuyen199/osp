import React, { useMemo, useState } from 'react';
import { useDocumentTitle } from '../../lib/useDocumentTitle.ts';
import { fmtDate, fmtMoney, fmtNumber, uiText } from '../../lib/i18n.ts';
import { can } from '../../lib/state.ts';
import type { DecimalLike } from '../../types/erp.ts';
import { useInventoryLotExpiryData } from './hooks/useInventoryLotExpiryData.ts';
import { useInventoryLotExpiryWorkflow, type WriteoffWarehouseTarget } from './hooks/useInventoryLotExpiryWorkflow.ts';

const quantity = (value: DecimalLike | null | undefined): string =>
  fmtNumber(String(value ?? 0), { maximumFractionDigits: 3 });

export default function InventoryLotExpiryPage() {
  useDocumentTitle(`${uiText('Lô sắp hết hạn')} · OSP Suite`);
  const [days, setDays] = useState(90);
  const [offset, setOffset] = useState(0);
  const { report, error: loadError, loading } = useInventoryLotExpiryData({ days, offset });
  const workflow = useInventoryLotExpiryWorkflow();
  const { creatingWarehouse, error: workflowError, notice, createWriteoff } = workflow;
  const error = loadError || workflowError;
  const changeDays = (value: number): void => { setDays(value); setOffset(0); };
  const expiredByWarehouse = useMemo(() => (report?.items || []).reduce((groups, item) => {
    if (!item.expired || !item.warehouseId) return groups;
    const group = groups.get(item.warehouseId) || { id: item.warehouseId, name: item.warehouse || '' };
    groups.set(item.warehouseId, group);
    return groups;
  }, new Map<string, WriteoffWarehouseTarget>()), [report]);
  return <div className="page">
    <div className="page-head"><div><h1>{uiText('Lô sắp hết hạn')}</h1><p className="sub">{uiText('Tồn dương của các lô đã hết hạn hoặc sẽ hết hạn trong kỳ đã chọn, theo kho.')}</p></div></div>
    <section className="card"><div className="toolbar">
      <label className="field"><span className="label">{uiText('Khoảng cảnh báo')}</span><select className="select" value={days} onChange={(event) => changeDays(Number(event.target.value))}>
        <option value="0">{uiText('Đã hết hạn')}</option><option value="30">30 {uiText('ngày')}</option><option value="60">60 {uiText('ngày')}</option><option value="90">90 {uiText('ngày')}</option><option value="180">180 {uiText('ngày')}</option><option value="365">365 {uiText('ngày')}</option>
      </select></label>
      <span className="muted">{uiText('Lô không khai báo hạn dùng sẽ không xuất hiện.')}</span>
    </div></section>
    {error && <div className="alert danger" role="alert">{uiText(error)}</div>}
    {notice && <div className="alert success" role="status">{notice.message} {notice.id && <a href={`#/e/inventory/stock_count/${encodeURIComponent(notice.id)}`}>{uiText('Mở phiếu để rà soát và duyệt')}</a>}</div>}
    {report?.items.some((item) => item.expired && !item.warehouseId) && <div className="alert warning" role="status">{uiText('Một số lô hết hạn chưa gán kho nên chưa thể tạo phiếu kiểm kê xử lý. Hãy gán tồn vào kho trước.')}</div>}
    {loading && !report ? <div className="card-pad"><div className="skeleton" data-h="row" /></div> : report && <section className="card report-section">
      <div className="card-head"><h2>{fmtNumber(String(report.itemCount))} {uiText('dòng tồn theo kho')}</h2><span className="faint">{report.items.length ? `${offset + 1}–${offset + report.items.length} / ${report.itemCount}` : ''}</span></div>
      {can('inventory.stock_count.create') && expiredByWarehouse.size > 0 && <div className="card-pad stack-sm">
        <p className="small muted">{uiText('Tạo phiếu kiểm kê nháp đặt số đếm các lô hết hạn về 0. Tồn kho và bút toán hao hụt chỉ thay đổi sau khi phiếu được gửi duyệt và phê duyệt.')}</p>
        <div className="row wrap">{[...expiredByWarehouse.values()].map((warehouse) => <button className="btn btn-primary" key={warehouse.id} type="button" disabled={Boolean(creatingWarehouse)} onClick={() => createWriteoff(warehouse)}>
          {creatingWarehouse === warehouse.id ? uiText('Đang tạo…') : `${uiText('Tạo phiếu xử lý tại')} ${warehouse.name}`}
        </button>)}</div>
      </div>}
      {!report.items.length ? <div className="empty"><h3>{uiText('Không có lô cần xử lý')}</h3><p>{uiText('Không có lô tồn dương trong khoảng cảnh báo này.')}</p></div> : <div className="table-wrap"><table className="table">
        <thead><tr><th scope="col">{uiText('Hạn dùng')}</th><th scope="col">SKU · {uiText('sản phẩm')}</th><th scope="col">{uiText('Lô')}</th><th scope="col">{uiText('Kho')}</th><th scope="col" className="right">{uiText('Số lượng')}</th><th scope="col" className="right">{uiText('Giá trị')}</th><th scope="col"></th></tr></thead>
        <tbody>{report.items.map((item) => <tr key={`${item.lotId}:${item.warehouseId || 'unassigned'}`}>
          <td><span className={`badge ${item.expired ? 'danger' : 'warning'}`}>{item.expired ? uiText('Đã hết hạn') : `${item.daysToExpiry} ${uiText('ngày')}`}</span><div className="small muted">{fmtDate(item.expiry)}</div></td>
          <td>{item.sku ? <span className="mono">{item.sku} · </span> : ''}{item.product}</td><td className="mono">{item.code}</td><td>{item.warehouse || uiText('Chưa gán kho')}</td>
          <td className="right">{quantity(item.quantity)}{item.unit ? ` ${item.unit}` : ''}</td><td className="right money">{fmtMoney(item.value)}</td>
          <td><a className="btn btn-sm" href={`#/reports/inventory/lots/${encodeURIComponent(item.lotId)}/traceability`}>{uiText('Truy xuất')}</a></td>
        </tr>)}</tbody>
      </table></div>}
      {report.itemCount > 100 && <div className="card-pad row wrap">
        <button className="btn btn-secondary" type="button" disabled={offset === 0 || loading} onClick={() => setOffset(Math.max(0, offset - 100))}>{uiText('Trang trước')}</button>
        <button className="btn btn-secondary" type="button" disabled={!report.hasMore || loading} onClick={() => setOffset(offset + 100)}>{uiText('Trang sau')}</button>
      </div>}
    </section>}
  </div>;
}
