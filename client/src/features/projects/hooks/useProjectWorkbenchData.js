import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.js';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.js';
import { useLatestRequest } from '../../../lib/useLatestRequest.js';
import projectEnglish from '../project.en.js';

const t = (text) => uiTextWith(text, projectEnglish);
const itemsOf = (response) => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = () => ({ items: [] });
const emptyMap = () => new Map();
const emptyData = () => ({
  projects: [], tasks: [], dependencies: [], timesheets: [],
  parties: new Map(), employees: new Map(),
});

/** Loads projects, tasks, dependencies, timesheets, and reference directories independently. */
export function useProjectWorkbenchData() {
  const [data, setData] = useState(emptyData);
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
      if (errors.length) setError(errors.map((reason) => reason?.message || t('Không tải được dữ liệu dự án.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setError(reason.message || t('Không tải được dữ liệu dự án.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { ...data, loading, error, setError, load };
}
