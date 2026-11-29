import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from 'react';
import { uiText } from '../../../lib/i18n.ts';
import { can, loadAll, loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { RecordRow } from '../../../types/erp.ts';

const emptyArray = (): RecordRow[] => [];
export const einvoiceTimestamp = (row: RecordRow): string =>
  row.updatedAt || row.updated_at || row.createdAt || row.created_at || '';

export interface EInvoiceWorkbenchData {
  rows: RecordRow[];
  invoices: Map<string, RecordRow>;
}

const emptyData = (): EInvoiceWorkbenchData => ({ rows: [], invoices: new Map() });

export interface UseEInvoiceWorkbenchDataResult extends EInvoiceWorkbenchData {
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: () => Promise<void>;
}

export function useEInvoiceWorkbenchData(): UseEInvoiceWorkbenchDataResult {
  const [data, setData] = useState<EInvoiceWorkbenchData>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const { data: reads, errors } = await loadIndependentData({
        rows: can('einvoice.einvoice.read') ? loadAll('einvoice.einvoice') : Promise.resolve(emptyArray()),
        invoices: can('accounting.invoice.read') ? loadAll('accounting.invoice') : Promise.resolve(emptyArray()),
      }, { rows: emptyArray(), invoices: emptyArray() });
      if (!isCurrent()) return;
      const rows = reads.rows.sort((a, b) => String(einvoiceTimestamp(b)).localeCompare(String(einvoiceTimestamp(a))));
      setData({ rows, invoices: new Map(reads.invoices.map((invoice) => [invoice.id, invoice])) });
      if (errors.length) {
        setError(errors.map((reason) => (reason as { message?: string })?.message || uiText('Không tải được danh sách hóa đơn điện tử.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as { message?: string })?.message || uiText('Không tải được danh sách hóa đơn điện tử.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest]);

  useEffect(() => { void load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
