import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { app, can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import autoServiceEnglish from '../auto-service.en.ts';

const t = (text: string): string => uiTextWith(text, autoServiceEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

interface AutoServiceWorkshopDataState {
  vehicles: RecordRow[];
  orders: RecordRow[];
  parties: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  units: Map<string, RecordRow>;
  warehouses: Map<string, RecordRow>;
  invoices: RecordRow[];
}

const emptyData = (): AutoServiceWorkshopDataState => ({
  vehicles: [], orders: [], parties: emptyMap(), products: emptyMap(), units: emptyMap(), warehouses: emptyMap(), invoices: [],
});

export interface UseAutoServiceWorkshopDataResult extends AutoServiceWorkshopDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

/** Owns permission-gated workshop reads and their refresh/error lifecycle. */
export function useAutoServiceWorkshopData(): UseAutoServiceWorkshopDataResult {
  const [data, setData] = useState<AutoServiceWorkshopDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const showInvoices = Boolean(app.meta?.modules?.some((module) => module.id === 'accounting') && can('accounting.invoice.read'));
      const { data: reads, errors } = await loadIndependentData({
        vehicles: can('auto-service.vehicle.read') ? loadAllResponse('auto-service.vehicle') : Promise.resolve(emptyResponse()),
        orders: can('auto-service.repair_order.read') ? loadAllResponse('auto-service.repair_order') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(emptyMap()),
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        invoices: showInvoices ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
      }, {
        vehicles: emptyResponse(), orders: emptyResponse(), parties: emptyMap(), products: emptyMap(),
        units: emptyMap(), warehouses: emptyMap(), invoices: emptyResponse(),
      });
      if (isCurrent()) {
        const vehicles = itemsOf(reads.vehicles).sort((a, b) => String(a.plate || '').localeCompare(String(b.plate || '')));
        const orders = itemsOf(reads.orders).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
        setData({ vehicles, orders, parties: reads.parties, products: reads.products, units: reads.units, warehouses: reads.warehouses, invoices: itemsOf(reads.invoices) });
        if (errors.length) {
          setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được dữ liệu xưởng sửa chữa.')).join(' · '));
        }
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được dữ liệu xưởng sửa chữa.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
