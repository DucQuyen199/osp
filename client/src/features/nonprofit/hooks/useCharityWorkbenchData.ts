import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';
import charityEnglish from '../charity.en.ts';

const t = (text: string): string => uiTextWith(text, charityEnglish);
const itemsOf = <T,>(response: ListResponse<T> | null | undefined): T[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

export interface CharityWorkbenchData {
  programs: RecordRow[];
  beneficiaries: RecordRow[];
  donations: RecordRow[];
  disbursements: RecordRow[];
  parties: Map<string, RecordRow>;
  accounts: RecordRow[];
}

const emptyData = (): CharityWorkbenchData => ({
  programs: [],
  beneficiaries: [],
  donations: [],
  disbursements: [],
  parties: new Map(),
  accounts: [],
});

export interface UseCharityWorkbenchDataResult extends CharityWorkbenchData {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

export function useCharityWorkbenchData(): UseCharityWorkbenchDataResult {
  const [data, setData] = useState<CharityWorkbenchData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        programs: can('charity.program.read') ? loadAllResponse('charity.program') : Promise.resolve(emptyResponse()),
        beneficiaries: can('charity.beneficiary.read') ? loadAllResponse('charity.beneficiary') : Promise.resolve(emptyResponse()),
        donations: can('charity.donation.read') ? loadAllResponse('charity.donation') : Promise.resolve(emptyResponse()),
        disbursements: can('charity.disbursement.read') ? loadAllResponse('charity.disbursement') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        accounts: can('accounting.account.read') ? loadAllResponse('accounting.account') : Promise.resolve(emptyResponse()),
      }, {
        programs: emptyResponse(), beneficiaries: emptyResponse(), donations: emptyResponse(),
        disbursements: emptyResponse(), parties: emptyMap(), accounts: emptyResponse(),
      });
      if (!isCurrent()) return;
      setData({
        programs: itemsOf(reads.programs),
        beneficiaries: itemsOf(reads.beneficiaries),
        donations: itemsOf(reads.donations),
        disbursements: itemsOf(reads.disbursements),
        parties: reads.parties,
        accounts: itemsOf(reads.accounts).filter((row) => row.kind === 'expense'),
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được dữ liệu chương trình.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được dữ liệu chương trình.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
