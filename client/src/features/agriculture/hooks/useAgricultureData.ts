import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import agricultureEnglish from '../agriculture.en.ts';

const t = (text: string): string => uiTextWith(text, agricultureEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });

interface AgricultureDataState {
  farms: RecordRow[];
  cycles: RecordRow[];
  harvests: RecordRow[];
  applications: RecordRow[];
  products: Map<string, RecordRow>;
  units: Map<string, RecordRow>;
  warehouses: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  lots: Map<string, RecordRow>;
}

export interface UseAgricultureDataResult extends AgricultureDataState {
  loading: boolean;
  error: string;
  load: () => Promise<void>;
}

export function useAgricultureData(): UseAgricultureDataResult {
  const [data, setData] = useState<AgricultureDataState>({
    farms: [], cycles: [], harvests: [], applications: [],
    products: emptyMap(), units: emptyMap(), warehouses: emptyMap(), parties: emptyMap(), lots: emptyMap(),
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const { data: reads, errors } = await loadIndependentData({
        farmResponse: can('agriculture.farm.read') ? loadAllResponse('agriculture.farm') : Promise.resolve(emptyResponse()),
        cycleResponse: can('agriculture.crop_cycle.read') ? loadAllResponse('agriculture.crop_cycle') : Promise.resolve(emptyResponse()),
        harvestResponse: can('agriculture.harvest.read') ? loadAllResponse('agriculture.harvest') : Promise.resolve(emptyResponse()),
        inputResponse: can('agriculture.input_application.read') ? loadAllResponse('agriculture.input_application') : Promise.resolve(emptyResponse()),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(emptyMap()),
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        lots: can('inventory.lot.read') ? loadRefs('inventory.lot') : Promise.resolve(emptyMap()),
      }, {
        farmResponse: emptyResponse(), cycleResponse: emptyResponse(), harvestResponse: emptyResponse(), inputResponse: emptyResponse(),
        products: emptyMap(), units: emptyMap(), warehouses: emptyMap(), parties: emptyMap(), lots: emptyMap(),
      });
      if (!isCurrent()) return;
      const cycles = itemsOf(reads.cycleResponse).sort((a, b) => String(a.expected_harvest || '9999').localeCompare(String(b.expected_harvest || '9999')));
      setData({
        farms: itemsOf(reads.farmResponse), cycles, harvests: itemsOf(reads.harvestResponse), applications: itemsOf(reads.inputResponse),
        products: reads.products, units: reads.units, warehouses: reads.warehouses, parties: reads.parties, lots: reads.lots,
      });
      const firstError = errors[0] as { message?: string } | undefined;
      setError(firstError?.message || (errors.length ? t('Một số dữ liệu nông nghiệp không tải được.') : ''));
    } catch (reason) {
      const message = (reason as { message?: string })?.message;
      if (isCurrent()) setError(message || t('Không tải được dữ liệu mùa vụ.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, load };
}
