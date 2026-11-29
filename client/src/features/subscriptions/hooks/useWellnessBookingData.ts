import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import wellnessEnglish from '../wellness.en.ts';

interface WellnessBookingDataset {
  bookings: RecordRow[];
  resources: RecordRow[];
  services: RecordRow[];
  parties: Map<string, RecordRow>;
  invoices: RecordRow[];
  clinicPatients: RecordRow[];
}

export interface WellnessBookingData extends WellnessBookingDataset {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

const t = (text: string): string => uiTextWith(text, wellnessEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): WellnessBookingDataset => ({
  bookings: [], resources: [], services: [], parties: new Map(), invoices: [], clinicPatients: [],
});

/** Loads booking appointments, resources, services, customer/patient references, and invoices independently. */
export function useWellnessBookingData(healthcare: boolean): WellnessBookingData {
  const [data, setData] = useState<WellnessBookingDataset>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        bookings: can('booking.booking.read') ? loadAllResponse<RecordRow>('booking.booking') : Promise.resolve(emptyResponse()),
        resources: can('booking.resource.read') ? loadAllResponse<RecordRow>('booking.resource') : Promise.resolve(emptyResponse()),
        services: can('booking.service.read') ? loadAllResponse<RecordRow>('booking.service') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        invoices: can('accounting.invoice.read') ? loadAllResponse<RecordRow>('accounting.invoice') : Promise.resolve(emptyResponse()),
        clinicPatients: healthcare && can('clinic.patient.read') ? loadAllResponse<RecordRow>('clinic.patient') : Promise.resolve(emptyResponse()),
      }, {
        bookings: emptyResponse(), resources: emptyResponse(), services: emptyResponse(),
        parties: emptyMap(), invoices: emptyResponse(), clinicPatients: emptyResponse(),
      });
      if (!isLatest()) return;
      const bookings = [...itemsOf(reads.bookings)].sort((a, b) => String(a.starts_at || '').localeCompare(String(b.starts_at || '')));
      setData({
        bookings,
        resources: itemsOf(reads.resources),
        services: itemsOf(reads.services),
        parties: reads.parties,
        invoices: itemsOf(reads.invoices),
        clinicPatients: itemsOf(reads.clinicPatients),
      });
      if (errors.length) setError(errors.map((reason) => t((reason as Error | undefined)?.message || 'Không tải được lịch hẹn.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t((reason as Error).message || 'Không tải được lịch hẹn.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [healthcare, latestRequest]);

  useEffect(() => { void load(); }, [load, healthcare]);

  return { ...data, loading, error, setError, load };
}
