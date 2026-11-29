import { useEffect, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface JobFormState {
  title: string;
  department: string;
  position: string;
  headcount: string;
}

export interface CandidateFormState {
  name: string;
  email: string;
  phone: string;
}

export interface ApplicationFormState {
  job: string;
  candidate: string;
}

interface UseRecruitmentWorkflowParams {
  jobs: RecordRow[];
  candidates: RecordRow[];
  candidateById: Map<string, RecordRow>;
  load: (quiet?: boolean) => Promise<void>;
  setSelectedId: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
}

export const RECRUITMENT_STAGES = ['Sàng lọc hồ sơ', 'Phỏng vấn', 'Tham chiếu', 'Đề nghị tuyển dụng'] as const;
const action = (entity: string, row: RecordRow, verb: string): Promise<unknown> => api(dataPath(entity, row.id, verb), { method: 'POST' });

export function useRecruitmentWorkflow({ jobs, candidates, candidateById, load, setSelectedId, setError, t }: UseRecruitmentWorkflowParams) {
  const [jobForm, setJobForm] = useState<JobFormState>({ title: '', department: '', position: '', headcount: '' });
  const [candidateForm, setCandidateForm] = useState<CandidateFormState>({ name: '', email: '', phone: '' });
  const [applicationForm, setApplicationForm] = useState<ApplicationFormState>({ job: '', candidate: '' });
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setApplicationForm((form) => ({
      ...form,
      job: form.job || jobs.find((row) => row.status === 'open')?.id || '',
      candidate: form.candidate || candidates[0]?.id || '',
    }));
  }, [jobs, candidates]);

  async function run(key: string, operation: () => Promise<unknown>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); setNotice(t(success)); await load(true); }
    catch (reason) { setError(t((reason as Error).message || 'Thao tác không thành công.')); await load(true); }
    finally { setBusy(''); }
  }
  async function saveJob(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload = { title: jobForm.title.trim(), department: jobForm.department || undefined, position: jobForm.position || undefined, headcount: jobForm.headcount ? Number(jobForm.headcount) : undefined };
    await run('job:create', async () => {
      const row = await api<RecordRow>(dataPath('recruitment.job_opening'), { method: 'POST', body: payload });
      setJobForm({ title: '', department: '', position: '', headcount: '' });
      setApplicationForm((form) => ({ ...form, job: form.job || row.id }));
    }, 'Đã mở vị trí tuyển dụng.');
  }
  async function saveCandidate(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload = { name: candidateForm.name.trim(), email: candidateForm.email.trim() || undefined, phone: candidateForm.phone.trim() || undefined };
    await run('candidate:create', async () => {
      const row = await api<RecordRow>(dataPath('recruitment.candidate'), { method: 'POST', body: payload });
      setCandidateForm({ name: '', email: '', phone: '' });
      setApplicationForm((form) => ({ ...form, candidate: form.candidate || row.id }));
    }, 'Đã lưu hồ sơ ứng viên.');
  }
  async function createApplication(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const candidate = candidateById.get(applicationForm.candidate);
    if (!candidate) return;
    await run('application:create', async () => {
      const row = await api<RecordRow>(dataPath('recruitment.application'), { method: 'POST', body: { job: applicationForm.job, candidate: candidate.id, candidate_name: candidate.name, stage: RECRUITMENT_STAGES[0] } });
      await action('recruitment.application', row, 'applied');
      setSelectedId(row.id);
    }, 'Đã ghi nhận hồ sơ ứng tuyển ở vòng sàng lọc.');
  }
  async function updateStage(row: RecordRow, stage: string): Promise<void> {
    if (!stage || stage === row.stage) return;
    await run(`${row.id}:stage`, () => api(dataPath('recruitment.application', row.id), { method: 'PATCH', body: { stage } }), 'Đã cập nhật vòng tuyển dụng.');
  }
  async function decide(row: RecordRow, verb: 'hired' | 'rejected'): Promise<void> {
    const messages: Record<'hired' | 'rejected', string> = {
      hired: 'Đã tuyển ứng viên; hồ sơ nhân viên được tạo tự động trong HRM.',
      rejected: 'Đã từ chối hồ sơ và lưu lại lịch sử tuyển dụng.',
    };
    await run(`${row.id}:${verb}`, () => action('recruitment.application', row, verb), messages[verb]);
  }
  async function closeJob(row: RecordRow): Promise<void> {
    await run(`${row.id}:closed`, () => action('recruitment.job_opening', row, 'closed'), 'Đã đóng vị trí tuyển dụng.');
  }

  return {
    jobForm, setJobForm, candidateForm, setCandidateForm,
    applicationForm, setApplicationForm, busy, notice,
    saveJob, saveCandidate, createApplication, updateStage, decide, closeJob,
  };
}
