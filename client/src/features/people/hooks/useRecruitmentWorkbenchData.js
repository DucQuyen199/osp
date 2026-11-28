import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.js';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.js';
import { useLatestRequest } from '../../../lib/useLatestRequest.js';
import recruitmentEnglish from '../recruitment.en.js';

const t = (text) => uiTextWith(text, recruitmentEnglish);
const itemsOf = (response) => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = () => ({ items: [] });
const emptyMap = () => new Map();
const emptyData = () => ({
  jobs: [], candidates: [], applications: [], departments: new Map(), positions: new Map(),
});

/** Loads job openings, candidates, applications, and HR organization references independently. */
export function useRecruitmentWorkbenchData() {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        jobs: can('recruitment.job_opening.read') ? loadAllResponse('recruitment.job_opening') : Promise.resolve(emptyResponse()),
        candidates: can('recruitment.candidate.read') ? loadAllResponse('recruitment.candidate') : Promise.resolve(emptyResponse()),
        applications: can('recruitment.application.read') ? loadAllResponse('recruitment.application') : Promise.resolve(emptyResponse()),
        departments: can('hrm.department.read') ? loadRefs('hrm.department') : Promise.resolve(emptyMap()),
        positions: can('hrm.position.read') ? loadRefs('hrm.position') : Promise.resolve(emptyMap()),
      }, {
        jobs: emptyResponse(), candidates: emptyResponse(), applications: emptyResponse(),
        departments: emptyMap(), positions: emptyMap(),
      });
      if (!isLatest()) return;
      const jobs = itemsOf(reads.jobs).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      const candidates = itemsOf(reads.candidates).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
      const applications = itemsOf(reads.applications).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setData({
        jobs, candidates, applications, departments: reads.departments, positions: reads.positions,
      });
      if (errors.length) setError(errors.map((reason) => t(reason?.message || 'Không tải được dữ liệu tuyển dụng.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(t(reason.message || 'Không tải được dữ liệu tuyển dụng.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
