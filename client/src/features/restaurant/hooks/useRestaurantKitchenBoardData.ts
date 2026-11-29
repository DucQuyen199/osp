import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';
import restaurantEnglish from '../restaurant.en.ts';

const t = (text: string): string => uiTextWith(text, restaurantEnglish);
export const RESTAURANT_KITCHEN_PAGE_SIZE = 50;

export type KitchenStatus = 'queued' | 'preparing' | 'ready';

export interface KitchenCounts {
  queued: number;
  preparing: number;
  ready: number;
}

export interface KitchenTicketItem {
  id: string;
  orderId: string;
  table?: string;
  station?: string;
  status: KitchenStatus | string;
  createdAt?: string;
  lines?: Array<{ product?: string; qty?: DecimalLike; note?: string }>;
}

interface KitchenBoardReport {
  items: KitchenTicketItem[];
  counts: KitchenCounts;
  itemCount: number;
  hasMore: boolean;
}

const emptyReport = (): KitchenBoardReport => ({
  items: [], counts: { queued: 0, preparing: 0, ready: 0 }, itemCount: 0, hasMore: false,
});

export interface UseRestaurantKitchenBoardDataResult {
  items: KitchenTicketItem[];
  counts: KitchenCounts;
  total: number;
  hasMore: boolean;
  products: Map<string, RecordRow>;
  error: string;
  loading: boolean;
  lastUpdated: string | null;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

export function useRestaurantKitchenBoardData(station: string, offset: number): UseRestaurantKitchenBoardDataResult {
  const [items, setItems] = useState<KitchenTicketItem[]>([]);
  const [counts, setCounts] = useState<KitchenCounts>({ queued: 0, preparing: 0, ready: 0 });
  const [total, setTotal] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [products, setProducts] = useState<Map<string, RecordRow>>(new Map());
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setError(''); setLoading(true); }
    try {
      const params = new URLSearchParams({ station, limit: String(RESTAURANT_KITCHEN_PAGE_SIZE), offset: String(offset) });
      const { data: reads, errors } = await loadIndependentData({
        report: api<KitchenBoardReport>(`${tenantPath('/reports/restaurant/kitchen-board')}?${params}`),
        products: products.size || !can('master-data.product.read') ? Promise.resolve(products) : loadRefs('master-data.product'),
      }, { report: emptyReport(), products: new Map<string, RecordRow>() });
      if (!isCurrent()) return;
      setItems(reads.report.items || []);
      setCounts(reads.report.counts || { queued: 0, preparing: 0, ready: 0 });
      setTotal(Number(reads.report.itemCount || 0));
      setHasMore(Boolean(reads.report.hasMore));
      setProducts((current) => current.size === 0 && reads.products.size === 0 ? current : reads.products);
      setLastUpdated(new Date().toISOString());
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được phiếu bếp.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || t('Không tải được phiếu bếp.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [station, products, offset, beginRequest]);

  useEffect(() => {
    void load();
    const timer = window.setInterval(() => void load(true), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  return { items, counts, total, hasMore, products, error, loading, lastUpdated, setError, load };
}
