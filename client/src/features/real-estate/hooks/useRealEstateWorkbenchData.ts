import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import realEstateEnglish from '../real-estate.en.ts';

const t = (text: string): string => uiTextWith(text, realEstateEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });

interface RealEstateWorkbenchDataState {
  properties: RecordRow[];
  reservations: RecordRow[];
  viewings: RecordRow[];
  leases: RecordRow[];
  rentCycles: RecordRow[];
  invoices: RecordRow[];
  parties: Map<string, RecordRow>;
}

const emptyData = (): RealEstateWorkbenchDataState => ({
  properties: [], reservations: [], viewings: [], leases: [], rentCycles: [], invoices: [], parties: new Map(),
});

export interface UseRealEstateWorkbenchDataResult extends RealEstateWorkbenchDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

/** Owns property, rental, and accounting reads with independent fallbacks. */
export function useRealEstateWorkbenchData(): UseRealEstateWorkbenchDataResult {
  const [data, setData] = useState<RealEstateWorkbenchDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        properties: can('real-estate.property.read') ? loadAllResponse('real-estate.property') : Promise.resolve(emptyResponse()),
        reservations: can('real-estate.reservation.read') ? loadAllResponse('real-estate.reservation') : Promise.resolve(emptyResponse()),
        viewings: can('real-estate.viewing.read') ? loadAllResponse('real-estate.viewing') : Promise.resolve(emptyResponse()),
        leases: can('real-estate.lease.read') ? loadAllResponse('real-estate.lease') : Promise.resolve(emptyResponse()),
        rentCycles: can('real-estate.rent_cycle.read') ? loadAllResponse('real-estate.rent_cycle') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(new Map<string, RecordRow>()),
        invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
      }, {
        properties: emptyResponse(), reservations: emptyResponse(), viewings: emptyResponse(), leases: emptyResponse(),
        rentCycles: emptyResponse(), parties: new Map<string, RecordRow>(), invoices: emptyResponse(),
      });
      if (!isCurrent()) return;
      setData({
        properties: itemsOf(reads.properties), reservations: itemsOf(reads.reservations), viewings: itemsOf(reads.viewings),
        leases: itemsOf(reads.leases), rentCycles: itemsOf(reads.rentCycles), invoices: itemsOf(reads.invoices), parties: reads.parties,
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được dữ liệu bất động sản.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được dữ liệu bất động sản.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
