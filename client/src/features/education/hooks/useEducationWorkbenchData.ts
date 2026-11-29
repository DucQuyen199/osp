import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import educationEnglish from '../education.en.ts';

const t = (text: string): string => uiTextWith(text, educationEnglish);
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);

export interface EducationDataset {
  classes: RecordRow[];
  enrollments: RecordRow[];
  students: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  employees: Map<string, RecordRow>;
  sessions: RecordRow[];
  attendance: RecordRow[];
  grades: RecordRow[];
  fees: RecordRow[];
  tuitionBatches: RecordRow[];
  invoices: RecordRow[];
}

export interface EducationWorkbenchData extends EducationDataset {
  loading: boolean;
  error: string;
  load: () => Promise<void>;
}

const emptyData = (): EducationDataset => ({
  classes: [], enrollments: [], students: new Map(), parties: new Map(), employees: new Map(), sessions: [], attendance: [],
  grades: [], fees: [], tuitionBatches: [], invoices: [],
});

export function useEducationWorkbenchData(): EducationWorkbenchData {
  const [data, setData] = useState<EducationDataset>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const emptyMap = (): Map<string, RecordRow> => new Map();
      const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
      const { data: reads, errors } = await loadIndependentData({
        classRes: can('school.course_class.read') ? loadAllResponse<RecordRow>('school.course_class') : Promise.resolve(emptyResponse()),
        enrollmentRes: can('school.class_enrollment.read') ? loadAllResponse<RecordRow>('school.class_enrollment') : Promise.resolve(emptyResponse()),
        studentRes: can('school.student.read') ? loadAllResponse<RecordRow>('school.student') : Promise.resolve(emptyResponse()),
        partyMap: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        employeeMap: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
        sessionRes: can('school.class_session.read') ? loadAllResponse<RecordRow>('school.class_session') : Promise.resolve(emptyResponse()),
        attendanceRes: can('school.attendance.read') ? loadAllResponse<RecordRow>('school.attendance') : Promise.resolve(emptyResponse()),
        gradeRes: can('school.grade.read') ? loadAllResponse<RecordRow>('school.grade') : Promise.resolve(emptyResponse()),
        feeRes: can('school.fee.read') ? loadAllResponse<RecordRow>('school.fee') : Promise.resolve(emptyResponse()),
        tuitionBatchRes: can('school.tuition_batch.read') ? loadAllResponse<RecordRow>('school.tuition_batch') : Promise.resolve(emptyResponse()),
        invoiceRes: can('accounting.invoice.read') ? loadAllResponse<RecordRow>('accounting.invoice') : Promise.resolve(emptyResponse()),
      }, {
        classRes: emptyResponse(), enrollmentRes: emptyResponse(), studentRes: emptyResponse(), partyMap: emptyMap(), employeeMap: emptyMap(), sessionRes: emptyResponse(),
        attendanceRes: emptyResponse(), gradeRes: emptyResponse(), feeRes: emptyResponse(), tuitionBatchRes: emptyResponse(), invoiceRes: emptyResponse(),
      });
      if (!isCurrent()) return;
      const { classRes, enrollmentRes, studentRes, partyMap, employeeMap, sessionRes, attendanceRes, gradeRes, feeRes, tuitionBatchRes, invoiceRes } = reads;
      const classes = itemsOf(classRes);
      const students = new Map(itemsOf(studentRes).map((student) => [student.id, student]));
      setData({
        classes,
        enrollments: itemsOf(enrollmentRes),
        students,
        parties: partyMap,
        employees: employeeMap,
        sessions: [...itemsOf(sessionRes)].sort((a, b) => String(b.starts_at || '').localeCompare(String(a.starts_at || ''))),
        attendance: itemsOf(attendanceRes),
        grades: itemsOf(gradeRes),
        fees: itemsOf(feeRes),
        tuitionBatches: itemsOf(tuitionBatchRes),
        invoices: itemsOf(invoiceRes),
      });
      const firstErr = errors[0] as Error | undefined;
      setError(firstErr?.message || (errors.length ? t('Một số dữ liệu lớp học không tải được.') : ''));
    } catch (reason) {
      if (isCurrent()) setError((reason as Error).message || t('Không tải được dữ liệu lớp học.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, load };
}
