import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import performanceEnglish from '../performance.en.ts';

interface PerformanceDataset {
  objectives: RecordRow[];
  keyResults: RecordRow[];
  reviews: RecordRow[];
  employees: Map<string, RecordRow>;
}

export interface PerformanceWorkbenchData extends PerformanceDataset {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

const t = (text: string): string => uiTextWith(text, performanceEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): PerformanceDataset => ({
  objectives: [], keyResults: [], reviews: [], employees: new Map(),
});

/** Loads performance objectives, key results, reviews, and employee references independently. */
export function usePerformanceWorkbenchData(): PerformanceWorkbenchData {
  const [data, setData] = useState<PerformanceDataset>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        objectives: can('performance.objective.read') ? loadAllResponse<RecordRow>('performance.objective') : Promise.resolve(emptyResponse()),
        keyResults: can('performance.key_result.read') ? loadAllResponse<RecordRow>('performance.key_result') : Promise.resolve(emptyResponse()),
        reviews: can('performance.review.read') ? loadAllResponse<RecordRow>('performance.review') : Promise.resolve(emptyResponse()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
      }, {
        objectives: emptyResponse(), keyResults: emptyResponse(), reviews: emptyResponse(), employees: emptyMap(),
      });
      if (!isLatest()) return;
      const objectives = [...itemsOf(reads.objectives)].sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      const reviews = [...itemsOf(reads.reviews)].sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      setData({
        objectives,
        keyResults: itemsOf(reads.keyResults),
        reviews,
        employees: reads.employees,
      });
      if (errors.length) setError(errors.map((reason) => (reason as Error | undefined)?.message || t('Không tải được dữ liệu đánh giá hiệu suất.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError((reason as Error).message || t('Không tải được dữ liệu đánh giá hiệu suất.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { void load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
