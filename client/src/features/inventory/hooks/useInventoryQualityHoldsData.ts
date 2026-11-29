import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface QualityHoldItem {
  inspectionId: string;
  inspectionStatus: string;
  sku?: string | null;
  product: string;
  warehouse: string;
  lotCode?: string | null;
  source: string;
  layerId?: string | null;
  sourceId: string;
  heldQty: DecimalLike;
  unit?: string | null;
  unitCost: DecimalLike;
  heldValue: DecimalLike;
  daysHeld: DecimalLike;
}

export interface QualityHoldsReport {
  itemCount?: number;
  heldQtyByUnit?: Array<{ qty: DecimalLike; unit: string }>;
  heldValue: DecimalLike;
  items?: QualityHoldItem[];
}

const emptyMap = (): Map<string, RecordRow> => new Map();
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useInventoryQualityHoldsData({ status, warehouse }: { status: string; warehouse: string }) {
  const [warehouses, setWarehouses] = useState<Map<string, RecordRow>>(emptyMap);
  const [report, setReport] = useState<QualityHoldsReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const latestRequest = useLatestRequest();

  const load = useCallback(async (): Promise<void> => {
    const isLatest = latestRequest();
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams({ status });
      if (warehouse) params.set('warehouse', warehouse);
      const { data, errors } = await loadIndependentData<{
        warehouses: Map<string, RecordRow>;
        report: QualityHoldsReport | null;
      }>({
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        report: api<QualityHoldsReport>(`${tenantPath('/reports/inventory/quality-holds')}?${params}`),
      }, { warehouses: emptyMap(), report: null });
      if (!isLatest()) return;
      setWarehouses(data.warehouses);
      setReport(data.report);
      if (errors.length) {
        setError(errors.map((reason) => errorMessage(reason, uiText('Không tải được hàng tồn đang giữ QC.'))).join(' · '));
      }
    } catch (reason) {
      if (isLatest()) {
        setReport(null);
        setError(errorMessage(reason, uiText('Không tải được hàng tồn đang giữ QC.')));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [status, warehouse, latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { warehouses, report, error, setError, loading, load };
}
