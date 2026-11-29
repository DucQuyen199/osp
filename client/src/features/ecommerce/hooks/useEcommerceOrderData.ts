import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';
import ecommerceEnglish from '../ecommerce.en.ts';

export interface EcommerceOrderDataState {
  storefronts: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  currencies: Map<string, RecordRow>;
  orders: RecordRow[];
  salesOrders: RecordRow[];
  shipments: RecordRow[];
  invoices: RecordRow[];
}

const t: TranslateFn = (text) => uiTextWith(text, ecommerceEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] =>
  Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): EcommerceOrderDataState => ({
  storefronts: new Map(), parties: new Map(), products: new Map(), currencies: new Map(),
  orders: [], salesOrders: [], shipments: [], invoices: [],
});

export function useEcommerceOrderData(logisticsEnabled: boolean) {
  const [data, setData] = useState<EcommerceOrderDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        storefronts: can('ecommerce.storefront.read') ? loadRefs('ecommerce.storefront') : Promise.resolve(emptyMap()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        currencies: can('master-data.currency.read') ? loadRefs('master-data.currency') : Promise.resolve(emptyMap()),
        orders: can('ecommerce.web_order.read') ? loadAllResponse('ecommerce.web_order') : Promise.resolve(emptyResponse()),
        salesOrders: can('sales.sales_order.read') ? loadAllResponse('sales.sales_order') : Promise.resolve(emptyResponse()),
        shipments: logisticsEnabled && can('logistics.shipment.read') ? loadAllResponse('logistics.shipment') : Promise.resolve(emptyResponse()),
        invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
      }, {
        storefronts: emptyMap(), parties: emptyMap(), products: emptyMap(), currencies: emptyMap(),
        orders: emptyResponse(), salesOrders: emptyResponse(), shipments: emptyResponse(), invoices: emptyResponse(),
      });
      if (!isCurrent()) return;
      setData({
        storefronts: reads.storefronts,
        parties: reads.parties,
        products: reads.products,
        currencies: reads.currencies,
        orders: itemsOf(reads.orders).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))),
        salesOrders: itemsOf(reads.salesOrders),
        shipments: itemsOf(reads.shipments),
        invoices: itemsOf(reads.invoices),
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được danh sách đơn online.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được danh sách đơn online.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [logisticsEnabled, beginRequest]);

  useEffect(() => { load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
