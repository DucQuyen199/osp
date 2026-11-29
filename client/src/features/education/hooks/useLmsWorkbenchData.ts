import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import lmsEnglish from '../lms.en.ts';

interface LmsDataset {
  courses: RecordRow[];
  lessons: RecordRow[];
  enrollments: RecordRow[];
  progress: RecordRow[];
  certificates: RecordRow[];
  parties: Map<string, RecordRow>;
}

export interface LmsWorkbenchData extends LmsDataset {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

const t = (text: string): string => uiTextWith(text, lmsEnglish);
const rows = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): LmsDataset => ({ courses: [], lessons: [], enrollments: [], progress: [], certificates: [], parties: new Map() });

export function useLmsWorkbenchData(): LmsWorkbenchData {
  const [data, setData] = useState<LmsDataset>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        courses: can('lms.course.read') ? loadAllResponse<RecordRow>('lms.course') : Promise.resolve(emptyResponse()),
        lessons: can('lms.lesson.read') ? loadAllResponse<RecordRow>('lms.lesson') : Promise.resolve(emptyResponse()),
        enrollments: can('lms.enrollment.read') ? loadAllResponse<RecordRow>('lms.enrollment') : Promise.resolve(emptyResponse()),
        progress: can('lms.lesson_progress.read') ? loadAllResponse<RecordRow>('lms.lesson_progress') : Promise.resolve(emptyResponse()),
        certificates: can('lms.certificate.read') ? loadAllResponse<RecordRow>('lms.certificate') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
      }, {
        courses: emptyResponse(), lessons: emptyResponse(), enrollments: emptyResponse(), progress: emptyResponse(),
        certificates: emptyResponse(), parties: emptyMap(),
      });
      if (!isCurrent()) return;
      setData({
        courses: [...rows(reads.courses)].sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))),
        lessons: rows(reads.lessons),
        enrollments: rows(reads.enrollments),
        progress: rows(reads.progress),
        certificates: rows(reads.certificates),
        parties: reads.parties,
      });
      if (errors.length) setError(errors.map((reason) => (reason as Error | undefined)?.message || t('Không tải được dữ liệu đào tạo.')).join(' · '));
    } catch (reason) {
      if (isCurrent()) setError(t((reason as Error).message || 'Không tải được dữ liệu đào tạo.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
