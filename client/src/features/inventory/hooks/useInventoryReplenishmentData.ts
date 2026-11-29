import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface ReplenishmentItem {
  id: string;
  sku?: string | null;
  product: string;
  warehouseId: string;
  warehouse: string;
  unit?: string | null;
  availableQty: DecimalLike;
  committedQty: DecimalLike;
  projectedQty: DecimalLike;
  incomingQty: DecimalLike;
  requisitionQty: DecimalLike;
  minimumQty: DecimalLike;
  targetQty: DecimalLike;
  suggestedQty: DecimalLike;
}

export interface ReplenishmentReport {
  itemCount?: number;
  purchaseLines?: number;
  items?: ReplenishmentItem[];
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useInventoryReplenishmentData() {
  const [report, setReport] = useState<ReplenishmentReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const latestRequest = useLatestRequest();

  const load = useCallback(async (): Promise<void> => {
    const isLatest = latestRequest();
    setLoading(true); setError('');
    try {
      const nextReport = await api<ReplenishmentReport>(tenantPath('/reports/inventory/replenishment'));
      if (isLatest()) setReport(nextReport);
    } catch (reason) {
      if (isLatest()) {
        setReport(null);
        setError(errorMessage(reason, uiText('Không tải được đề xuất bổ sung tồn kho.')));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { load(); }, [load]);
  return { report, error, setError, loading, load };
}
