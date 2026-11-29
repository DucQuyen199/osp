import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike } from '../../../types/erp.ts';
import type { DeliveryLine } from '../domain/deliveryQuantities.ts';

export const PAGE_SIZE = 100;

export interface DeliveryBoardCounts {
  created: number;
  dispatched: number;
  failed: number;
  partial: number;
  [key: string]: number;
}

export interface ShipmentBoardItem {
  id: string;
  status: string;
  carrier?: string;
  trackingNumber?: string;
  party?: string;
  createdAt?: string;
  origin?: string;
  destination?: string;
  route?: string;
  routeStop?: string | { name?: string; address?: string; label?: string; location?: string };
  routeStopNumber?: number | string;
  shortDeliveryReason?: string;
  lines?: DeliveryLine[];
  deliveredLines?: DeliveryLine[];
  remainingLines?: DeliveryLine[];
  driver?: string;
  driverId?: string;
  vehicle?: string;
  vehicleId?: string;
  weight?: DecimalLike | null;
  failureReason?: string;
  lastTrackingEvent?: string;
  lastTrackingLocation?: string;
  lastTrackingAt?: string;
  source?: string;
  sourceId?: string;
  [key: string]: unknown;
}

interface DeliveryBoardResponse {
  items?: ShipmentBoardItem[];
  counts?: DeliveryBoardCounts;
  itemCount?: number;
  hasMore?: boolean;
}

const EMPTY_COUNTS: DeliveryBoardCounts = { created: 0, dispatched: 0, failed: 0, partial: 0 };
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

/** Owns the logistics board's paged report, refresh lifecycle, and request state. */
export function useLogisticsDeliveryData() {
  const [items, setItems] = useState<ShipmentBoardItem[]>([]);
  const [counts, setCounts] = useState<DeliveryBoardCounts>(EMPTY_COUNTS);
  const [total, setTotal] = useState(0);
  const [offset, setOffset] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<string | null>(null);
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false): Promise<void> => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const result = await api<DeliveryBoardResponse>(tenantPath(`/reports/logistics/delivery-board?limit=${PAGE_SIZE}&offset=${offset}`));
      if (isCurrent()) {
        setItems(result.items || []);
        setCounts(result.counts || EMPTY_COUNTS);
        setTotal(Number(result.itemCount || 0));
        setHasMore(Boolean(result.hasMore));
        setLastUpdated(new Date().toISOString());
      }
    } catch (reason) {
      if (isCurrent()) setError(errorMessage(reason, 'Không tải được bảng điều phối giao hàng.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [offset, beginRequest]);

  useEffect(() => {
    load();
    const timer = window.setInterval(() => load(true), 15000);
    return () => window.clearInterval(timer);
  }, [load]);

  return {
    items, counts, total, offset, setOffset, hasMore, error, setError,
    loading, lastUpdated, load,
  };
}
