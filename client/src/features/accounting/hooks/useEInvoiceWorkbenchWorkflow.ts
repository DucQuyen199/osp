import { type Dispatch, type SetStateAction, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import type { RecordRow } from '../../../types/erp.ts';

export interface UseEInvoiceWorkbenchWorkflowParams {
  load: () => Promise<void>;
  clearLoadError: () => void;
}

export interface UseEInvoiceWorkbenchWorkflowResult {
  reason: string;
  setReason: Dispatch<SetStateAction<string>>;
  busy: string;
  error: string;
  notice: string;
  run: (row: RecordRow, action: string, success: string, operation?: () => Promise<unknown>) => Promise<void>;
  requestCancellation: (row: RecordRow) => void;
}

export function useEInvoiceWorkbenchWorkflow({
  load,
  clearLoadError,
}: UseEInvoiceWorkbenchWorkflowParams): UseEInvoiceWorkbenchWorkflowResult {
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function run(
    row: RecordRow,
    action: string,
    success: string,
    operation: () => Promise<unknown> = () => api(dataPath('einvoice.einvoice', row.id, action), { method: 'POST' }),
  ): Promise<void> {
    clearLoadError(); setBusy(`${row.id}:${action}`); setError(''); setNotice('');
    try {
      await operation();
      setNotice(success);
      await load();
    } catch (failure) {
      setError((failure as { message?: string })?.message || uiText('Không cập nhật được yêu cầu hóa đơn điện tử.'));
    } finally {
      setBusy('');
    }
  }

  function requestCancellation(row: RecordRow): void {
    const value = reason.trim();
    if (!value) { setError(uiText('Nhập lý do hủy theo quy trình nghiệp vụ trước khi gửi nhà cung cấp.')); return; }
    if (value.length > 2000) { setError(uiText('Lý do hủy không được vượt quá 2.000 ký tự.')); return; }
    void run(row, 'cancel_requested', uiText('Đã đưa yêu cầu hủy vào hàng đợi xử lý.'), async () => {
      await api(dataPath('einvoice.einvoice', row.id, 'cancel_requested'), { method: 'POST', body: { cancellation_reason: value } });
      setReason('');
    });
  }

  return { reason, setReason, busy, error, notice, run, requestCancellation };
}
