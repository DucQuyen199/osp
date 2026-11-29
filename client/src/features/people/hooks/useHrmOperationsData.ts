import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';

interface HrmOperationsDataset {
  employees: RecordRow[];
  employeeMap: Map<string, RecordRow>;
  departments: Map<string, RecordRow>;
  positions: Map<string, RecordRow>;
  leaveRequests: RecordRow[];
  attendance: RecordRow[];
  scheduleEntries: RecordRow[];
  schedulePatterns: RecordRow[];
  scheduleTemplates: RecordRow[];
  salaryRevisions: RecordRow[];
  allocations: RecordRow[];
  approvalRequests: RecordRow[];
}

export interface HrmOperationsData extends HrmOperationsDataset {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);
const emptyData = (): HrmOperationsDataset => ({
  employees: [], employeeMap: new Map(), departments: new Map(), positions: new Map(), leaveRequests: [], attendance: [],
  scheduleEntries: [], schedulePatterns: [], scheduleTemplates: [], salaryRevisions: [], allocations: [], approvalRequests: [],
});

export function useHrmOperationsData(
  attendanceDate: string,
  scheduleMonthStart: string,
  scheduleMonthEnd: string,
  workflowApproval: boolean,
): HrmOperationsData {
  const [data, setData] = useState<HrmOperationsDataset>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const emptyMap = (): Map<string, RecordRow> => new Map();
      const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
      const { data: reads, errors } = await loadIndependentData({
        employeeRes: can('hrm.employee.read') ? loadAllResponse<RecordRow>('hrm.employee') : Promise.resolve(emptyResponse()),
        leaveRes: can('hrm.leave_request.read') ? loadAllResponse<RecordRow>('hrm.leave_request') : Promise.resolve(emptyResponse()),
        attendanceRes: can('hrm.attendance.read') ? loadAllResponse<RecordRow>('hrm.attendance', { date: attendanceDate }) : Promise.resolve(emptyResponse()),
        revisionRes: can('hrm.salary_revision.read') ? loadAllResponse<RecordRow>('hrm.salary_revision') : Promise.resolve(emptyResponse()),
        allocationRes: can('hrm.leave_allocation.read') ? loadAllResponse<RecordRow>('hrm.leave_allocation') : Promise.resolve(emptyResponse()),
        scheduleRes: can('hrm.work_schedule_entry.read') ? loadAllResponse<RecordRow>('hrm.work_schedule_entry', { work_date__gte: scheduleMonthStart, work_date__lt: scheduleMonthEnd, sort: 'work_date' }) : Promise.resolve(emptyResponse()),
        patternRes: can('hrm.work_schedule_pattern.read') ? loadAllResponse<RecordRow>('hrm.work_schedule_pattern') : Promise.resolve(emptyResponse()),
        templateRes: can('hrm.work_schedule_template.read') ? loadAllResponse<RecordRow>('hrm.work_schedule_template') : Promise.resolve(emptyResponse()),
        departmentMap: can('hrm.department.read') ? loadRefs('hrm.department') : Promise.resolve(emptyMap()),
        positionMap: can('hrm.position.read') ? loadRefs('hrm.position') : Promise.resolve(emptyMap()),
        requestRes: workflowApproval && can('workflow-approval.approval_request.read') ? loadAllResponse<RecordRow>('workflow-approval.approval_request') : Promise.resolve(emptyResponse()),
      }, {
        employeeRes: emptyResponse(), leaveRes: emptyResponse(), attendanceRes: emptyResponse(), revisionRes: emptyResponse(), allocationRes: emptyResponse(), scheduleRes: emptyResponse(),
        patternRes: emptyResponse(), templateRes: emptyResponse(), departmentMap: emptyMap(), positionMap: emptyMap(), requestRes: emptyResponse(),
      });
      if (!isCurrent()) return;
      const { employeeRes, leaveRes, attendanceRes, revisionRes, allocationRes, scheduleRes, patternRes, templateRes, departmentMap, positionMap, requestRes } = reads;
      const employees = [...itemsOf(employeeRes)].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi'));
      setData({
        employees,
        employeeMap: new Map(employees.map((row) => [row.id, row])),
        departments: departmentMap,
        positions: positionMap,
        leaveRequests: [...itemsOf(leaveRes)].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))),
        attendance: [...itemsOf(attendanceRes)].sort((a, b) => String(a.check_in || '').localeCompare(String(b.check_in || ''))),
        scheduleEntries: [...itemsOf(scheduleRes)].sort((a, b) => String(a.work_date || '').localeCompare(String(b.work_date || ''))),
        schedulePatterns: [...itemsOf(patternRes)].sort((a, b) => String(b.start_date || '').localeCompare(String(a.start_date || ''))),
        scheduleTemplates: [...itemsOf(templateRes)].sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi')),
        salaryRevisions: [...itemsOf(revisionRes)].sort((a, b) => String(b.effective_from || '').localeCompare(String(a.effective_from || ''))),
        allocations: itemsOf(allocationRes),
        approvalRequests: itemsOf(requestRes),
      });
      const firstError = errors[0] as Error | undefined;
      setError(firstError?.message || (errors.length ? uiText('Một số dữ liệu nhân sự không tải được.') : ''));
    } catch (reason) {
      if (isCurrent()) setError((reason as Error).message || uiText('Không tải được dữ liệu nhân sự.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [attendanceDate, scheduleMonthEnd, scheduleMonthStart, workflowApproval, beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
