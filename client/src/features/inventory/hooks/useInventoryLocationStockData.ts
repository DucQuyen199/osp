import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface LocationStockItem {
  warehouseId: string;
  warehouse: string;
  locationId?: string | null;
  locationCode?: string | null;
  location?: string | null;
  productId: string;
  sku?: string | null;
  product: string;
  qty: DecimalLike;
  value: DecimalLike;
}

export interface LocationStockReport {
  itemCount: number;
  items: LocationStockItem[];
}

const emptyMap = (): Map<string, RecordRow> => new Map();
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useInventoryLocationStockData(warehouse: string) {
  const [warehouses, setWarehouses] = useState<Map<string, RecordRow>>(emptyMap);
  const [report, setReport] = useState<LocationStockReport | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const latestRequest = useLatestRequest();

  const load = useCallback(async (): Promise<void> => {
    const isLatest = latestRequest();
    setLoading(true);
    setError('');
    try {
      const params = new URLSearchParams();
      if (warehouse) params.set('warehouse', warehouse);
      const { data, errors } = await loadIndependentData<{
        warehouses: Map<string, RecordRow>;
        report: LocationStockReport | null;
      }>({
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        report: api<LocationStockReport>(`${tenantPath('/reports/inventory/location-stock')}?${params}`),
      }, { warehouses: emptyMap(), report: null });
      if (!isLatest()) return;
      setWarehouses(data.warehouses);
      setReport(data.report);
      if (errors.length) {
        setError(errors.map((reason) => errorMessage(reason, uiText('Không tải được tồn theo vị trí.'))).join(' · '));
      }
    } catch (reason) {
      if (isLatest()) {
        setReport(null);
        setError(errorMessage(reason, uiText('Không tải được tồn theo vị trí.')));
      }
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [warehouse, latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { warehouses, report, error, loading, load };
}
