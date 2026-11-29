import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';
import contractEnglish from '../contracts.en.ts';

export interface ContractWorkbenchState {
  contracts: RecordRow[];
  clauses: RecordRow[];
  amendments: RecordRow[];
  approvalRequests: RecordRow[];
  parties: Map<string, RecordRow>;
}

const t: TranslateFn = (text) => uiTextWith(text, contractEnglish);
const rows = (response: ListResponse<RecordRow> | null | undefined): RecordRow[] =>
  Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): ContractWorkbenchState => ({ contracts: [], clauses: [], amendments: [], approvalRequests: [], parties: new Map() });
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useContractWorkbenchData(workflowEnabled: boolean) {
  const [data, setData] = useState<ContractWorkbenchState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false): Promise<void> => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        contracts: can('contract.contract.read') ? loadAllResponse('contract.contract') : Promise.resolve(emptyResponse()),
        clauses: can('contract.clause.read') ? loadAllResponse('contract.clause') : Promise.resolve(emptyResponse()),
        amendments: can('contract.amendment.read') ? loadAllResponse('contract.amendment') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        approvalRequests: workflowEnabled && can('workflow-approval.approval_request.read')
          ? loadAllResponse('workflow-approval.approval_request') : Promise.resolve(emptyResponse()),
      }, { contracts: emptyResponse(), clauses: emptyResponse(), amendments: emptyResponse(), parties: emptyMap(), approvalRequests: emptyResponse() });
      if (!isCurrent()) return;
      setData({
        contracts: rows(reads.contracts).sort((a, b) => String(a.end_date || '9999-12-31').localeCompare(String(b.end_date || '9999-12-31')) || String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''))),
        clauses: rows(reads.clauses),
        amendments: rows(reads.amendments),
        parties: reads.parties,
        approvalRequests: rows(reads.approvalRequests),
      });
      if (errors.length) setError(errors.map((reason) => errorMessage(reason, t('Không tải được sổ hợp đồng.'))).join(' · '));
    } catch (reason) {
      if (isCurrent()) setError(t(errorMessage(reason, 'Không tải được sổ hợp đồng.')));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest, workflowEnabled]);

  useEffect(() => { load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
