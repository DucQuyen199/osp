import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import fieldServiceEnglish from '../field-service.en.ts';

const t = (text: string): string => uiTextWith(text, fieldServiceEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

interface FieldServiceDataState {
  orders: RecordRow[];
  parties: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  units: Map<string, RecordRow>;
  warehouses: Map<string, RecordRow>;
  employees: Map<string, RecordRow>;
  invoices: RecordRow[];
  tickets: Map<string, RecordRow>;
}

const emptyData = (): FieldServiceDataState => ({
  orders: [], parties: emptyMap(), products: emptyMap(), units: emptyMap(), warehouses: emptyMap(),
  employees: emptyMap(), invoices: [], tickets: emptyMap(),
});

export interface UseFieldServiceDataResult extends FieldServiceDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

export function useFieldServiceData(): UseFieldServiceDataResult {
  const [data, setData] = useState<FieldServiceDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        orders: can('field-service.work_order.read') ? loadAllResponse('field-service.work_order') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(emptyMap()),
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
        tickets: can('helpdesk.ticket.read') ? loadAllResponse('helpdesk.ticket') : Promise.resolve(emptyResponse()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
      }, {
        orders: emptyResponse(), parties: emptyMap(), products: emptyMap(), units: emptyMap(), warehouses: emptyMap(),
        invoices: emptyResponse(), tickets: emptyResponse(), employees: emptyMap(),
      });
      if (!isCurrent()) return;
      setData({
        orders: itemsOf(reads.orders).sort((a, b) => String(b.scheduled_at || b.created_at || '').localeCompare(String(a.scheduled_at || a.created_at || ''))),
        parties: reads.parties,
        products: reads.products,
        units: reads.units,
        warehouses: reads.warehouses,
        employees: reads.employees,
        invoices: itemsOf(reads.invoices),
        tickets: new Map(itemsOf(reads.tickets).map((item) => [item.id, item])),
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được lệnh công việc.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || t('Không tải được lệnh công việc.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
