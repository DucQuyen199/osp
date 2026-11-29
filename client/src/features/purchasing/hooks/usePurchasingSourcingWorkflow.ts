import { useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import { uiText } from '../../../lib/i18n.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface RfqQuoteLineDraft {
  product: string;
  qty: DecimalLike;
  price: string;
  uom?: string;
  uom_name?: string;
  tax?: string;
}

export interface RfqQuoteMetaDraft {
  quote_reference?: string;
  valid_until?: string;
}

interface UsePurchasingSourcingWorkflowArgs {
  requisitions: RecordRow[];
  load: (quiet?: boolean) => Promise<void>;
  setError: (message: string) => void;
  emailQueueEnabled: boolean;
}

const decimalInput = (value: DecimalLike | null | undefined): string =>
  String(value ?? '0').trim().replace(/^([+-]?)\./, (_, sign) => `${sign}0.`);
const isPositiveDecimal = (value: DecimalLike): boolean => {
  try { return compareDecimals(value, '0') > 0; } catch { return false; }
};

export function usePurchasingSourcingWorkflow({ requisitions, load, setError, emailQueueEnabled }: UsePurchasingSourcingWorkflowArgs) {
  const [selectedId, setSelectedId] = useState('');
  const [supplierId, setSupplierId] = useState('');
  const [responseDue, setResponseDue] = useState('');
  const [quoteDrafts, setQuoteDrafts] = useState<Record<string, RfqQuoteLineDraft[]>>({});
  const [quoteMeta, setQuoteMeta] = useState<Record<string, RfqQuoteMetaDraft>>({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setSelectedId((current) => (current && requisitions.some((row) => row.id === current) ? current : requisitions[0]?.id || ''));
  }, [requisitions]);

  async function run(key: string, operation: () => Promise<unknown>, success: string) {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); setNotice(success); await load(true); }
    catch (reason) { setError((reason as { message?: string })?.message || uiText('Không cập nhật được hồ sơ báo giá.')); await load(true); }
    finally { setBusy(''); }
  }

  async function createRfq(event: FormEvent<HTMLFormElement>, selected: RecordRow | undefined, winner: RecordRow | undefined) {
    event.preventDefault();
    if (!selected || !supplierId || winner) return;
    await run('rfq:create', async () => {
      await api(dataPath('purchasing.rfq'), {
        method: 'POST',
        body: {
          purchase_requisition: selected.id, supplier: supplierId, warehouse: selected.warehouse,
          department: selected.department || undefined, lines: selected.lines || [], quote_lines: [],
          response_due: responseDue || undefined,
        },
      });
      setSupplierId('');
    }, uiText('Đã lập hồ sơ RFQ cho nhà cung cấp. Gửi yêu cầu, sau đó ghi báo giá nhận được vào đúng hồ sơ.'));
  }

  async function saveQuote(row: RecordRow, lines: RfqQuoteLineDraft[]) {
    const normalizedLines = lines.map((line) => ({
      product: line.product, qty: decimalInput(line.qty), price: decimalInput(line.price),
      ...(line.uom ? { uom: line.uom } : {}), ...(line.tax ? { tax: line.tax } : {}),
    }));
    if (!normalizedLines.length || normalizedLines.some((line) => !isPositiveDecimal(line.price))) {
      setError(uiText('Nhập đơn giá lớn hơn 0 cho mọi dòng báo giá.')); return;
    }
    const meta = quoteMeta[row.id] || {};
    await run(`${row.id}:quoted`, async () => {
      const body: Record<string, unknown> = { quote_lines: normalizedLines };
      const quoteReference = meta.quote_reference ?? row.quote_reference;
      const validUntil = meta.valid_until ?? row.valid_until;
      if (quoteReference != null) body.quote_reference = String(quoteReference).trim() || null;
      if (validUntil != null) body.valid_until = validUntil || null;
      await api(dataPath('purchasing.rfq', row.id, 'quoted'), { method: 'POST', body });
    }, uiText('Đã lưu báo giá và đưa vào bảng so sánh.'));
  }

  async function rfqAction(row: RecordRow, verb: 'sent' | 'accepted' | 'rejected' | 'cancelled') {
    const messages: Record<string, string> = {
      sent: uiText(emailQueueEnabled
        ? 'RFQ đã được đánh dấu gửi và email mời báo giá đã xếp vào hàng đợi gửi.'
        : 'Đã ghi nhận yêu cầu báo giá đã gửi cho nhà cung cấp.'),
      accepted: uiText('Đã chọn báo giá. Đơn mua nháp đã được tạo; các báo giá cạnh tranh được đóng.'),
      rejected: uiText('Đã từ chối báo giá nhà cung cấp.'),
      cancelled: uiText('Đã hủy RFQ nháp.'),
    };
    await run(`${row.id}:${verb}`, () => api(dataPath('purchasing.rfq', row.id, verb), { method: 'POST' }), messages[verb]);
  }

  function selectRequisition(row: RecordRow) {
    setSelectedId(row.id);
    setSupplierId('');
  }

  return {
    selectedId, setSelectedId, supplierId, setSupplierId, responseDue, setResponseDue,
    quoteDrafts, setQuoteDrafts, quoteMeta, setQuoteMeta, busy, notice,
    createRfq, saveQuote, rfqAction, selectRequisition,
  };
}
