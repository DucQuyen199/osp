import React from 'react';
import { statusLabel } from '../../../lib/i18n.ts';
import { can, recordLabel } from '../../../lib/state.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

const attendanceStatuses = ['present', 'absent', 'late', 'excused'] as const;

export interface EducationRosterRow {
  enrollment: RecordRow;
  student: RecordRow | undefined;
}

interface AttendanceRosterTableProps {
  roster: EducationRosterRow[];
  marks: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  busy: boolean;
  sessionStatus: string;
  attendanceLabels: Record<string, string>;
  onSave: (enrollmentId: string, status: string) => void | Promise<void>;
  t: TranslateFn;
}

export default function AttendanceRosterTable({
  roster, marks, parties, busy, sessionStatus, attendanceLabels, onSave, t,
}: AttendanceRosterTableProps) {
  return <div className="table-wrap"><table className="table">
    <thead><tr><th>{t('Mã học viên')}</th><th>{t('Học viên')}</th><th>{t('Trạng thái điểm danh')}</th><th>{t('Ghi nhận')}</th></tr></thead>
    <tbody>{roster.map(({ enrollment, student }) => {
      const mark = marks.get(enrollment.id);
      const canSaveMark = mark ? can('school.attendance.update') : can('school.attendance.create');
      const party = parties.get(String(student?.party || ''));
      const markStatus = String(mark?.status || '');
      return <tr key={enrollment.id}>
        <td>{student?.student_code || '—'}</td>
        <td>{party ? recordLabel('master-data.party', party) : t('Học viên')}</td>
        <td>{mark ? attendanceLabels[markStatus] || statusLabel(markStatus) : t('Chưa điểm danh')}</td>
        <td><div className="row wrap">{attendanceStatuses.map((status) => <button key={status} className={`btn btn-sm ${mark?.status === status ? 'btn-primary' : 'btn-secondary'}`} type="button" disabled={busy || sessionStatus !== 'scheduled' || !canSaveMark} onClick={() => void onSave(enrollment.id, status)}>{attendanceLabels[status]}</button>)}</div></td>
      </tr>;
    })}</tbody>
  </table></div>;
}
