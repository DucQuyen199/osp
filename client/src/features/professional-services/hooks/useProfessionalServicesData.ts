import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import servicesEnglish from '../professional-services.en.ts';

const t = (text: string): string => uiTextWith(text, servicesEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

interface ProfessionalServicesDataState {
  cases: RecordRow[];
  notes: RecordRow[];
  timeEntries: RecordRow[];
  invoices: RecordRow[];
  parties: Map<string, RecordRow>;
}

const emptyData = (): ProfessionalServicesDataState => ({
  cases: [], notes: [], timeEntries: [], invoices: [], parties: emptyMap(),
});

export interface UseProfessionalServicesDataResult extends ProfessionalServicesDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

export function useProfessionalServicesData(): UseProfessionalServicesDataResult {
  const [data, setData] = useState<ProfessionalServicesDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        cases: can('case-management.case.read') ? loadAllResponse('case-management.case') : Promise.resolve(emptyResponse()),
        notes: can('case-management.case_note.read') ? loadAllResponse('case-management.case_note') : Promise.resolve(emptyResponse()),
        timeEntries: can('case-management.time_entry.read') ? loadAllResponse('case-management.time_entry') : Promise.resolve(emptyResponse()),
        invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
      }, { cases: emptyResponse(), notes: emptyResponse(), timeEntries: emptyResponse(), invoices: emptyResponse(), parties: emptyMap() });
      if (!isCurrent()) return;
      setData({
        cases: itemsOf(reads.cases).sort((a, b) => String(b.opened_on || '').localeCompare(String(a.opened_on || ''))),
        notes: itemsOf(reads.notes),
        timeEntries: itemsOf(reads.timeEntries),
        invoices: itemsOf(reads.invoices),
        parties: reads.parties,
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được hồ sơ vụ việc.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được hồ sơ vụ việc.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
