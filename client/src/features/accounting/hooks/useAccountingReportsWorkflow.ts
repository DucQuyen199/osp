import { type Dispatch, type SetStateAction, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';

export interface FxJournalDraftInfo {
  id: string;
  status: string;
  existing?: boolean;
}

export interface UseAccountingReportsWorkflowParams {
  asOf: string;
  load: () => Promise<void>;
}

export interface UseAccountingReportsWorkflowResult {
  fxMemo: string;
  setFxMemo: Dispatch<SetStateAction<string>>;
  fxJournal: FxJournalDraftInfo | null;
  postingFx: boolean;
  error: string;
  createFxDraft: () => Promise<void>;
}

export function useAccountingReportsWorkflow({ asOf, load }: UseAccountingReportsWorkflowParams): UseAccountingReportsWorkflowResult {
  const [fxMemo, setFxMemo] = useState('Đánh giá lại công nợ ngoại tệ');
  const [fxJournal, setFxJournal] = useState<FxJournalDraftInfo | null>(null);
  const [postingFx, setPostingFx] = useState(false);
  const [error, setError] = useState('');

  async function createFxDraft(): Promise<void> {
    setPostingFx(true); setError(''); setFxJournal(null);
    try {
      const result = await api<{ journal?: { id: string; status?: string }; journalId?: string; status?: string; existing?: boolean }>(
        tenantPath('/reports/accounting/fx-revaluation-journals'),
        { method: 'POST', body: { asOf, memo: fxMemo } },
      );
      const journal = result.journal || null;
      const id = journal?.id || result.journalId || '';
      setFxJournal({ id, status: journal?.status || result.status || 'draft', existing: result.existing });
      await load();
    } catch (reason) {
      setError((reason as { message?: string })?.message || uiText('Không tạo được bút toán đánh giá lại ngoại tệ nháp.'));
    } finally {
      setPostingFx(false);
    }
  }

  return { fxMemo, setFxMemo, fxJournal, postingFx, error, createFxDraft };
}
