import { useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { localDate } from '../../../lib/dates.ts';
import { api, dataPath, session } from '../../../lib/api.ts';
import { textDialog } from '../../../lib/feedback.ts';
import { addDecimals, compareDecimals, normalizeDecimal, subtractDecimals } from '../../../lib/decimal.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../../lib/idempotency.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface PharmacyPrescriptionFormState {
  prescription_no: string;
  party: string;
  prescriber: string;
  prescriber_license: string;
  issued_at: string;
  valid_until: string;
  notes: string;
}

export interface PharmacyPrescriptionLine {
  rowId: string;
  product: string;
  uom: string;
  qty: string;
  dosage: string;
}

export interface PharmacyDisposalDraft {
  qty?: string;
  note?: string;
}

interface UsePharmacyWorkbenchWorkflowParams {
  products: RecordRow[];
  returnDispositions: RecordRow[];
  setReturnDispositions: Dispatch<SetStateAction<RecordRow[]>>;
  load: () => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
}

const today = localDate;
const newLine = (): PharmacyPrescriptionLine => ({ rowId: crypto.randomUUID(), product: '', uom: '', qty: '1', dosage: '' });
const emptyForm = (): PharmacyPrescriptionFormState => ({
  prescription_no: '', party: '', prescriber: '', prescriber_license: '', issued_at: today(), valid_until: today(), notes: '',
});

