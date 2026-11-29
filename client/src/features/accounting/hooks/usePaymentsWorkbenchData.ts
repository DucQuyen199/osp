import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from 'react';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';

const rows = <T,>(response: ListResponse<T> | null | undefined): T[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

export interface PaymentsWorkbenchData {
  transactions: RecordRow[];
  refunds: RecordRow[];
  parties: Map<string, RecordRow>;
  invoices: Map<string, RecordRow>;
  bills: Map<string, RecordRow>;
}

const emptyData = (): PaymentsWorkbenchData => ({
  transactions: [],
  refunds: [],
  parties: new Map(),
  invoices: new Map(),
  bills: new Map(),
});

export interface UsePaymentsWorkbenchDataResult extends PaymentsWorkbenchData {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: (quiet?: boolean) => Promise<void>;
}

export function usePaymentsWorkbenchData(): UsePaymentsWorkbenchDataResult {
  const [data, setData] = useState<PaymentsWorkbenchData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        transactions: can('payments.payment_txn.read') ? loadAllResponse('payments.payment_txn') : Promise.resolve(emptyResponse()),
        refunds: can('payments.payment_refund.read') ? loadAllResponse('payments.payment_refund') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        invoices: can('accounting.invoice.read') ? loadRefs('accounting.invoice') : Promise.resolve(emptyMap()),
        bills: can('accounting.bill.read') ? loadRefs('accounting.bill') : Promise.resolve(emptyMap()),
      }, {
        transactions: emptyResponse(), refunds: emptyResponse(), parties: emptyMap(), invoices: emptyMap(), bills: emptyMap(),
      });
      if (!isCurrent()) return;
      setData({
        transactions: rows(reads.transactions).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))),
        refunds: rows(reads.refunds).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))),
        parties: reads.parties,
        invoices: reads.invoices,
        bills: reads.bills,
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || uiText('Không tải được giao dịch thanh toán.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || uiText('Không tải được giao dịch thanh toán.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
