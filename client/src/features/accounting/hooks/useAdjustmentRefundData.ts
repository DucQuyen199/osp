import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from 'react';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow } from '../../../types/erp.ts';

const itemsOf = <T,>(response: ListResponse<T> | null | undefined): T[] => Array.isArray(response?.items) ? response.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();

export interface AdjustmentRefundData {
  notes: { credit: RecordRow[]; debit: RecordRow[] };
  invoices: RecordRow[];
  bills: RecordRow[];
  payments: RecordRow[];
  parties: Map<string, RecordRow>;
}

const emptyData = (): AdjustmentRefundData => ({
  notes: { credit: [], debit: [] },
  invoices: [],
  bills: [],
  payments: [],
  parties: new Map(),
});

export interface UseAdjustmentRefundDataResult extends AdjustmentRefundData {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: () => Promise<void>;
}

export function useAdjustmentRefundData(): UseAdjustmentRefundDataResult {
  const [data, setData] = useState<AdjustmentRefundData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const { data: reads, errors } = await loadIndependentData({
        credits: can('accounting.credit_note.read') ? loadAllResponse('accounting.credit_note') : Promise.resolve(emptyResponse()),
        debits: can('accounting.debit_note.read') ? loadAllResponse('accounting.debit_note') : Promise.resolve(emptyResponse()),
        invoices: can('accounting.invoice.read') ? loadAllResponse('accounting.invoice') : Promise.resolve(emptyResponse()),
        bills: can('accounting.bill.read') ? loadAllResponse('accounting.bill') : Promise.resolve(emptyResponse()),
        payments: can('accounting.payment.read') ? loadAllResponse('accounting.payment') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
      }, {
        credits: emptyResponse(), debits: emptyResponse(), invoices: emptyResponse(), bills: emptyResponse(),
        payments: emptyResponse(), parties: emptyMap(),
      });
      if (!isCurrent()) return;
      setData({
        notes: {
          credit: itemsOf(reads.credits).filter((row) => row.status === 'posted'),
          debit: itemsOf(reads.debits).filter((row) => row.status === 'posted'),
        },
        invoices: itemsOf(reads.invoices),
        bills: itemsOf(reads.bills),
        payments: itemsOf(reads.payments),
        parties: reads.parties,
      });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || uiText('Không tải được danh sách phiếu điều chỉnh.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || uiText('Không tải được danh sách phiếu điều chỉnh.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
