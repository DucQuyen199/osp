import { useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface LotExpiryItem {
  lotId: string;
  warehouseId?: string | null;
  warehouse?: string | null;
  expired?: boolean;
  daysToExpiry?: number;
  expiry?: string | null;
  sku?: string | null;
  product: string;
  code: string;
  quantity: DecimalLike;
  unit?: string | null;
  value: DecimalLike;
}

export interface LotExpiryReport {
  itemCount: number;
  hasMore?: boolean;
  items: LotExpiryItem[];
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useInventoryLotExpiryData({ days, offset }: { days: number; offset: number }) {
  const [report, setReport] = useState<LotExpiryReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const latestRequest = useLatestRequest();

  useEffect(() => {
    const isLatest = latestRequest();
    setLoading(true); setError('');
    const params = new URLSearchParams({ days: String(days), limit: '100', offset: String(offset) });
    api<LotExpiryReport>(tenantPath(`/reports/inventory/lot-expiry?${params}`))
      .then((data) => { if (isLatest()) setReport(data); })
      .catch((reason) => { if (isLatest()) setError(errorMessage(reason, uiText('Không tải được danh sách lô cận hạn.'))); })
      .finally(() => { if (isLatest()) setLoading(false); });
  }, [days, offset, latestRequest]);

  return { report, error, loading };
}
