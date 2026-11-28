import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.js';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.js';
import { useLatestRequest } from '../../../lib/useLatestRequest.js';
import wellnessEnglish from '../wellness.en.js';

const t = (text) => uiTextWith(text, wellnessEnglish);
const itemsOf = (response) => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = () => ({ items: [] });
const emptyMap = () => new Map();
const emptyData = () => ({
  bookings: [], resources: [], services: [], parties: new Map(), invoices: [], clinicPatients: [],
});

/** Loads booking appointments, resources, services, customer/patient references, and invoices independently. */
export function useWellnessBookingData(healthcare) {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        bookings: can('booking.booking.read') ? loadAllResponse('booking.booking') : Promise.resolve(emptyResponse()),
        resources: can('booking.resource.read') ? loadAllResponse('booking.resource') : Promise.resolve(emptyResponse()),
        services: can('booking.service.read') ? loadAllResponse('booking.service') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
        clinicPatients: healthcare && can('clinic.patient.read') ? loadAllResponse('clinic.patient') : Promise.resolve(emptyResponse()),
      }, {
        bookings: emptyResponse(), resources: emptyResponse(), services: emptyResponse(),
        parties: emptyMap(), invoices: emptyResponse(), clinicPatients: emptyResponse(),
      });
      if (!isLatest()) return;
      const bookings = itemsOf(reads.bookings).sort((a, b) => String(a.starts_at || '').localeCompare(String(b.starts_at || '')));
      setData({
        bookings,
        resources: itemsOf(reads.resources),
        services: itemsOf(reads.services),
        parties: reads.parties,
        invoices: itemsOf(reads.invoices),
        clinicPatients: itemsOf(reads.clinicPatients),
      });
      if (errors.length) setError(errors.map((reason) => t(reason?.message || 'Không tải được lịch hẹn.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t(reason.message || 'Không tải được lịch hẹn.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [healthcare, latestRequest]);

  useEffect(() => { load(); }, [load, healthcare]);

  return { ...data, loading, error, setError, load };
}
