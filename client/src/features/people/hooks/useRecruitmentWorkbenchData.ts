import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import recruitmentEnglish from '../recruitment.en.ts';

interface RecruitmentDataset {
  jobs: RecordRow[];
  candidates: RecordRow[];
  applications: RecordRow[];
  departments: Map<string, RecordRow>;
  positions: Map<string, RecordRow>;
}

export interface RecruitmentWorkbenchData extends RecruitmentDataset {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

const t = (text: string): string => uiTextWith(text, recruitmentEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): RecruitmentDataset => ({
  jobs: [], candidates: [], applications: [], departments: new Map(), positions: new Map(),
});

/** Loads job openings, candidates, applications, and HR organization references independently. */
export function useRecruitmentWorkbenchData(): RecruitmentWorkbenchData {
  const [data, setData] = useState<RecruitmentDataset>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        jobs: can('recruitment.job_opening.read') ? loadAllResponse<RecordRow>('recruitment.job_opening') : Promise.resolve(emptyResponse()),
        candidates: can('recruitment.candidate.read') ? loadAllResponse<RecordRow>('recruitment.candidate') : Promise.resolve(emptyResponse()),
        applications: can('recruitment.application.read') ? loadAllResponse<RecordRow>('recruitment.application') : Promise.resolve(emptyResponse()),
        departments: can('hrm.department.read') ? loadRefs('hrm.department') : Promise.resolve(emptyMap()),
        positions: can('hrm.position.read') ? loadRefs('hrm.position') : Promise.resolve(emptyMap()),
      }, {
        jobs: emptyResponse(), candidates: emptyResponse(), applications: emptyResponse(),
        departments: emptyMap(), positions: emptyMap(),
      });
      if (!isLatest()) return;
      const jobs = [...itemsOf(reads.jobs)].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      const candidates = [...itemsOf(reads.candidates)].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
      const applications = [...itemsOf(reads.applications)].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setData({
        jobs, candidates, applications, departments: reads.departments, positions: reads.positions,
      });
      if (errors.length) setError(errors.map((reason) => t((reason as Error | undefined)?.message || 'Không tải được dữ liệu tuyển dụng.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t((reason as Error).message || 'Không tải được dữ liệu tuyển dụng.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { void load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