export function usePharmacyWorkbenchWorkflow({
  products,
  returnDispositions,
  setReturnDispositions,
  load,
  setError,
  t,
}: UsePharmacyWorkbenchWorkflowParams) {
  const [disposalDrafts, setDisposalDrafts] = useState<Record<string, PharmacyDisposalDraft>>({});
  const [editingId, setEditingId] = useState('');
  const [form, setForm] = useState<PharmacyPrescriptionFormState>(emptyForm);
  const [lines, setLines] = useState<PharmacyPrescriptionLine[]>([newLine()]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  const updateForm = (field: keyof PharmacyPrescriptionFormState, value: string): void => {
    setForm((current) => ({ ...current, [field]: value }));
  };
  const updateLine = (index: number, field: keyof Omit<PharmacyPrescriptionLine, 'rowId'>, value: string): void => {
    setLines((current) => current.map((line, i) => i === index
      ? { ...line, [field]: value, ...(field === 'product' ? { uom: String(products.find((product) => product.id === value)?.uom || '') } : {}) }
      : line));
  };
  const addLine = (): void => setLines((current) => [...current, newLine()]);
  const removeLine = (index: number): void => setLines((current) => current.filter((_, row) => row !== index));

  async function createPrescription(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const items = lines.filter((line) => line.product).map((line) => ({
        product: line.product,
        qty: String(line.qty),
        ...(line.uom ? { uom: line.uom } : {}),
        dosage: line.dosage.trim(),
      }));
      const payload = { ...form, prescription_no: form.prescription_no.trim(), items };
      if (editingId) await api(dataPath('pharmacy.prescription', editingId), { method: 'PATCH', body: payload });
      else await api(dataPath('pharmacy.prescription'), { method: 'POST', body: { ...payload, status: 'draft' } });
      const wasEditing = Boolean(editingId);
      setEditingId(''); setForm(emptyForm()); setLines([newLine()]);
      setNotice(t(wasEditing ? 'Đã cập nhật đơn thuốc nháp. Hãy đối chiếu lại bản gốc trước khi xác minh.' : 'Đã lưu đơn thuốc ở trạng thái nháp. Hãy đối chiếu bản gốc rồi xác minh.'));
      await load();
    } catch (reason) { setError(t((reason as Error).message || 'Không lưu được đơn thuốc.')); }
    finally { setBusy(false); }
  }

  function editPrescription(prescription: RecordRow): void {
    setEditingId(prescription.id);
    setForm({
      prescription_no: String(prescription.prescription_no || ''),
      party: String(prescription.party || ''),
      prescriber: String(prescription.prescriber || ''),
      prescriber_license: String(prescription.prescriber_license || ''),
      issued_at: String(prescription.issued_at || today()),
      valid_until: String(prescription.valid_until || today()),
      notes: String(prescription.notes || ''),
    });
    const rawItems = Array.isArray(prescription.items) ? (prescription.items as RecordRow[]) : [];
    setLines(rawItems.map((item) => ({
      rowId: crypto.randomUUID(),
      product: String(item.product || ''),
      uom: String(item.uom || ''),
      qty: String(item.qty ?? ''),
      dosage: String(item.dosage || ''),
    })));
    setError(''); setNotice('');
    document.getElementById('pharmacy-prescription-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('pharmacy-prescription-number')?.focus({ preventScroll: true });
  }

  function cancelEdit(): void {
    setEditingId(''); setForm(emptyForm()); setLines([newLine()]); setError(''); setNotice('');
  }

  async function transition(prescription: RecordRow, action: 'verified' | 'cancelled'): Promise<void> {
    setBusy(true); setError(''); setNotice('');
    try {
      await api(dataPath('pharmacy.prescription', prescription.id, action), { method: 'POST' });
      setNotice(action === 'verified'
        ? `${t('Đã xác minh đơn')} ${prescription.prescription_no}${t('. Có thể chọn đơn này tại quầy POS.')}`
        : t('Đã hủy đơn thuốc.'));
      await load();
    } catch (reason) { setError(t((reason as Error).message || 'Không cập nhật được trạng thái đơn thuốc.')); }
    finally { setBusy(false); }
  }

  async function failReturnedMedicine(inspection: RecordRow): Promise<void> {
    const note = await textDialog({
      title: t('Xác nhận thuốc trả không đạt'),
      message: t('Ghi rõ đánh giá tình trạng thuốc. Thuốc khách trả không được giải phóng để bán lại.'),
      label: t('Lý do không đạt'),
      minLength: 5,
      maxLength: 500,
      confirmLabel: t('Cách ly'),
    });
    if (!note) return;
    setBusy(true); setError(''); setNotice('');
    try {
      await api(dataPath('quality.inspection', inspection.id), { method: 'PATCH', body: { note } });
      await api(dataPath('quality.inspection', inspection.id, 'failed'), { method: 'POST' });
      setNotice(t('Thuốc trả đã được ghi nhận không đạt và tiếp tục nằm trong khu cách ly.'));
      await load();
    } catch (reason) { setError(t((reason as Error).message || 'Không thể ghi nhận kết quả kiểm tra thuốc trả.')); }
    finally { setBusy(false); }
  }

  async function disposeReturnedMedicine(event: FormEvent<HTMLFormElement>, inspection: RecordRow): Promise<void> {
    event.preventDefault();
    const draft = disposalDrafts[inspection.id] || {};
    const qtyText = String(draft.qty ?? '').trim();
    const note = String(draft.note || '').trim();
    const disposed = addDecimals(returnDispositions.filter((item) => item.inspection === inspection.id && item.status === 'posted').map((item) => item.qty || 0));
    const remaining = compareDecimals(subtractDecimals(inspection.qty || 0, disposed), '0') < 0 ? '0' : subtractDecimals(inspection.qty || 0, disposed);
    let quantityValid = false;
    try { quantityValid = compareDecimals(qtyText || 0, '0') > 0 && compareDecimals(qtyText, remaining) <= 0; } catch { quantityValid = false; }
    if (!quantityValid || note.length < 5 || note.length > 500) {
      setError(t('Nhập số lượng hủy hợp lệ trong giới hạn còn cách ly và ghi lý do từ 5 đến 500 ký tự.'));
      return;
    }
    setBusy(true); setError(''); setNotice('');
    try {
      const normalizedQty = normalizeDecimal(qtyText);
      let disposition = returnDispositions.find((item) => item.inspection === inspection.id && item.status === 'draft');
      if (!disposition) {
        const payload = { inspection: inspection.id, qty: normalizedQty, note };
        const scope = `${session.current()?.tenantId || ''}:pharmacy.return_disposition.posted:${inspection.id}`;
        const { key, fingerprint } = getPersistentIdempotencyRequest(scope, JSON.stringify(payload));
        const created = await api<RecordRow>(dataPath('pharmacy.return_disposition', 'create-and-act', 'posted'), {
          method: 'POST',
          body: payload,
          headers: { 'idempotency-key': key },
        });
        clearPersistentIdempotencyRequest(scope, fingerprint);
        disposition = created;
        setReturnDispositions((items) => items.some((item) => item.id === created.id)
          ? items.map((item) => item.id === created.id ? created : item)
          : [...items, created]);
      } else {
        let currentDisposition = disposition;
        if (compareDecimals(currentDisposition.qty || 0, normalizedQty) !== 0 || currentDisposition.note !== note) {
          currentDisposition = await api<RecordRow>(dataPath('pharmacy.return_disposition', currentDisposition.id), {
            method: 'PATCH', body: { qty: normalizedQty, note },
          });
        }
        setReturnDispositions((items) => items.map((item) => item.id === currentDisposition.id ? currentDisposition : item));
        await api(dataPath('pharmacy.return_disposition', currentDisposition.id, 'posted'), { method: 'POST' });
      }
      setDisposalDrafts((items) => ({ ...items, [inspection.id]: { qty: '', note: '' } }));
      setNotice(t('Đã ghi sổ hủy thuốc và xuất khỏi tồn kho cách ly.'));
      await load();
    } catch (reason) {
      try { await load(); } catch { /* preserve the mutation error if a refresh also fails */ }
      setError(t((reason as Error).message || 'Không thể ghi sổ hủy thuốc. Phiếu nháp được giữ để thử lại.'));
    }
    finally { setBusy(false); }
  }

  function updateDisposalDraft(id: string, field: keyof PharmacyDisposalDraft, value: string): void {
    setDisposalDrafts((items) => ({ ...items, [id]: { ...items[id], [field]: value } }));
  }

  return {
    disposalDrafts, updateDisposalDraft, editingId, form, lines, busy, notice,
    updateForm, updateLine, addLine, removeLine, createPrescription, editPrescription, cancelEdit,
    transition, failReturnedMedicine, disposeReturnedMedicine,
  };
}
