import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import utilitiesEnglish from '../utilities.en.ts';

const t = (text: string): string => uiTextWith(text, utilitiesEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });

interface UtilitiesWorkbenchDataState {
  meters: RecordRow[];
  readings: RecordRow[];
  parties: Map<string, RecordRow>;
  bills: RecordRow[];
  invoices: RecordRow[];
}

const emptyData = (): UtilitiesWorkbenchDataState => ({
  meters: [], readings: [], parties: new Map(), bills: [], invoices: [],
});

export interface UseUtilitiesWorkbenchDataResult extends UtilitiesWorkbenchDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: () => Promise<void>;
}

/** Owns permission-gated utility meter, reading, billing, and reference reads. */
export function useUtilitiesWorkbenchData(): UseUtilitiesWorkbenchDataResult {
  const [data, setData] = useState<UtilitiesWorkbenchDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true); setError('');
    try {
      const { data: reads, errors } = await loadIndependentData({
        meters: can('utilities.meter.read') ? loadAllResponse('utilities.meter') : Promise.resolve(emptyResponse()),
        readings: can('utilities.meter_reading.read') ? loadAllResponse('utilities.meter_reading') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(new Map<string, RecordRow>()),
        bills: can('utilities.utility_bill.read') ? loadAllResponse('utilities.utility_bill') : Promise.resolve(emptyResponse()),
        invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
      }, {
        meters: emptyResponse(), readings: emptyResponse(), parties: new Map<string, RecordRow>(),
        bills: emptyResponse(), invoices: emptyResponse(),
      });
      if (!isCurrent()) return;
      setData({
        meters: itemsOf(reads.meters), readings: itemsOf(reads.readings), parties: reads.parties,
        bills: itemsOf(reads.bills), invoices: itemsOf(reads.invoices),
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được dữ liệu công tơ.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || t('Không tải được dữ liệu công tơ.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
