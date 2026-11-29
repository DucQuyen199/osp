import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import hotelEnglish from '../hotel.en.ts';

const t = (text: string): string => uiTextWith(text, hotelEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

interface HotelFrontDeskDataState {
  reservations: RecordRow[];
  parties: Map<string, RecordRow>;
  rooms: Map<string, RecordRow>;
  roomTypes: Map<string, RecordRow>;
  charges: RecordRow[];
  invoices: RecordRow[];
}

const emptyData = (): HotelFrontDeskDataState => ({
  reservations: [], parties: emptyMap(), rooms: emptyMap(), roomTypes: emptyMap(), charges: [], invoices: [],
});

export interface UseHotelFrontDeskDataResult extends HotelFrontDeskDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: () => Promise<void>;
}

export function useHotelFrontDeskData(accountingEnabled: boolean): UseHotelFrontDeskDataResult {
  const [data, setData] = useState<HotelFrontDeskDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const { data: reads, errors } = await loadIndependentData({
        reservations: can('hotel.reservation.read') ? loadAllResponse('hotel.reservation') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        rooms: can('hotel.room.read') ? loadRefs('hotel.room') : Promise.resolve(emptyMap()),
        roomTypes: can('hotel.room_type.read') ? loadRefs('hotel.room_type') : Promise.resolve(emptyMap()),
        charges: can('hotel.folio_charge.read') ? loadAllResponse('hotel.folio_charge') : Promise.resolve(emptyResponse()),
        invoices: accountingEnabled && can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
      }, {
        reservations: emptyResponse(), parties: emptyMap(), rooms: emptyMap(), roomTypes: emptyMap(),
        charges: emptyResponse(), invoices: emptyResponse(),
      });
      if (!isCurrent()) return;
      setData({
        reservations: itemsOf(reads.reservations).sort((a, b) => String(a.check_in || '').localeCompare(String(b.check_in || '')) || String(a.created_at || '').localeCompare(String(b.created_at || ''))),
        parties: reads.parties,
        rooms: reads.rooms,
        roomTypes: reads.roomTypes,
        charges: itemsOf(reads.charges),
        invoices: itemsOf(reads.invoices),
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được dữ liệu lễ tân.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được dữ liệu lễ tân.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [accountingEnabled, beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
