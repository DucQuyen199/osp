import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { localDate as formatLocalDate, localDateTime as businessDateTime, localDateTimeToIso } from '../../../lib/dates.ts';
import { api, dataPath, session } from '../../../lib/api.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../../lib/idempotency.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import type { EducationWorkbenchData } from './useEducationWorkbenchData.ts';

export interface EducationEnrollmentFormState {
  class: string;
  student: string;
}

export interface EducationFeeFormState {
  student: string;
  enrollment: string;
  period: string;
  amount: string;
  due_date: string;
  note: string;
}

export interface EducationTuitionBatchFormState {
  class: string;
  period: string;
  due_date: string;
}

export interface EducationClassFormState {
  name: string;
  subject: string;
  teacher: string;
  teacher_employee: string;
  start_date: string;
  capacity: string;
  tuition: string;
}

export interface EducationStudentFormState {
  name: string;
  student_code: string;
  dob: string;
  guardian: string;
  phone: string;
  email: string;
}

export interface EducationSessionFormState {
  class: string;
  topic: string;
  starts_at: string;
  ends_at: string;
}

export interface PendingStudentParty {
  id: string;
  name: string;
}

const localDate = formatLocalDate;
const sessionDate = (): string => businessDateTime(new Date(Date.now() + 60 * 60 * 1000));

