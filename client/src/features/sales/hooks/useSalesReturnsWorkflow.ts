import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import { uiText } from '../../../lib/i18n.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface ReturnLotAllocation {
  lot: string;
  qty: string;
}

export interface EligibleReturnLine {
  key: string;
  product: string;
  price: string;
  uom?: string;
  uom_name?: string;
  uom_ratio: DecimalLike;
  discount_pct: string;
  tax: string | null;
  tax_rate: string;
  ordered: string;
  lotTracked: boolean;
  name: string;
  delivered: string;
  remaining: string;
}

interface UseSalesReturnsWorkflowArgs {
  orders: RecordRow[];
  returns: RecordRow[];
  invoices: RecordRow[];
  load: (quiet?: boolean) => Promise<void>;
  setError: (message: string) => void;
}

const action = (entity: string, row: RecordRow, verb: string) =>
  api(dataPath(entity, row.id, verb), { method: 'POST' });

export function useSalesReturnsWorkflow({ orders, returns, invoices, load, setError }: UseSalesReturnsWorkflowArgs) {
  const [orderId, setOrderId] = useState('');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [returnInvoiceId, setReturnInvoiceId] = useState('');
  const [linkedInvoiceId, setLinkedInvoiceId] = useState('');
  const [reason, setReason] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  const formOrder = orders.find((row) => row.id === orderId);
  const selected = returns.find((row) => row.id === selectedId);
  const selectedOrder = orders.find((row) => row.id === selected?.sales_order);
  const invoicesForOrder = (order: RecordRow | undefined): RecordRow[] => (order
    ? invoices.filter((invoice) => invoice.source === 'sales_order'
      && invoice.source_id === order.id
      && ['posted', 'partially_paid', 'partially_settled', 'paid', 'settled'].includes(invoice.status || ''))
    : []);
  const formInvoices = useMemo(() => invoicesForOrder(formOrder), [formOrder, invoices]);
  const selectedReturnInvoices = useMemo(() => invoicesForOrder(selectedOrder), [selectedOrder, invoices]);

  useEffect(() => {
    setOrderId((id) => (orders.some((row) => row.id === id && ['confirmed', 'partially_delivered', 'delivered'].includes(row.status || ''))
      ? id : orders.find((row) => ['confirmed', 'partially_delivered', 'delivered'].includes(row.status || ''))?.id || ''));
    setSelectedId((id) => (returns.some((row) => row.id === id) ? id : returns[0]?.id || ''));
  }, [orders, returns]);

  useEffect(() => {
    setReturnInvoiceId((current) => (formInvoices.some((invoice) => invoice.id === current)
      ? current : formInvoices.length === 1 ? formInvoices[0].id : ''));
  }, [orderId, formInvoices]);

  useEffect(() => {
    setLinkedInvoiceId((selected?.invoice as string | undefined) || (selectedReturnInvoices.length === 1 ? selectedReturnInvoices[0].id : ''));
  }, [selectedId, selected?.invoice, selectedReturnInvoices]);

  async function run(key: string, operation: () => Promise<unknown>, success: string) {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); setNotice(success); await load(true); }
    catch (err) { setError((err as { message?: string })?.message || uiText('Thao tác không thành công.')); await load(true); }
    finally { setBusy(''); }
  }

  async function createReturn(
    event: FormEvent<HTMLFormElement>,
    {
      formOrder: currentOrder,
      selectedInvoice,
      eligible,
      lotSelections = {},
    }: {
      formOrder: RecordRow | undefined;
      selectedInvoice: RecordRow | null;
      eligible: EligibleReturnLine[];
      lotSelections?: Record<string, ReturnLotAllocation[]>;
    },
  ) {
    event.preventDefault();
    if (!currentOrder) return;
    if (!selectedInvoice) { setError(uiText('Chọn một hóa đơn đã ghi sổ của đơn bán trước khi gửi duyệt phiếu trả.')); return; }
    if (eligible.some((line) => isPositive(quantities[line.key]) && compareDecimals(quantities[line.key], line.remaining) > 0)) {
      setError(uiText('Số lượng trả không được vượt số lượng còn đủ điều kiện trả.')); return;
    }
    const lines = eligible.map((line) => ({
      product: line.product, uom: line.uom || undefined, price: String(line.price),
      qty: String(quantities[line.key] || '0'), discount_pct: String(line.discount_pct),
      tax: line.tax, tax_rate: String(line.tax_rate),
      ...(line.lotTracked ? { lot_allocations: (lotSelections[line.key] || []).map((allocation) => ({ lot: allocation.lot, qty: String(allocation.qty || '0') })) } : {}),
    })).filter((line) => isPositive(line.qty));
    if (!lines.length || !reason.trim()) { setError(uiText('Nhập số lượng trả và lý do cho ít nhất một mặt hàng.')); return; }
    await run('return:create', async () => {
      const row = await api<RecordRow>(dataPath('sales.sales_return'), {
        method: 'POST',
        body: {
          sales_order: currentOrder.id, invoice: selectedInvoice.id, warehouse: currentOrder.warehouse || undefined,
          lines, reason: reason.trim(),
        },
      });
      setSelectedId(row.id); setReason(''); setQuantities({});
      await action('sales.sales_return', row, 'submitted');
    }, uiText('Đã lập và gửi duyệt phiếu trả. Số lượng được đối chiếu với hàng đã giao và các phiếu đang xử lý.'));
  }

  async function transition(row: RecordRow, verb: 'submitted' | 'approved' | 'rejected' | 'received' | 'cancelled') {
    const messages: Record<string, string> = {
      submitted: uiText('Đã gửi phiếu trả duyệt.'),
      approved: uiText('Đã duyệt phiếu trả; kho có thể tiếp nhận hàng.'),
      rejected: uiText('Đã từ chối phiếu trả.'),
      received: uiText('Đã nhập lại hàng và tạo credit note để điều chỉnh công nợ khách hàng.'),
      cancelled: uiText('Đã hủy phiếu trả.'),
    };
    await run(`${row.id}:${verb}`, () => action('sales.sales_return', row, verb), messages[verb]);
  }

  async function assignReturnInvoice(row: RecordRow) {
    if (!linkedInvoiceId) return;
    await run(`${row.id}:invoice`, () => api(dataPath('sales.sales_return', row.id), {
      method: 'PATCH', body: { invoice: linkedInvoiceId },
    }), uiText('Đã gắn hóa đơn gốc vào phiếu trả.'));
  }

  async function decideApproval(request: RecordRow, verb: 'approved' | 'rejected') {
    await run(`${request.id}:${verb}`, () => action('workflow-approval.approval_request', request, verb),
      uiText(verb === 'approved' ? 'Đã duyệt phiếu trả.' : 'Đã từ chối phiếu trả.'));
  }

  function changeOrder(value: string) { setOrderId(value); setQuantities({}); }
  function changeQuantity(key: string, value: string) { setQuantities((current) => ({ ...current, [key]: value })); }

  return {
    orderId, setOrderId, quantities, setQuantities, returnInvoiceId, setReturnInvoiceId,
    linkedInvoiceId, setLinkedInvoiceId, reason, setReason, selectedId, setSelectedId,
    busy, notice, formOrder, formInvoices, selected, selectedOrder, selectedReturnInvoices,
    changeOrder, changeQuantity, createReturn, transition,
    assignReturnInvoice, decideApproval,
  };
}

function isPositive(value: DecimalLike | null | undefined): boolean {
  try { return compareDecimals(value || 0, 0) > 0; } catch { return false; }
}
