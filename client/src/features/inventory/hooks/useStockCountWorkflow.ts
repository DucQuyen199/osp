import { type FormEvent, useEffect, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import { uiText } from '../../../lib/i18n.ts';
import { can } from '../../../lib/state.ts';
import type { DecimalLike, RecordRow } from '../../../types/erp.ts';

export interface StockCountLineDraft {
  rowId: string;
  product: string;
  lot: string;
  location: string;
  counted_qty: string;
  expected_qty?: DecimalLike;
  variance_qty?: DecimalLike;
}

export interface UseStockCountWorkflowParams {
  counts: RecordRow[];
  products: Map<string, RecordRow>;
  load: () => Promise<void>;
  setError: (message: string) => void;
}

const blankLine = (): StockCountLineDraft => ({ rowId: crypto.randomUUID(), product: '', lot: '', location: '', counted_qty: '' });
const cleanLines = (lines: StockCountLineDraft[]) => lines.map(({ product, lot, location, counted_qty }) => ({
  product,
  counted_qty: String(counted_qty),
  ...(lot ? { lot } : {}),
  ...(location ? { location } : {}),
}));
const action = (row: RecordRow, verb: string) => api(dataPath('inventory.stock_count', row.id, verb), { method: 'POST' });
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useStockCountWorkflow({ counts, products, load, setError }: UseStockCountWorkflowParams) {
  const [selectedId, setSelectedId] = useState('');
  const [warehouse, setWarehouse] = useState('');
  const [reason, setReason] = useState('cycle_count');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState<StockCountLineDraft[]>([blankLine()]);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    setSelectedId((current) => counts.some((row) => row.id === current) ? current : '');
  }, [counts]);

  const selected = counts.find((row) => row.id === selectedId);
  const editable = !selected || ['draft', 'rejected'].includes(selected.status || '');

  function startNew(): void {
    setSelectedId(''); setWarehouse(''); setReason('cycle_count'); setNote(''); setLines([blankLine()]);
    setError(''); setNotice('');
  }

  function openCount(row: RecordRow): void {
    setSelectedId(row.id); setWarehouse(row.warehouse || ''); setReason(row.reason || 'cycle_count'); setNote(row.note || '');
    const adjustmentLines = Array.isArray(row.adjustment_lines) ? row.adjustment_lines : [];
    setLines(adjustmentLines.map((line: Record<string, unknown>) => ({
      rowId: crypto.randomUUID(),
      product: String(line.product || ''),
      lot: String(line.lot || ''),
      location: String(line.location || ''),
      counted_qty: line.counted_qty == null ? '' : String(line.counted_qty),
      expected_qty: line.expected_qty as DecimalLike | undefined,
      variance_qty: line.variance_qty as DecimalLike | undefined,
    })));
    setError(''); setNotice('');
  }

  function changeWarehouse(value: string): void {
    setWarehouse(value);
    setLines((current) => current.map((line) => ({ ...line, location: '' })));
  }

  function updateLine(rowId: string, field: 'product' | 'lot' | 'location' | 'counted_qty', value: string): void {
    setLines((current) => current.map((line) => line.rowId === rowId
      ? { ...line, [field]: value, ...(field === 'product' ? { lot: '' } : {}) }
      : line));
  }
  function addLine(): void { setLines((current) => [...current, blankLine()]); }
  function removeLine(rowId: string): void { setLines((current) => current.filter((line) => line.rowId !== rowId)); }

  function validateForm(): string {
    if (!warehouse) return uiText('Chọn kho cần kiểm kê.');
    if (!lines.length) return uiText('Thêm ít nhất một dòng kiểm kê.');
    for (const [index, line] of lines.entries()) {
      if (!line.product) return `${uiText('Dòng')} ${index + 1}: ${uiText('chọn sản phẩm.')}`;
      let validCount = false;
      try { validCount = line.counted_qty !== '' && compareDecimals(line.counted_qty, 0) >= 0; } catch { validCount = false; }
      if (!validCount) return `${uiText('Dòng')} ${index + 1}: ${uiText('số lượng thực tế phải là số không âm.')}`;
      const product = products.get(line.product);
      if (product?.lot_tracked && !line.lot) return `${uiText('Dòng')} ${index + 1}: ${uiText('sản phẩm quản lý theo lô, cần chọn lô.')}`;
      const duplicate = lines.slice(0, index).some((other) => other.product === line.product
        && (other.lot || '') === (line.lot || '') && (other.location || '') === (line.location || ''));
      if (duplicate) return `${uiText('Dòng')} ${index + 1}: ${uiText('sản phẩm, lô và vị trí này đã được đếm.')}`;
    }
    return '';
  }

  async function run<T>(key: string, operation: () => Promise<T>, success?: string): Promise<T | null> {
    setBusy(key); setError(''); setNotice('');
    try {
      const result = await operation();
      if (success) setNotice(success);
      await load();
      return result;
    } catch (err) {
      setError(errorMessage(err, uiText('Thao tác kiểm kê không thành công.')));
      await load();
      return null;
    } finally { setBusy(''); }
  }

  async function saveDraft(): Promise<RecordRow | null> {
    const validation = validateForm();
    if (validation) { setError(validation); return null; }
    const body = { warehouse, reason, note: note.trim() || undefined, adjustment_lines: cleanLines(lines) };
    if (selected) return api<RecordRow>(dataPath('inventory.stock_count', selected.id), { method: 'PATCH', body });
    return api<RecordRow>(dataPath('inventory.stock_count'), { method: 'POST', body });
  }

  async function saveAndSubmit(): Promise<void> {
    if (!can('inventory.stock_count.create') || (selected && !can('inventory.stock_count.update'))) return;
    await run('submit', async () => {
      const saved = await saveDraft();
      if (!saved) throw new Error(uiText('Không lưu được bản kiểm kê.'));
      setSelectedId(saved.id);
      await action(saved, 'submitted');
      return saved;
    }, uiText('Đã chốt số đếm và gửi duyệt. Số tồn sổ được chụp tại thời điểm gửi để tính chênh lệch.'));
  }

  async function saveOnly(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (!can('inventory.stock_count.create') || (selected && !can('inventory.stock_count.update'))) return;
    await run('save', async () => {
      const saved = await saveDraft();
      if (!saved) throw new Error(uiText('Không lưu được bản kiểm kê.'));
      setSelectedId(saved.id);
      return saved;
    }, uiText('Đã lưu bản kiểm kê nháp.'));
  }

  async function decide(row: RecordRow, verb: 'approved' | 'rejected'): Promise<void> {
    const messages = {
      approved: uiText('Đã duyệt; chênh lệch đã được ghi thành biến động tồn kho.'),
      rejected: uiText('Đã từ chối; có thể mở lại bản kiểm kê để chỉnh số đếm.'),
    };
    await run(`${row.id}:${verb}`, () => action(row, verb), messages[verb]);
  }

  async function cancel(row: RecordRow): Promise<void> {
    await run(`${row.id}:cancelled`, () => action(row, 'cancelled'), uiText('Đã hủy bản kiểm kê.'));
  }

  return {
    selectedId, setSelectedId, selected, editable,
    warehouse, setWarehouse, reason, setReason, note, setNote, lines,
    busy, notice, startNew, openCount, changeWarehouse, updateLine, addLine, removeLine,
    saveOnly, saveAndSubmit, decide, cancel,
  };
}
