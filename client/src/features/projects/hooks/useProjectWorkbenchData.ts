import { useCallback, useEffect, useState, type Dispatch, type SetStateAction } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import projectEnglish from '../project.en.ts';

const t = (text: string): string => uiTextWith(text, projectEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

interface ProjectWorkbenchDataState {
  projects: RecordRow[];
  tasks: RecordRow[];
  dependencies: RecordRow[];
  timesheets: RecordRow[];
  parties: Map<string, RecordRow>;
  employees: Map<string, RecordRow>;
}

const emptyData = (): ProjectWorkbenchDataState => ({
  projects: [], tasks: [], dependencies: [], timesheets: [],
  parties: emptyMap(), employees: emptyMap(),
});

export interface UseProjectWorkbenchDataResult extends ProjectWorkbenchDataState {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

/** Loads projects, tasks, dependencies, timesheets, and reference directories independently. */
export function useProjectWorkbenchData(): UseProjectWorkbenchDataResult {
  const [data, setData] = useState<ProjectWorkbenchDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        projects: can('project.project.read') ? loadAllResponse('project.project') : Promise.resolve(emptyResponse()),
        tasks: can('project.task.read') ? loadAllResponse('project.task') : Promise.resolve(emptyResponse()),
        dependencies: can('project.task_dependency.read') ? loadAllResponse('project.task_dependency') : Promise.resolve(emptyResponse()),
        timesheets: can('project.timesheet.read') ? loadAllResponse('project.timesheet') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
      }, {
        projects: emptyResponse(), tasks: emptyResponse(), dependencies: emptyResponse(),
        timesheets: emptyResponse(), parties: emptyMap(), employees: emptyMap(),
      });
      if (!isLatest()) return;
      setData({
        projects: itemsOf(reads.projects),
        tasks: itemsOf(reads.tasks),
        dependencies: itemsOf(reads.dependencies),
        timesheets: itemsOf(reads.timesheets),
        parties: reads.parties,
        employees: reads.employees,
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được dữ liệu dự án.')).join(' · '));
      }
    } catch (reason) {
      if (isLatest()) setError((reason as { message?: string })?.message || t('Không tải được dữ liệu dự án.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { void load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
