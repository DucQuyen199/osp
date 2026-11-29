import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike } from '../../../types/erp.ts';

export interface LotTraceabilityLot {
  product: string;
  sku?: string | null;
  code: string;
  expiry?: string | null;
  expired?: boolean;
  unit?: string | null;
}

export interface LotBalanceRow {
  warehouseId?: string | null;
  warehouse?: string | null;
  quantity: DecimalLike;
  value: DecimalLike;
}

export interface LotMovementRow {
  id: string;
  at: string;
  direction: 'in' | 'out' | string;
  warehouse?: string | null;
  locationCode?: string | null;
  sourceEntity?: string | null;
  sourceId?: string | null;
  source?: string | null;
  quantity: DecimalLike;
  totalCost: DecimalLike;
}

export interface LotTraceabilityReport {
  lot: LotTraceabilityLot;
  quantity: DecimalLike;
  value: DecimalLike;
  movementCountTotal: number;
  balances: LotBalanceRow[];
  movements: LotMovementRow[];
  hasMoreMovements?: boolean;
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useInventoryLotTraceabilityData({ lotId, offset }: { lotId: string; offset: number }) {
  const [report, setReport] = useState<LotTraceabilityReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const latestRequest = useLatestRequest();

  const load = useCallback(async (): Promise<void> => {
    const isLatest = latestRequest();
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ limit: '100', offset: String(offset) });
      const { data, errors } = await loadIndependentData<{ report: LotTraceabilityReport | null }>({
        report: api<LotTraceabilityReport>(tenantPath(`/reports/inventory/lots/${encodeURIComponent(lotId)}/traceability?${params}`)),
      }, { report: null });
      if (!isLatest()) return;
      setReport(data.report);
      if (errors.length) {
        setError(errors.map((reason) => errorMessage(reason, uiText('Không tải được lịch sử lô hàng.'))).join(' · '));
      }
    } catch (reason) {
      if (isLatest()) {
        setReport(null);
        setError(errorMessage(reason, uiText('Không tải được lịch sử lô hàng.')));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [lotId, offset, latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { report, error, loading, load };
}
