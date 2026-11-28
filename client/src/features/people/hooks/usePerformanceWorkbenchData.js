import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.js';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.js';
import { useLatestRequest } from '../../../lib/useLatestRequest.js';
import performanceEnglish from '../performance.en.js';

const t = (text) => uiTextWith(text, performanceEnglish);
const itemsOf = (response) => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = () => ({ items: [] });
const emptyMap = () => new Map();
const emptyData = () => ({
  objectives: [], keyResults: [], reviews: [], employees: new Map(),
});

/** Loads performance objectives, key results, reviews, and employee references independently. */
export function usePerformanceWorkbenchData() {
  const [data, setData] = useState(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        objectives: can('performance.objective.read') ? loadAllResponse('performance.objective') : Promise.resolve(emptyResponse()),
        keyResults: can('performance.key_result.read') ? loadAllResponse('performance.key_result') : Promise.resolve(emptyResponse()),
        reviews: can('performance.review.read') ? loadAllResponse('performance.review') : Promise.resolve(emptyResponse()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
      }, {
        objectives: emptyResponse(), keyResults: emptyResponse(), reviews: emptyResponse(), employees: emptyMap(),
      });
      if (!isLatest()) return;
      const objectives = itemsOf(reads.objectives).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      const reviews = itemsOf(reads.reviews).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      setData({
        objectives,
        keyResults: itemsOf(reads.keyResults),
        reviews,
        employees: reads.employees,
      });
      if (errors.length) setError(errors.map((reason) => reason?.message || t('Không tải được dữ liệu đánh giá hiệu suất.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(reason.message || t('Không tải được dữ liệu đánh giá hiệu suất.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
