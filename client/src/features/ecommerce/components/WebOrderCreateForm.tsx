import React from 'react';
import type { FormEvent } from 'react';
import { addDecimals } from '../../../lib/decimal.ts';
import { recordLabel } from '../../../lib/state.ts';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { CartDraftLine } from '../hooks/useEcommerceOrderWorkflow.ts';

interface WebOrderCreateFormProps {
  storefronts: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  filteredProducts: RecordRow[];
  quantities: Record<string, string>;
  cartDrafts: CartDraftLine[];
  cartLines: CartDraftLine[];
  storefront: string;
  party: string;
  channel: string;
  address: string;
  query: string;
  busy: string;
  onStorefrontChange: (value: string) => void;
  onPartyChange: (value: string) => void;
  onChannelChange: (value: string) => void;
  onAddressChange: (value: string) => void;
  onQueryChange: (value: string) => void;
  onSetQuantity: (id: string, value: DecimalLike | null | undefined) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  t: TranslateFn;
}

export default function WebOrderCreateForm({
  storefronts,
  parties,
  filteredProducts,
  quantities,
  cartDrafts,
  cartLines,
  storefront,
  party,
  channel,
  address,
  query,
  busy,
  onStorefrontChange,
  onPartyChange,
  onChannelChange,
  onAddressChange,
  onQueryChange,
  onSetQuantity,
  onSubmit,
  t,
}: WebOrderCreateFormProps) {
  return <section className="card ecommerce-create"><header><h2>{t('Tạo giỏ hàng / nhận đơn')}</h2><p className="small muted">{t('Tạo giỏ để máy chủ áp dụng đúng giá và thuế; sau đó kiểm tra tổng tiền trước khi xác nhận đặt.')}</p></header>{storefronts.size === 0 ? <p className="alert warning" role="status">{t('Không có gian hàng nào đang nhận đơn online.')}</p> : <form className="ecommerce-create-form" onSubmit={onSubmit}>
    <label className="field"><span className="label">{t('Gian hàng *')}</span><select className="select" required value={storefront} onChange={(event) => onStorefrontChange(event.target.value)}><option value="">{t('Chọn gian hàng')}</option>{[...storefronts.values()].map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
    <label className="field"><span className="label">{t('Khách hàng *')}</span><select className="select" required value={party} onChange={(event) => onPartyChange(event.target.value)}><option value="">{t('Chọn khách hàng')}</option>{[...parties.values()].filter((item) => item.active !== false && item.is_customer !== false).map((item) => <option key={item.id} value={item.id}>{recordLabel('master-data.party', item)}</option>)}</select></label>
    <label className="field"><span className="label">{t('Kênh')}</span><select className="select" value={channel} onChange={(event) => onChannelChange(event.target.value)}><option value="web">Website</option><option value="app">{t('Ứng dụng')}</option><option value="marketplace">{t('Sàn thương mại')}</option></select></label>
    <label className="field"><span className="label">{t('Địa chỉ giao hàng')}</span><input className="input" value={address} onChange={(event) => onAddressChange(event.target.value)} /></label>
    <div className="ecommerce-product-picker"><div className="row wrap"><h3>{t('Sản phẩm')}</h3><span className="grow" /><input className="input" type="search" aria-label={t('Tìm sản phẩm')} placeholder={t('Tìm sản phẩm')} value={query} onChange={(event) => onQueryChange(event.target.value)} /></div><div className="ecommerce-products">{filteredProducts.map((product) => { const selected = Object.hasOwn(quantities, product.id); return <button key={product.id} type="button" className={`card ecommerce-product${selected ? ' selected' : ''}`} onClick={() => onSetQuantity(product.id, addQuantity(quantities[product.id]))}><strong>{product.name}</strong><span className="small muted">{product.sku || ''}</span><span>{selected ? `${t('Đã chọn ·')} ${quantities[product.id] || '0'}` : t('Thêm vào giỏ')}</span></button>; })}</div></div>
    {cartDrafts.length > 0 && <div className="ecommerce-cart-lines">{cartDrafts.map(({ product, qty }) => <div className="ecommerce-cart-line" key={product.id}><span>{product.name}</span><input className="input num" type="number" min="0.001" step="any" aria-label={`${t('Số lượng')} ${product.name}`} value={qty} onChange={(event) => onSetQuantity(product.id, event.target.value)} /><button className="btn btn-ghost btn-sm" type="button" onClick={() => onSetQuantity(product.id, 0)}>{t('Xóa')}</button></div>)}</div>}
    <button className="btn btn-primary" type="submit" disabled={Boolean(busy) || !cartLines.length}>{busy === 'create' ? t('Đang tạo…') : t('Tạo giỏ và tính giá')}</button>
  </form>}</section>;
}

function addQuantity(quantity: DecimalLike | undefined): string {
  try { return addDecimals([quantity || 0, 1]); } catch { return '1'; }
}
