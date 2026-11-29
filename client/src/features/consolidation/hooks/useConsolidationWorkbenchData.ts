import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, isAdmin, loadAllResponse, loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, UserInfo } from '../../../types/erp.ts';
import consolidationEnglish from '../consolidation.en.ts';

const t = (text: string): string => uiTextWith(text, consolidationEnglish);
const itemsOf = <T,>(response: ListResponse<T> | null | undefined): T[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });

export interface ConsolidationWorkbenchData {
  groups: RecordRow[];
  members: RecordRow[];
  shares: RecordRow[];
  grants: RecordRow[];
  currencies: RecordRow[];
  users: UserInfo[];
  eliminationJournals: RecordRow[];
  accounts: RecordRow[];
}

const emptyData = (): ConsolidationWorkbenchData => ({
  groups: [],
  members: [],
  shares: [],
  grants: [],
  currencies: [],
  users: [],
  eliminationJournals: [],
  accounts: [],
});

export interface UseConsolidationWorkbenchDataResult extends ConsolidationWorkbenchData {
  loading: boolean;
  dataError: string;
  load: (quiet?: boolean) => Promise<void>;
}

/** Loads company-group consolidation catalogs, consents, grants, eliminations, and accounts independently. */
export function useConsolidationWorkbenchData(): UseConsolidationWorkbenchDataResult {
  const [data, setData] = useState<ConsolidationWorkbenchData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setDataError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        groups: can('consolidation.company_group.read') ? loadAllResponse('consolidation.company_group') : Promise.resolve(emptyResponse()),
        members: can('consolidation.member.read') ? loadAllResponse('consolidation.member') : Promise.resolve(emptyResponse()),
        shares: can('consolidation.shared_company.read') ? loadAllResponse('consolidation.shared_company') : Promise.resolve(emptyResponse()),
        grants: can('consolidation.report_grant.read') ? loadAllResponse('consolidation.report_grant') : Promise.resolve(emptyResponse()),
        currencies: can('master-data.currency.read') ? loadAllResponse('master-data.currency') : Promise.resolve(emptyResponse()),
        users: isAdmin() ? api<UserInfo[]>(tenantPath('/users')) : Promise.resolve([] as UserInfo[]),
        eliminationJournals: can('consolidation.elimination_journal.read') ? loadAllResponse('consolidation.elimination_journal') : Promise.resolve(emptyResponse()),
        accounts: can('accounting.account.read') ? loadAllResponse('accounting.account') : Promise.resolve(emptyResponse()),
      }, {
        groups: emptyResponse(), members: emptyResponse(), shares: emptyResponse(), grants: emptyResponse(),
        currencies: emptyResponse(), users: [], eliminationJournals: emptyResponse(), accounts: emptyResponse(),
      });
      if (!isLatest()) return;
      setData({
        groups: itemsOf(reads.groups),
        members: itemsOf(reads.members),
        shares: itemsOf(reads.shares),
        grants: itemsOf(reads.grants),
        currencies: itemsOf(reads.currencies),
        users: Array.isArray(reads.users) ? reads.users : [],
        eliminationJournals: itemsOf(reads.eliminationJournals),
        accounts: itemsOf(reads.accounts),
      });
      if (errors.length) {
        setDataError(errors.map((reason) => (reason as { message?: string })?.message || t('Không tải được dữ liệu tập đoàn.')).join(' · '));
      }
    } catch (reason) {
      if (isLatest()) setDataError((reason as { message?: string })?.message || t('Không tải được dữ liệu tập đoàn.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { void load(); }, [load]);

  return { ...data, loading, dataError, load };
}
