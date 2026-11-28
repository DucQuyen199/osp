import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.js';
import { uiTextWith } from '../../../lib/i18n.js';
import { can, isAdmin, loadAllResponse, loadIndependentData } from '../../../lib/state.js';
import { useLatestRequest } from '../../../lib/useLatestRequest.js';
import consolidationEnglish from '../consolidation.en.js';

const t = (text) => uiTextWith(text, consolidationEnglish);
const itemsOf = (response) => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = () => ({ items: [] });
const emptyData = () => ({
  groups: [], members: [], shares: [], grants: [],
  currencies: [], users: [], eliminationJournals: [], accounts: [],
});

/** Loads company-group consolidation catalogs, consents, grants, eliminations, and accounts independently. */
export function useConsolidationWorkbenchData() {
  const [data, setData] = useState(emptyData);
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
        users: isAdmin() ? api(tenantPath('/users')) : Promise.resolve([]),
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
      if (errors.length) setDataError(errors.map((reason) => reason?.message || t('Không tải được dữ liệu tập đoàn.')).join(' · '));
    } catch (reason) {
      if (isLatest()) setDataError(reason.message || t('Không tải được dữ liệu tập đoàn.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest]);

  useEffect(() => { load(); }, [load]);

  return { ...data, loading, dataError, load };
}
