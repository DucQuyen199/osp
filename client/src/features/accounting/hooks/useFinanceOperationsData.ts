import { useCallback, useEffect, useState } from 'react';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { uiText } from '../../../lib/i18n.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';

const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

export interface UseFinanceOperationsDataResult {
  parties: Map<string, RecordRow>;
  accounts: RecordRow[];
  loans: RecordRow[];
  repayments: RecordRow[];
  policies: RecordRow[];
  claims: RecordRow[];
  invoices: RecordRow[];
  loading: boolean;
  loadError: string;
  load: () => Promise<void>;
}

export function useFinanceOperationsData(): UseFinanceOperationsDataResult {
  const [parties, setParties] = useState<Map<string, RecordRow>>(new Map());
  const [accounts, setAccounts] = useState<RecordRow[]>([]);
  const [loans, setLoans] = useState<RecordRow[]>([]);
  const [repayments, setRepayments] = useState<RecordRow[]>([]);
  const [policies, setPolicies] = useState<RecordRow[]>([]);
  const [claims, setClaims] = useState<RecordRow[]>([]);
  const [invoices, setInvoices] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setLoadError('');
    const { data, errors } = await loadIndependentData({
      parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
      accounts: can('accounting.account.read') ? loadAllResponse('accounting.account') : Promise.resolve(emptyResponse()),
      loans: can('lending.loan.read') ? loadAllResponse('lending.loan') : Promise.resolve(emptyResponse()),
      repayments: can('lending.repayment.read') ? loadAllResponse('lending.repayment') : Promise.resolve(emptyResponse()),
      policies: can('insurance.policy.read') ? loadAllResponse('insurance.policy') : Promise.resolve(emptyResponse()),
      claims: can('insurance.claim.read') ? loadAllResponse('insurance.claim') : Promise.resolve(emptyResponse()),
      invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
    }, {
      parties: emptyMap(), accounts: emptyResponse(), loans: emptyResponse(), repayments: emptyResponse(),
      policies: emptyResponse(), claims: emptyResponse(), invoices: emptyResponse(),
    });
    if (!isCurrent()) return;

    setParties(data.parties);
    setAccounts(data.accounts.items || []);
    setLoans((data.loans.items || []).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))));
    setRepayments(data.repayments.items || []);
    setPolicies(data.policies.items || []);
    setClaims(data.claims.items || []);
    setInvoices(data.invoices.items || []);
    setLoadError(errors.map((reason) => uiText((reason as { message?: string })?.message || 'Không tải được dữ liệu hồ sơ tài chính.')).join(' · '));
    setLoading(false);
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);

  return { parties, accounts, loans, repayments, policies, claims, invoices, loading, loadError, load };
}
