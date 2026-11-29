import { useEffect, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { api, dataPath, session } from '../../../lib/api.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../../lib/idempotency.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface LmsCourseFormState {
  title: string;
  description: string;
}

export interface LmsLessonFormState {
  title: string;
  content: string;
  required: boolean;
}

interface UseLmsWorkbenchWorkflowParams {
  courses: RecordRow[];
  parties: Map<string, RecordRow>;
  load: (quiet?: boolean) => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
}

export function useLmsWorkbenchWorkflow({ courses, parties, load, setError, t }: UseLmsWorkbenchWorkflowParams) {
  const [courseId, setCourseId] = useState('');
  const [courseForm, setCourseForm] = useState<LmsCourseFormState>({ title: '', description: '' });
  const [lessonForm, setLessonForm] = useState<LmsLessonFormState>({ title: '', content: '', required: true });
  const [learner, setLearner] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const [certificateLookup, setCertificateLookup] = useState('');
  const [printingCertificate, setPrintingCertificate] = useState('');

  useEffect(() => {
    setCourseId((id) => courses.some((course) => course.id === id) ? id : courses[0]?.id || '');
  }, [courses]);
  useEffect(() => {
    setLearner((id) => id && parties.has(id) ? id : [...parties.keys()][0] || '');
  }, [parties]);
  useEffect(() => {
    const clearPrinting = (): void => setPrintingCertificate('');
    window.addEventListener('afterprint', clearPrinting);
    return () => window.removeEventListener('afterprint', clearPrinting);
  }, []);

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

  async function run(key: string, operation: () => Promise<unknown>, message: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); await load(true); setNotice(t(message)); }
    catch (reason) { setError(t((reason as Error).message || 'Thao tác không thành công.')); }
    finally { setBusy(''); }
  }
  async function createCourse(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('course:create', async () => {
      const created = await createRecord('lms.course', { title: courseForm.title.trim(), ...(courseForm.description.trim() ? { description: courseForm.description.trim() } : {}) });
      setCourseId(created.id); setCourseForm({ title: '', description: '' });
    }, 'Đã tạo khóa học nháp.');
  }
  async function createLesson(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const selected = courses.find((course) => course.id === courseId);
    if (!selected) return;
    await run(`${courseId}:lesson`, async () => {
      await createRecord('lms.lesson', { course: courseId, title: lessonForm.title.trim(), ...(lessonForm.content.trim() ? { content: lessonForm.content.trim() } : {}), required: lessonForm.required });
      setLessonForm({ title: '', content: '', required: true });
    }, 'Đã thêm bài học.');
  }
  async function courseAction(course: RecordRow, action: 'published' | 'archived'): Promise<void> {
    const message = action === 'published' ? 'Đã mở khóa học để ghi danh.' : 'Đã lưu trữ khóa học.';
    await run(`${course.id}:${action}`, () => api(dataPath('lms.course', course.id, action), { method: 'POST' }), message);
  }
  async function enroll(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const selected = courses.find((course) => course.id === courseId);
    if (!selected || !learner) return;
    await run(`${courseId}:enroll`, () => createRecord('lms.enrollment', { course: courseId, learner }), 'Đã ghi danh học viên.');
  }
  async function completeLesson(enrollment: RecordRow, lesson: RecordRow): Promise<void> {
    await run(`${enrollment.id}:${lesson.id}`, () => createRecord('lms.lesson_progress', { enrollment: enrollment.id, lesson: lesson.id }), 'Đã ghi nhận hoàn thành bài học; tiến độ khóa học được cập nhật tự động.');
  }
  function printCertificate(certificate: RecordRow): void {
    setPrintingCertificate(certificate.id);
    window.setTimeout(() => window.print(), 50);
  }

  return {
    courseId, setCourseId, courseForm, setCourseForm, lessonForm, setLessonForm, learner, setLearner,
    busy, notice, certificateLookup, setCertificateLookup, printingCertificate,
    createCourse, createLesson, courseAction, enroll, completeLesson, printCertificate,
  };
}
