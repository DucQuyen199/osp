import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import eventsEnglish from '../events.en.ts';

const t = (text: string): string => uiTextWith(text, eventsEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

interface EventsOperationsDataState {
  events: RecordRow[];
  tickets: RecordRow[];
  parties: Map<string, RecordRow>;
  taxes: Map<string, RecordRow>;
}

const emptyData = (): EventsOperationsDataState => ({
  events: [], tickets: [], parties: emptyMap(), taxes: emptyMap(),
});

export interface UseEventsOperationsDataResult extends EventsOperationsDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: () => Promise<void>;
}

export function useEventsOperationsData(): UseEventsOperationsDataResult {
  const [data, setData] = useState<EventsOperationsDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const { data: reads, errors } = await loadIndependentData({
        events: can('events.event.read') ? loadAllResponse('events.event') : Promise.resolve(emptyResponse()),
        tickets: can('events.ticket.read') ? loadAllResponse('events.ticket') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        taxes: can('master-data.tax.read') ? loadRefs('master-data.tax') : Promise.resolve(emptyMap()),
      }, {
        events: emptyResponse(), tickets: emptyResponse(), parties: emptyMap(), taxes: emptyMap(),
      });
      if (!isCurrent()) return;
      setData({
        events: itemsOf(reads.events).sort((a, b) => String(a.starts_at || '').localeCompare(String(b.starts_at || ''))),
        tickets: itemsOf(reads.tickets).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))),
        parties: reads.parties,
        taxes: reads.taxes,
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được danh sách sự kiện và vé.')).join(' · '));
      }
    } catch (reason) {
      if (!isCurrent()) return;
      setError(t((reason as { message?: string })?.message || 'Không tải được danh sách sự kiện và vé.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