export function useEducationWorkbenchWorkflow({ data, t }: { data: EducationWorkbenchData; t: TranslateFn }) {
  const { classes, enrollments, students, sessions, attendance, grades, load } = data;
  const [selectedId, setSelectedId] = useState('');
  const [enrollmentForm, setEnrollmentForm] = useState<EducationEnrollmentFormState>({ class: '', student: '' });
  const [enrollmentClass, setEnrollmentClass] = useState('');
  const [gradeClass, setGradeClass] = useState('');
  const [gradeTerm, setGradeTerm] = useState('');
  const [gradeSubject, setGradeSubject] = useState('');
  const [feeForm, setFeeForm] = useState<EducationFeeFormState>({ student: '', enrollment: '', period: '', amount: '', due_date: '', note: '' });
  const [tuitionBatchForm, setTuitionBatchForm] = useState<EducationTuitionBatchFormState>({ class: '', period: '', due_date: localDate() });
  const [classForm, setClassForm] = useState<EducationClassFormState>({ name: '', subject: '', teacher: '', teacher_employee: '', start_date: '', capacity: '', tuition: '' });
  const [studentForm, setStudentForm] = useState<EducationStudentFormState>({ name: '', student_code: '', dob: '', guardian: '', phone: '', email: '' });
  const [pendingStudentParty, setPendingStudentParty] = useState<PendingStudentParty | null>(null);
  const [form, setForm] = useState<EducationSessionFormState>({ class: '', topic: '', starts_at: sessionDate(), ends_at: businessDateTime(new Date(Date.now() + 2 * 60 * 60 * 1000)) });
  const [busy, setBusy] = useState<boolean | string>(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function createRecord(qname: string, payload: Record<string, unknown>): Promise<RecordRow> {
    const scope = `${session.current()?.tenantId || ''}:create:${qname}`;
    const { key, fingerprint } = getPersistentIdempotencyRequest(scope, JSON.stringify(payload));
    const created = await api<RecordRow>(dataPath(qname), {
      method: 'POST', body: payload,
      headers: { 'idempotency-key': key },
    });
    clearPersistentIdempotencyRequest(scope, fingerprint);
    return created;
  }

  useEffect(() => {
    setForm((current) => ({ ...current, class: current.class || classes[0]?.id || '' }));
    setEnrollmentForm((current) => ({ ...current, class: current.class || classes[0]?.id || '', student: current.student || students.keys().next().value || '' }));
    setEnrollmentClass((current) => current || classes[0]?.id || '');
    setGradeClass((current) => current || classes[0]?.id || '');
    setSelectedId((current) => current && sessions.some((item) => item.id === current) ? current : sessions[0]?.id || '');
    setFeeForm((current) => ({ ...current, student: current.student || students.keys().next().value || '' }));
    setTuitionBatchForm((current) => ({
      ...current,
      class: classes.some((item) => item.id === current.class)
        ? current.class
        : classes.find((item) => item.tuition != null && compareDecimals(item.tuition || 0, '0') > 0)?.id || '',
    }));
  }, [classes, sessions, students]);

  const marks = useMemo(() => new Map(attendance.filter((item) => item.session === selectedId).map((item) => [String(item.enrollment), item])), [attendance, selectedId]);
  const gradeMap = useMemo(() => new Map(grades.filter((grade) => String(grade.term || '').trim().toLocaleLowerCase() === gradeTerm.trim().toLocaleLowerCase()
    && String(grade.subject || '').trim().toLocaleLowerCase() === gradeSubject.trim().toLocaleLowerCase()).map((grade) => [String(grade.enrollment), grade])), [grades, gradeSubject, gradeTerm]);

  async function createFee(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const enrollment = enrollments.find((item) => item.id === feeForm.enrollment);
      const body = {
        student: enrollment?.student || feeForm.student,
        ...(feeForm.enrollment ? { enrollment: feeForm.enrollment, period: feeForm.period.trim() } : { amount: String(feeForm.amount) }),
        ...(feeForm.due_date ? { due_date: feeForm.due_date } : {}),
        ...(feeForm.note.trim() ? { note: feeForm.note.trim() } : {}),
      };
      await createRecord('school.fee', body);
      setNotice(t('Đã tạo khoản học phí nháp. Kiểm tra thông tin rồi phát hành để tạo hóa đơn kế toán.'));
      setFeeForm((current) => ({ ...current, period: '', amount: '', note: '' })); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể tạo khoản học phí.')); }
    finally { setBusy(false); }
  }
  async function createTuitionBatch(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await createRecord('school.tuition_batch', { ...tuitionBatchForm, period: tuitionBatchForm.period.trim(), status: 'draft' });
      setNotice(t('Đã tạo đợt học phí nháp. Rà soát rồi chạy để tạo các khoản thu còn thiếu.'));
      setTuitionBatchForm((current) => ({ ...current, period: '' })); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể tạo đợt học phí.')); }
    finally { setBusy(false); }
  }
  async function generateTuitionBatch(batch: RecordRow): Promise<void> {
    setBusy(batch.id); setError(''); setNotice('');
    try {
      await api(dataPath('school.tuition_batch', batch.id, 'generated'), { method: 'POST' });
      setNotice(t('Đã tạo khoản học phí nháp cho các học viên đang ghi danh; khoản đã có được bỏ qua.')); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể chạy đợt học phí.')); await load(); }
    finally { setBusy(false); }
  }
  async function createClass(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const body = {
        name: classForm.name.trim(),
        ...(classForm.subject.trim() ? { subject: classForm.subject.trim() } : {}),
        ...(classForm.teacher.trim() ? { teacher: classForm.teacher.trim() } : {}),
        ...(classForm.teacher_employee ? { teacher_employee: classForm.teacher_employee } : {}),
        ...(classForm.start_date ? { start_date: classForm.start_date } : {}),
        ...(classForm.capacity ? { capacity: Number(classForm.capacity) } : {}),
        ...(classForm.tuition ? { tuition: String(classForm.tuition).trim() } : {}),
      };
      await createRecord('school.course_class', body);
      setNotice(t('Đã tạo lớp học.')); setClassForm({ name: '', subject: '', teacher: '', teacher_employee: '', start_date: '', capacity: '', tuition: '' }); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể tạo lớp học.')); }
    finally { setBusy(false); }
  }
  async function createStudent(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      let partyId = pendingStudentParty?.id;
      const partyPayload = {
        name: studentForm.name.trim(), kind: 'person', is_customer: true,
        ...(studentForm.phone.trim() ? { phone: studentForm.phone.trim() } : {}),
        ...(studentForm.email.trim() ? { email: studentForm.email.trim() } : {}),
      };
      const partyScope = `${session.current()?.tenantId || ''}:school.student-registration:party`;
      const partyRequest = { scope: partyScope, ...getPersistentIdempotencyRequest(partyScope, JSON.stringify(partyPayload)) };
      if (!partyId) {
        const party = await api<RecordRow>(dataPath('master-data.party'), {
          method: 'POST', body: partyPayload,
          headers: { 'idempotency-key': partyRequest.key },
        });
        partyId = party.id; setPendingStudentParty({ id: party.id, name: String(party.name || studentForm.name.trim()) });
      }
      const studentPayload = {
        party: partyId,
        ...(studentForm.student_code.trim() ? { student_code: studentForm.student_code.trim() } : {}),
        ...(studentForm.dob ? { dob: studentForm.dob } : {}),
        ...(studentForm.guardian.trim() ? { guardian: studentForm.guardian.trim() } : {}),
      };
      const studentScope = `${session.current()?.tenantId || ''}:school.student-registration:student`;
      const studentRequest = getPersistentIdempotencyRequest(studentScope, JSON.stringify(studentPayload));
      await api(dataPath('school.student'), {
        method: 'POST', body: studentPayload,
        headers: { 'idempotency-key': studentRequest.key },
      });
      clearPersistentIdempotencyRequest(studentScope, studentRequest.fingerprint);
      clearPersistentIdempotencyRequest(partyRequest.scope, partyRequest.fingerprint);
      setPendingStudentParty(null); setNotice(t('Đã tạo hồ sơ học viên.'));
      setStudentForm({ name: '', student_code: '', dob: '', guardian: '', phone: '', email: '' }); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể tạo hồ sơ học viên.')); }
    finally { setBusy(false); }
  }
  async function issueFee(fee: RecordRow): Promise<void> {
    setBusy(fee.id); setError(''); setNotice('');
    try { await api(dataPath('school.fee', fee.id, 'issued'), { method: 'POST' }); setNotice(t('Đã phát hành học phí và tạo hóa đơn phải thu trong cùng giao dịch.')); await load(); }
    catch (reason) { setError((reason as Error).message || t('Không thể phát hành học phí.')); await load(); }
    finally { setBusy(false); }
  }
  async function createSession(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const startsAt = localDateTimeToIso(form.starts_at); const endsAt = localDateTimeToIso(form.ends_at);
      if (!startsAt || !endsAt) throw new Error(t('Giờ học không hợp lệ trong múi giờ kinh doanh.'));
      await createRecord('school.class_session', { ...form, starts_at: startsAt, ends_at: endsAt, status: 'scheduled' });
      setNotice(t('Đã lên lịch buổi học.')); setForm((current) => ({ ...current, topic: '' })); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể lên lịch buổi học.')); }
    finally { setBusy(false); }
  }
  async function createEnrollment(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await createRecord('school.class_enrollment', { class: enrollmentForm.class, student: enrollmentForm.student, status: 'active' });
      setNotice(t('Student enrolled in the selected class.')); setEnrollmentForm((current) => ({ ...current, student: '' })); await load();
    } catch (reason) { setError((reason as Error).message || t('Could not enroll this student.')); }
    finally { setBusy(false); }
  }
  async function changeEnrollment(enrollment: RecordRow, action: 'dropped' | 'completed'): Promise<void> {
    setBusy(enrollment.id); setError(''); setNotice('');
    try {
      await api(dataPath('school.class_enrollment', enrollment.id, action), { method: 'POST' });
      setNotice(action === 'dropped' ? t('Enrollment withdrawn.') : t('Enrollment completed.')); await load();
    } catch (reason) { setError((reason as Error).message || t('Could not update this enrollment.')); }
    finally { setBusy(false); }
  }
  async function saveMark(enrollmentId: string, status: string): Promise<void> {
    setBusy(true); setError(''); setNotice('');
    try {
      const existing = marks.get(enrollmentId);
      if (existing) await api(dataPath('school.attendance', existing.id), { method: 'PATCH', body: { status } });
      else await createRecord('school.attendance', { session: selectedId, enrollment: enrollmentId, status });
      setNotice(t('Đã lưu điểm danh.')); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể lưu điểm danh.')); }
    finally { setBusy(false); }
  }
  async function saveGrade(enrollmentId: string, score: string): Promise<void> {
    const term = gradeTerm.trim(); const subject = gradeSubject.trim(); const numericScore = Number(score);
    if (!term || !subject || score === '' || !Number.isFinite(numericScore) || numericScore < 0 || numericScore > 100) { setError(t('Hãy nhập học kỳ, môn học và điểm từ 0 đến 100.')); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const existing = gradeMap.get(enrollmentId); const body = { enrollment: enrollmentId, term, subject, score: numericScore };
      if (existing) await api(dataPath('school.grade', existing.id), { method: 'PATCH', body: { term, subject, score: numericScore } });
      else await createRecord('school.grade', body);
      setNotice(t('Đã lưu điểm học viên.')); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể lưu điểm học viên.')); }
    finally { setBusy(false); }
  }
  async function transition(sessionRow: RecordRow, action: 'completed' | 'cancelled'): Promise<void> {
    setBusy(true); setError(''); setNotice('');
    try {
      await api(dataPath('school.class_session', sessionRow.id, action), { method: 'POST' });
      setNotice(action === 'completed' ? t('Đã chốt buổi học.') : t('Buổi học đã hủy.')); await load();
    } catch (reason) { setError((reason as Error).message || t('Không thể cập nhật buổi học.')); }
    finally { setBusy(false); }
  }

  return {
    selectedId, setSelectedId, enrollmentForm, setEnrollmentForm, enrollmentClass, setEnrollmentClass, gradeClass, setGradeClass,
    gradeTerm, setGradeTerm, gradeSubject, setGradeSubject, feeForm, setFeeForm, tuitionBatchForm, setTuitionBatchForm,
    classForm, setClassForm, studentForm, setStudentForm, pendingStudentParty, form, setForm,
    busy, error, notice, marks, gradeMap, createFee, createTuitionBatch, generateTuitionBatch, createClass, createStudent,
    issueFee, createSession, createEnrollment, changeEnrollment, saveMark, saveGrade, transition,
  };
}
