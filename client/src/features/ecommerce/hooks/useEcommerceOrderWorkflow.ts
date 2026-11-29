import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api, dataPath, session } from '../../../lib/api.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../../lib/idempotency.ts';
import { fmtMoney } from '../../../lib/i18n.ts';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface CartDraftLine {
  product: RecordRow;
  qty: string;
}

interface UseEcommerceOrderWorkflowArgs {
  storefronts: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  orders: RecordRow[];
  salesOrders: RecordRow[];
  shipments: RecordRow[];
  invoices: RecordRow[];
  currencies: Map<string, RecordRow>;
  load: (quiet?: boolean) => Promise<void>;
  setError: (message: string) => void;
  t: TranslateFn;
}

export function useEcommerceOrderWorkflow({
  storefronts, products, salesOrders, shipments, invoices, currencies,
  load, setError, t,
}: UseEcommerceOrderWorkflowArgs) {
  const [party, setParty] = useState('');
  const [storefront, setStorefront] = useState('');
  const [channel, setChannel] = useState('web');
  const [address, setAddress] = useState('');
  const [query, setQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  const activeStorefronts = useMemo(
    () => new Map([...storefronts].filter(([, item]) => item.paused !== true)),
    [storefronts],
  );
  useEffect(() => {
    setStorefront((current) => (current && activeStorefronts.has(current) ? current : activeStorefronts.keys().next().value || ''));
  }, [activeStorefronts]);

  const cartDrafts = useMemo<CartDraftLine[]>(() => Object.entries(quantities)
    .map(([id, qty]) => ({ product: products.get(id), qty: String(qty ?? '') }))
    .filter((line): line is CartDraftLine => Boolean(line.product)), [quantities, products]);

  const cartLines = useMemo(() => cartDrafts.filter((line) => {
    try { return compareDecimals(line.qty || 0, 0) > 0; } catch { return false; }
  }), [cartDrafts]);

  const filteredProducts = useMemo(() => [...products.values()]
    .filter((item) => item.active !== false && (!query || `${item.name} ${item.sku || ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi')), [products, query]);

  const relatedSalesOrder = (webOrderId: string) => salesOrders.find((item) => item.source === 'ecommerce' && item.source_id === webOrderId);
  const relatedShipments = (salesOrderId: string) => shipments.filter((item) => item.source === 'sales_order' && item.source_id === salesOrderId);
  const relatedInvoice = (salesOrderId: string) => invoices.find((item) => item.source === 'sales_order' && item.source_id === salesOrderId);

  const setQty = (id: string, value: DecimalLike | null | undefined) => setQuantities((current) => {
    const next = { ...current };
    if (value === '' || value == null) next[id] = '';
    else {
      try { if (compareDecimals(value, 0) > 0) next[id] = String(value); else delete next[id]; }
      catch { next[id] = String(value); }
    }
    return next;
  });

  const createCart = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!cartLines.length) return;
    setBusy('create'); setError(''); setNotice('');
    try {
      const payload = {
        party, storefront, channel, shipping_address: address.trim() || undefined,
        lines: cartLines.map(({ product, qty }) => ({ product: product.id, qty })),
      };
      const scope = `${session.current()?.tenantId || ''}:ecommerce.web_order:create`;
      const { key, fingerprint } = getPersistentIdempotencyRequest(scope, JSON.stringify(payload));
      const created = await api<RecordRow>(dataPath('ecommerce.web_order'), {
        method: 'POST', body: payload,
        headers: { 'idempotency-key': key },
      });
      clearPersistentIdempotencyRequest(scope, fingerprint);
      setQuantities({}); setAddress('');
      await load(true);
      setNotice(`${t('Đã tạo giỏ hàng')} ${String(created.id).slice(0, 8)} ${t('với giá theo gian hàng. Kiểm tra tổng tiền rồi đặt đơn.')}`);
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Không tạo được giỏ hàng online.'));
    } finally {
      setBusy('');
    }
  };

  const transition = async (order: RecordRow, action: 'placed' | 'cancelled') => {
    setBusy(`${order.id}:${action}`); setError(''); setNotice('');
    try {
      await api(dataPath('ecommerce.web_order', order.id, action), { method: 'POST' });
      await load(true);
      setNotice(action === 'placed' ? t('Đơn đã được chuyển sang bán hàng. Tồn kho và hóa đơn được cập nhật theo luồng giao hàng của đơn.') : t('Đã hủy giỏ hàng.'));
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || (action === 'placed' ? 'Không đặt được đơn. Kiểm tra giá, kho và tồn khả dụng.' : 'Không hủy được giỏ hàng.')));
      await load(true);
    } finally {
      setBusy('');
    }
  };

  const refreshCartPrice = async (order: RecordRow) => {
    setBusy(`${order.id}:reprice`); setError(''); setNotice('');
    try {
      const refreshed = await api<RecordRow>(dataPath('ecommerce.web_order', order.id), {
        method: 'PATCH',
        body: {
          lines: ((order.lines || []) as RecordRow[]).map((line) => ({ product: line.product, qty: line.qty })),
        },
      });
      await load(true);
      const currencyCode = currencies.get(order.currency as string)?.code as string | undefined;
      setNotice(`${t('Đã cập nhật giá giỏ hàng:')} ${fmtMoney(order.total || 0, currencyCode)} → ${fmtMoney(refreshed.total || 0, currencyCode)}. ${t('Hãy kiểm tra lại trước khi đặt đơn.')}`);
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Không cập nhật được giá giỏ hàng.'));
      await load(true);
    } finally {
      setBusy('');
    }
  };

  return {
    party, setParty, storefront, setStorefront, channel, setChannel, address, setAddress,
    query, setQuery, quantities, busy, notice, activeStorefronts, cartDrafts, cartLines,
    filteredProducts, setQty, createCart, transition, refreshCartPrice,
    relatedSalesOrder, relatedShipments, relatedInvoice,
  };
}
