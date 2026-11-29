import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { localDateTime as businessDateTime, localDateTimeToIso } from '../../../lib/dates.ts';
import { api, dataPath } from '../../../lib/api.ts';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface FieldServiceFormState {
  party: string;
  title: string;
  address: string;
  technician: string;
  technician_employee: string;
  scheduled_at: string;
  scheduled_end: string;
  warehouse: string;
}

export interface FieldServiceLineDraft {
  rowId: string;
  product: string;
  uom: string;
  qty: string;
  price?: DecimalLike;
}

const futureSlot = (hours: number): string => businessDateTime(new Date(Date.now() + hours * 3600000));

export interface UseFieldServiceWorkflowParams {
  orders: RecordRow[];
  parties: Map<string, RecordRow>;
  productChoices: RecordRow[];
  load: (quiet?: boolean) => Promise<void>;
  setError: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
}

export function useFieldServiceWorkflow({ orders, parties, productChoices, load, setError, t }: UseFieldServiceWorkflowParams) {
  const [selectedId, setSelectedId] = useState('');
  const [form, setForm] = useState<FieldServiceFormState>(() => ({
    party: '', title: '', address: '', technician: '', technician_employee: '',
    scheduled_at: futureSlot(2), scheduled_end: futureSlot(3), warehouse: '',
  }));
  const [editForm, setEditForm] = useState<FieldServiceFormState>({
    party: '', title: '', address: '', technician: '', technician_employee: '',
    scheduled_at: '', scheduled_end: '', warehouse: '',
  });
  const [newLines, setNewLines] = useState<FieldServiceLineDraft[]>([]);
  const [editLines, setEditLines] = useState<FieldServiceLineDraft[]>([]);
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const selected = orders.find((order) => order.id === selectedId);

  useEffect(() => {
    setSelectedId((current) => orders.some((item) => item.id === current) ? current : orders[0]?.id || '');
  }, [orders]);
  useEffect(() => {
    setForm((current) => ({ ...current, party: current.party || [...parties.keys()][0] || '' }));
  }, [parties]);
  useEffect(() => {
    if (!selected) return;
    setEditLines(((selected.lines || []) as RecordRow[]).map((line) => ({
      rowId: crypto.randomUUID(), product: line.product || '', uom: line.uom || '', qty: String(line.qty || 1), price: line.price,
    })));
    setEditForm((current) => ({
      ...current,
      party: selected.party || '', title: selected.title || '', address: selected.address || '',
      technician: selected.technician || '', technician_employee: selected.technician_employee || '',
      scheduled_at: selected.scheduled_at ? businessDateTime(new Date(selected.scheduled_at)) : '',
      scheduled_end: selected.scheduled_end ? businessDateTime(new Date(selected.scheduled_end)) : '',
      warehouse: selected.warehouse || '',
    }));
  }, [selectedId]);

  function updateForm(field: keyof FieldServiceFormState, value: string): void { setForm((current) => ({ ...current, [field]: value })); }
  function updateEditForm(field: keyof FieldServiceFormState, value: string): void { setEditForm((current) => ({ ...current, [field]: value })); }
  function updateNewLine(index: number, field: keyof FieldServiceLineDraft, value: string): void {
    setNewLines((current) => current.map((line, i) => i === index ? { ...line, [field]: value, ...(field === 'product' ? { uom: '' } : {}) } : line));
  }
  function updateEditLine(index: number, field: keyof FieldServiceLineDraft, value: string): void {
    setEditLines((current) => current.map((line, i) => i === index ? { ...line, [field]: value, ...(field === 'product' ? { uom: '' } : {}) } : line));
  }
  function removeNewLine(index: number): void { setNewLines((current) => current.filter((_, i) => i !== index)); }
  function removeEditLine(index: number): void { setEditLines((current) => current.filter((_, i) => i !== index)); }
  function addNewLine(): void { setNewLines((current) => [...current, { rowId: crypto.randomUUID(), product: productChoices[0]?.id || '', qty: '1', uom: '' }]); }
  function addEditLine(): void { setEditLines((current) => [...current, { rowId: crypto.randomUUID(), product: productChoices[0]?.id || '', qty: '1', uom: '' }]); }

  async function createOrder(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); setBusy('create'); setError(''); setNotice('');
    try {
      const scheduledAt = form.scheduled_at ? localDateTimeToIso(form.scheduled_at) : undefined;
      const scheduledEnd = form.scheduled_end ? localDateTimeToIso(form.scheduled_end) : undefined;
      if ((form.scheduled_at && !scheduledAt) || (form.scheduled_end && !scheduledEnd)) {
        throw new Error(t('Giờ hẹn không hợp lệ trong múi giờ kinh doanh.'));
      }
      const created = await api<RecordRow>(dataPath('field-service.work_order'), {
        method: 'POST',
        body: {
          party: form.party, title: form.title.trim(), address: form.address.trim() || undefined,
          technician: form.technician_employee ? undefined : form.technician.trim() || undefined,
          technician_employee: form.technician_employee || undefined,
          scheduled_at: scheduledAt, scheduled_end: scheduledEnd, warehouse: form.warehouse || undefined,
          lines: newLines.map((line) => ({ product: line.product, qty: String(line.qty), ...(line.uom ? { uom: line.uom } : {}) })),
        },
      });
      setNotice(`${t('Đã tạo lệnh')} ${String(created.id).slice(0, 8)}${t('. Giá và trạng thái tồn được chụp từ danh mục.')}`);
      setForm((current) => ({ ...current, title: '', address: '', technician: '', technician_employee: '', warehouse: '' }));
      setNewLines([]); await load(true); setSelectedId(created.id);
    } catch (reason) {
      setError((reason as { message?: string })?.message || t('Không thể tạo lệnh công việc.'));
    } finally { setBusy(''); }
  }

  async function saveOpenOrder(order: RecordRow): Promise<void> {
    setBusy(`${order.id}:save`); setError(''); setNotice('');
    try {
      const scheduledAt = editForm.scheduled_at ? localDateTimeToIso(editForm.scheduled_at) : null;
      const scheduledEnd = editForm.scheduled_end ? localDateTimeToIso(editForm.scheduled_end) : null;
      if ((editForm.scheduled_at && !scheduledAt) || (editForm.scheduled_end && !scheduledEnd)) {
        throw new Error(t('Giờ hẹn không hợp lệ trong múi giờ kinh doanh.'));
      }
      const body = {
        title: editForm.title.trim(), address: editForm.address.trim() || null,
        technician: editForm.technician_employee ? null : editForm.technician.trim() || null,
        technician_employee: editForm.technician_employee || null,
        scheduled_at: scheduledAt, scheduled_end: scheduledEnd, warehouse: editForm.warehouse || null,
        lines: editLines.map((line) => ({ product: line.product, qty: String(line.qty), ...(line.uom ? { uom: line.uom } : {}) })),
      };
      await api(dataPath('field-service.work_order', order.id), { method: 'PATCH', body });
      setNotice(t('Đã lưu phân công, lịch hẹn và báo giá theo danh mục.')); await load(true);
    } catch (reason) {
      setError((reason as { message?: string })?.message || t('Không thể cập nhật lệnh.'));
    } finally { setBusy(''); }
  }

  async function transition(order: RecordRow, action: string): Promise<void> {
    setBusy(`${order.id}:${action}`); setError(''); setNotice('');
    try {
      await api(dataPath('field-service.work_order', order.id, action), { method: 'POST' });
      await load(true);
      const messages: Record<string, string> = {
        dispatched: 'Đã điều phối lệnh; lịch và người phụ trách đã được khóa.',
        done: 'Đã hoàn tất; hệ thống xuất vật tư và tạo hóa đơn.',
        cancelled: 'Đã hủy lệnh công việc.',
      };
      setNotice(t(messages[action] || ''));
    } catch (reason) {
      setError((reason as { message?: string })?.message || t('Không thể cập nhật lệnh. Kiểm tra lịch, kho và tồn vật tư.'));
      await load(true);
    } finally { setBusy(''); }
  }

  return {
    selectedId, setSelectedId, selected, form, setForm, editForm, setEditForm, newLines, editLines,
    busy, notice, updateForm, updateEditForm, updateNewLine, updateEditLine, removeNewLine, removeEditLine,
    addNewLine, addEditLine, createOrder, saveOpenOrder, transition,
  };
}
