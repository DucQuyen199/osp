import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import maintenanceEnglish from '../maintenance.en.ts';

const t = (text: string): string => uiTextWith(text, maintenanceEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

interface MaintenanceWorkbenchDataState {
  plans: RecordRow[];
  requests: RecordRow[];
  assets: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  units: Map<string, RecordRow>;
  warehouses: Map<string, RecordRow>;
  technicians: Map<string, RecordRow>;
}

const emptyData = (): MaintenanceWorkbenchDataState => ({
  plans: [], requests: [], assets: emptyMap(), products: emptyMap(), units: emptyMap(), warehouses: emptyMap(), technicians: emptyMap(),
});

export interface UseMaintenanceWorkbenchDataResult extends MaintenanceWorkbenchDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

export function useMaintenanceWorkbenchData(): UseMaintenanceWorkbenchDataResult {
  const [data, setData] = useState<MaintenanceWorkbenchDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        plans: can('maintenance.maintenance_plan.read') ? loadAllResponse('maintenance.maintenance_plan') : Promise.resolve(emptyResponse()),
        requests: can('maintenance.maintenance_request.read') ? loadAllResponse('maintenance.maintenance_request') : Promise.resolve(emptyResponse()),
        assets: can('asset.asset.read') ? loadRefs('asset.asset') : Promise.resolve(emptyMap()),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(emptyMap()),
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        technicians: can('maintenance.maintenance_technician.read') ? loadRefs('maintenance.maintenance_technician') : Promise.resolve(emptyMap()),
      }, {
        plans: emptyResponse(), requests: emptyResponse(), assets: emptyMap(), products: emptyMap(), units: emptyMap(), warehouses: emptyMap(), technicians: emptyMap(),
      });
      if (!isCurrent()) return;
      const plans = itemsOf(reads.plans).sort((a, b) => String(a.next_due || '9999').localeCompare(String(b.next_due || '9999')));
      const requests = itemsOf(reads.requests).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setData({ plans, requests, assets: reads.assets, products: reads.products, units: reads.units, warehouses: reads.warehouses, technicians: reads.technicians });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được lịch bảo trì và lệnh công việc.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được lịch bảo trì và lệnh công việc.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
