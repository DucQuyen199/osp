import { useEffect, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface ObjectiveFormState {
  title: string;
  owner: string;
  period: string;
}

export interface KeyResultFormState {
  title: string;
  target: string;
  unit: string;
}

export interface ReviewFormState {
  employee: string;
  reviewer: string;
  period: string;
  score: string;
  comment: string;
}

export interface ReviewEditState {
  period: string;
  reviewer: string;
  score: string;
  comment: string;
}

interface UsePerformanceWorkflowParams {
  load: (quiet?: boolean) => Promise<void>;
  selectedObjective: RecordRow | undefined;
  selectedReview: RecordRow | undefined;
  selectedReviewId: string;
  setSelectedObjectiveId: Dispatch<SetStateAction<string>>;
  setSelectedReviewId: Dispatch<SetStateAction<string>>;
  setReviewFilter: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
}

const emptyObjective: ObjectiveFormState = { title: '', owner: '', period: '' };
const emptyKeyResult: KeyResultFormState = { title: '', target: '', unit: '' };
const emptyReview: ReviewFormState = { employee: '', reviewer: '', period: '', score: '', comment: '' };
const emptyReviewEdit: ReviewEditState = { period: '', reviewer: '', score: '', comment: '' };

export function usePerformanceWorkflow({
  load, selectedObjective, selectedReview, selectedReviewId, setSelectedObjectiveId, setSelectedReviewId,
  setReviewFilter, setError, t,
}: UsePerformanceWorkflowParams) {
  const [objectiveForm, setObjectiveForm] = useState<ObjectiveFormState>(emptyObjective);
  const [keyResultForm, setKeyResultForm] = useState<KeyResultFormState>(emptyKeyResult);
  const [reviewForm, setReviewForm] = useState<ReviewFormState>(emptyReview);
  const [reviewEdit, setReviewEdit] = useState<ReviewEditState>(emptyReviewEdit);
  const [progress, setProgress] = useState<Record<string, string | number>>({});
  const [revisionNote, setRevisionNote] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setReviewEdit({
      period: String(selectedReview?.period || ''),
      reviewer: String(selectedReview?.reviewer || ''),
      score: selectedReview?.score != null ? String(selectedReview.score) : '',
      comment: String(selectedReview?.comment || ''),
    });
    setRevisionNote('');
  }, [selectedReviewId, selectedReview]);

  async function run<T>(key: string, operation: () => Promise<T>, success?: string): Promise<T | undefined> {
    setBusy(key); setError(''); setNotice('');
    try {
      const result = await operation();
      await load(true);
      if (success) setNotice(success);
      return result;
    } catch (reason) {
      setError((reason as Error).message || t('Thao tác không thành công.'));
      await load(true);
      return undefined;
    } finally { setBusy(''); }
  }

  async function createObjective(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('objective:create', async () => {
      const created = await api<RecordRow>(dataPath('performance.objective'), { method: 'POST', body: {
        title: objectiveForm.title.trim(), ...(objectiveForm.owner ? { owner: objectiveForm.owner } : {}),
        ...(objectiveForm.period.trim() ? { period: objectiveForm.period.trim() } : {}),
      } });
      setObjectiveForm((form) => ({ ...emptyObjective, owner: form.owner })); setSelectedObjectiveId(created.id);
      return created;
    }, t('Đã tạo mục tiêu.'));
  }

  async function createKeyResult(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selectedObjective) return;
    await run('key-result:create', async () => {
      await api(dataPath('performance.key_result'), { method: 'POST', body: {
        objective: selectedObjective.id, title: keyResultForm.title.trim(), target: Number(keyResultForm.target), current: 0,
        ...(keyResultForm.unit.trim() ? { unit: keyResultForm.unit.trim() } : {}),
      } });
      setKeyResultForm(emptyKeyResult);
    }, t('Đã thêm kết quả then chốt, tiến độ bắt đầu từ 0.'));
  }

  async function updateProgress(event: FormEvent<HTMLFormElement>, keyResult: RecordRow): Promise<void> {
    event.preventDefault();
    const value = Number(progress[keyResult.id] ?? keyResult.current ?? 0);
    await run(`${keyResult.id}:progress`, () => api(dataPath('performance.key_result', keyResult.id), { method: 'PATCH', body: { current: value } }), t('Đã cập nhật tiến độ kết quả then chốt.'));
  }

  async function createReview(event: FormEvent<HTMLFormElement>): Promise<RecordRow | undefined> {
    event.preventDefault();
    return run('review:create', async () => {
      const review = await api<RecordRow>(dataPath('performance.review'), { method: 'POST', body: {
        employee: reviewForm.employee, reviewer: reviewForm.reviewer || null,
        period: reviewForm.period.trim(), ...(reviewForm.score !== '' ? { score: Number(reviewForm.score) } : {}),
        ...(reviewForm.comment.trim() ? { comment: reviewForm.comment.trim() } : {}),
      } });
      setReviewForm((form) => ({ ...emptyReview, employee: form.employee }));
      setSelectedReviewId(review.id); setReviewFilter('all');
      return review;
    }, t('Đã tạo phiếu đánh giá nháp.'));
  }

  async function saveReview(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selectedReview) return;
    await run(`${selectedReview.id}:save`, () => api(dataPath('performance.review', selectedReview.id), { method: 'PATCH', body: {
      reviewer: reviewEdit.reviewer || null, period: reviewEdit.period.trim(),
      score: reviewEdit.score === '' ? null : Number(reviewEdit.score), comment: reviewEdit.comment.trim(),
    } }), t('Đã lưu nội dung đánh giá.'));
  }

  async function transition(review: RecordRow, action: string, message: string): Promise<void> {
    await run(`${review.id}:${action}`, () => api(dataPath('performance.review', review.id, action), { method: 'POST' }), message);
  }

  async function submitReview(review: RecordRow): Promise<void> {
    await run(`${review.id}:submitted`, () => api(dataPath('performance.review', review.id, 'submitted'), {
      method: 'POST', body: {
        period: reviewEdit.period.trim(), reviewer: reviewEdit.reviewer || null,
        score: reviewEdit.score === '' ? null : Number(reviewEdit.score), comment: reviewEdit.comment.trim(),
      },
    }), t('Đã gửi đánh giá; nội dung được khóa chờ nhân viên xác nhận.'));
  }

  async function returnReview(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selectedReview) return;
    await run(`${selectedReview.id}:returned`, () => api(dataPath('performance.review', selectedReview.id, 'returned'), {
      method: 'POST', body: { revision_note: revisionNote.trim() },
    }), t('Đã trả phiếu đánh giá kèm lý do cần chỉnh sửa.'));
  }

  return {
    objectiveForm, setObjectiveForm, keyResultForm, setKeyResultForm, reviewForm, setReviewForm,
    reviewEdit, setReviewEdit, progress, setProgress, revisionNote, setRevisionNote,
    busy, notice, createObjective, createKeyResult, updateProgress, createReview,
    saveReview, transition, submitReview, returnReview,
  };
}
