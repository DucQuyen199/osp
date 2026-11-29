import { type FormEvent, useState } from 'react';
import { localDate } from '../../../lib/dates.ts';
import { api, dataPath, session, tenantPath } from '../../../lib/api.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../../lib/idempotency.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import { isWithinFailedQty, productionOutputMatchesPlan, productionOutputQuantities, remainingFailedQty as getRemainingFailedQty } from '../domain/inspectionQuantities.ts';

export interface BomComponentDraft {
  rowId: string;
  product: string;
  qty: string;
  uom: string;
}

export interface ProductionOrderFormValues {
  bom: string;
  qty: string;
  warehouse: string;
  center: string;
  date: string;
  outputLot: string;
  outputExpiry: string;
  scrapMethod: string;
  scrapAccount: string;
}

export type ProductionOrderField = keyof ProductionOrderFormValues;

export interface OrderOutputDraft {
  good_qty?: string;
  scrap_qty?: string;
  scrap_reason?: string;
}

export interface WipAdjustmentSummary {
  id?: string;
  status: string;
  existing?: boolean;
}

export interface UseManufacturingWipWorkflowParams {
  boms: RecordRow[];
  reworkOrders: RecordRow[];
  productionDispositions: RecordRow[];
  conditionalAcceptances: RecordRow[];
  inspections: RecordRow[];
  products: Map<string, RecordRow>;
  load: () => Promise<void>;
  canPostDisposition: boolean;
  t: TranslateFn;
}

const newComponent = (): BomComponentDraft => ({ rowId: crypto.randomUUID(), product: '', qty: '1', uom: '' });
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useManufacturingWipWorkflow({
  boms,
  reworkOrders,
  productionDispositions,
  conditionalAcceptances,
  inspections,
  products: _products,
  load,
  canPostDisposition,
  t,
}: UseManufacturingWipWorkflowParams) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [offsetAccountId, setOffsetAccountId] = useState('');
  const [memo, setMemo] = useState(t('Điều chỉnh đối chiếu WIP'));
  const [adjustment, setAdjustment] = useState<WipAdjustmentSummary | null>(null);
  const [creatingAdjustment, setCreatingAdjustment] = useState(false);
  const [editingBom, setEditingBom] = useState('');
  const [bomProduct, setBomProduct] = useState('');
  const [bomOutputQty, setBomOutputQty] = useState('1');
  const [components, setComponents] = useState<BomComponentDraft[]>(() => [newComponent()]);
  const [orderBom, setOrderBom] = useState('');
  const [orderQty, setOrderQty] = useState('1');
  const [orderWarehouse, setOrderWarehouse] = useState('');
  const [orderCenter, setOrderCenter] = useState('');
  const [orderDate, setOrderDate] = useState(localDate());
  const [outputLot, setOutputLot] = useState('');
  const [outputExpiry, setOutputExpiry] = useState('');
  const [scrapMethod, setScrapMethod] = useState('absorb');
  const [scrapAccount, setScrapAccount] = useState('');
  const [outputs, setOutputs] = useState<Record<string, OrderOutputDraft>>({});
  const [qcNotes, setQcNotes] = useState<Record<string, string>>({});
  const [reworkInspection, setReworkInspection] = useState('');
  const [reworkQty, setReworkQty] = useState('');
  const [reworkReason, setReworkReason] = useState('');
  const [dispositionInspection, setDispositionInspection] = useState('');
  const [dispositionQty, setDispositionQty] = useState('');
  const [dispositionNote, setDispositionNote] = useState('');
  const [dispositionAccount, setDispositionAccount] = useState('');
  const [acceptanceInspection, setAcceptanceInspection] = useState('');
  const [acceptanceQty, setAcceptanceQty] = useState('');
  const [acceptanceCondition, setAcceptanceCondition] = useState('');
  const [acceptanceJustification, setAcceptanceJustification] = useState('');

  const remainingFailedQty = (inspection: RecordRow | null | undefined): string =>
    getRemainingFailedQty(inspection, reworkOrders, productionDispositions, conditionalAcceptances);

  const remainingFailedProductionInspections = inspections.filter((inspection) =>
    ['production_order', 'production_rework'].includes(String(inspection.source || ''))
    && inspection.status === 'failed'
    && compareDecimals(remainingFailedQty(inspection), '0.000001') > 0,
  );
  const selectedBom = boms.find((bom) => bom.id === orderBom);

  const resetBom = (): void => { setEditingBom(''); setBomProduct(''); setBomOutputQty('1'); setComponents([newComponent()]); };
  const editBom = (bom: RecordRow): void => {
    setEditingBom(bom.id); setBomProduct(String(bom.product || '')); setBomOutputQty(String(bom.output_qty || 1));
    const bomComponents = Array.isArray(bom.components) ? bom.components : [];
    setComponents(bomComponents.length
      ? bomComponents.map((row: Record<string, unknown>) => ({ rowId: crypto.randomUUID(), product: String(row.product || ''), qty: String(row.qty || ''), uom: String(row.uom || '') }))
      : [newComponent()]);
  };

  const saveBom = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault(); setBusy('bom'); setError('');
    try {
      const body = { product: bomProduct, output_qty: String(bomOutputQty), components: components.map((row) => ({ product: row.product, qty: String(row.qty), ...(row.uom ? { uom: row.uom } : {}) })) };
      await api(editingBom ? dataPath('manufacturing.bom', editingBom) : dataPath('manufacturing.bom'), { method: editingBom ? 'PATCH' : 'POST', body });
      resetBom(); await load();
    } catch (reason) { setError(errorMessage(reason, t('Không lưu được BOM.'))); }
    finally { setBusy(''); }
  };

  const setOrderField = (field: ProductionOrderField, value: string): void => {
    const setters: Record<ProductionOrderField, (val: string) => void> = {
      bom: setOrderBom,
      qty: setOrderQty,
      warehouse: setOrderWarehouse,
      center: setOrderCenter,
      date: setOrderDate,
      outputLot: setOutputLot,
      outputExpiry: setOutputExpiry,
      scrapMethod: setScrapMethod,
      scrapAccount: setScrapAccount,
    };
    setters[field](value);
  };

  const createProductionOrder = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault(); if (!selectedBom) return;
    setBusy('order'); setError('');
    try {
      const payload = {
        product: selectedBom.product, bom: selectedBom.id, qty: String(orderQty), warehouse: orderWarehouse,
        ...(orderCenter ? { work_center: orderCenter, planned_start: orderDate } : {}),
        ...(outputLot ? { output_lot_code: outputLot } : {}), ...(outputExpiry ? { output_expiry: outputExpiry } : {}),
        scrap_cost_method: scrapMethod, ...(scrapMethod === 'expense' && scrapAccount ? { scrap_expense_account: scrapAccount } : {}),
      };
      const scope = `${session.current()?.tenantId || ''}:create:manufacturing.production_order`;
      const { key, fingerprint } = getPersistentIdempotencyRequest(scope, JSON.stringify(payload));
      await api(dataPath('manufacturing.production_order'), {
        method: 'POST', body: payload, headers: { 'idempotency-key': key },
      });
      clearPersistentIdempotencyRequest(scope, fingerprint);
      setOrderQty('1'); setOutputLot(''); setOutputExpiry(''); await load();
    } catch (reason) { setError(errorMessage(reason, t('Không tạo được lệnh sản xuất.'))); }
    finally { setBusy(''); }
  };

  const operateOrder = async (order: RecordRow, action: string): Promise<void> => {
    setBusy(`${order.id}:${action}`); setError('');
    try {
      if (action === 'done') {
        const draft = outputs[order.id] || {};
        const { goodQty, scrapQty } = productionOutputQuantities(order.qty, draft.good_qty ?? order.qty, draft.scrap_qty);
        if (compareDecimals(goodQty, '0') < 0 || compareDecimals(scrapQty, '0') < 0) throw new Error(t('Số lượng đạt và phế phẩm không được âm.'));
        if (!productionOutputMatchesPlan(order.qty, goodQty, scrapQty)) throw new Error(t('Tổng số lượng đạt và phế phẩm phải bằng số lượng kế hoạch (sai số tối đa 0,0001).'));
        await api(dataPath('manufacturing.production_order', order.id), { method: 'PATCH', body: { good_qty: goodQty, scrap_qty: scrapQty, ...(draft.scrap_reason ? { scrap_reason: draft.scrap_reason } : {}) } });
      }
      await api(dataPath('manufacturing.production_order', order.id, action), { method: 'POST' }); await load();
    } catch (reason) { setError(errorMessage(reason, t('Không thể thực hiện thao tác cho lệnh.'))); }
    finally { setBusy(''); }
  };

  const decideInspection = async (inspection: RecordRow, action: 'passed' | 'failed'): Promise<void> => {
    setBusy(`${inspection.id}:${action}`); setError('');
    try {
      if (action === 'failed') {
        const note = qcNotes[inspection.id]?.trim() || '';
        if (note.length < 5) throw new Error(t('Nhập mô tả lỗi QC từ 5 ký tự trở lên.'));
        await api(dataPath('quality.inspection', inspection.id), { method: 'PATCH', body: { note } });
      }
      await api(dataPath('quality.inspection', inspection.id, action), { method: 'POST' }); await load();
    } catch (reason) { setError(errorMessage(reason, t('Không lưu được kết quả QC.'))); }
    finally { setBusy(''); }
  };

  const createReworkOrder = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault(); const inspection = inspections.find((row) => row.id === reworkInspection); if (!inspection) return;
    setBusy('rework'); setError('');
    try {
      if (!isWithinFailedQty(reworkQty, remainingFailedQty(inspection))) throw new Error(t('Số lượng sửa vượt lượng QC lỗi còn lại.'));
      await api(dataPath('manufacturing.rework_order'), { method: 'POST', body: { production_order: inspection.source_id, inspection: inspection.id, qty: String(reworkQty), reason: reworkReason.trim() } });
      setReworkInspection(''); setReworkQty(''); setReworkReason(''); await load();
    } catch (reason) { setError(errorMessage(reason, t('Không tạo được lệnh sửa.'))); }
    finally { setBusy(''); }
  };

  const operateRework = async (order: RecordRow, action: string): Promise<void> => {
    setBusy(`${order.id}:${action}`); setError('');
    try { await api(dataPath('manufacturing.rework_order', order.id, action), { method: 'POST' }); await load(); }
    catch (reason) { setError(errorMessage(reason, t('Không cập nhật được lệnh sửa.'))); }
    finally { setBusy(''); }
  };

  const createProductionDisposition = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault(); if (!dispositionInspection) return;
    setBusy('production-disposition'); setError('');
    try {
      const inspection = inspections.find((row) => row.id === dispositionInspection);
      if (!isWithinFailedQty(dispositionQty, remainingFailedQty(inspection))) throw new Error(t('Số lượng loại bỏ vượt lượng QC lỗi còn lại.'));
      const created = await api<RecordRow>(dataPath('manufacturing.production_disposition'), { method: 'POST', body: { inspection: dispositionInspection, qty: String(dispositionQty), note: dispositionNote.trim(), expense_account: dispositionAccount } });
      if (canPostDisposition) {
        await api(dataPath('manufacturing.production_disposition', created.id, 'posted'), { method: 'POST' });
        setNotice(t('Đã ghi sổ loại bỏ thành phẩm và hạch toán chi phí từ WIP.'));
      } else setNotice(t('Đã tạo phiếu loại bỏ; phiếu đang chờ người có quyền ghi sổ.'));
      setDispositionInspection(''); setDispositionQty(''); setDispositionNote(''); setDispositionAccount(''); await load();
    } catch (reason) { await load(); setError(errorMessage(reason, t('Không ghi nhận được lượng thành phẩm loại bỏ.'))); }
    finally { setBusy(''); }
  };

  const submitConditionalAcceptance = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault(); const inspection = inspections.find((row) => row.id === acceptanceInspection); if (!inspection) return;
    setBusy('conditional-acceptance'); setError(''); setNotice('');
    try {
      if (!isWithinFailedQty(acceptanceQty, remainingFailedQty(inspection))) throw new Error(t('Số lượng đề nghị vượt lượng QC lỗi còn lại.'));
      const created = await api<RecordRow>(dataPath('manufacturing.conditional_acceptance'), { method: 'POST', body: { inspection: inspection.id, qty: String(acceptanceQty), condition: acceptanceCondition.trim(), justification: acceptanceJustification.trim() } });
      await api(dataPath('manufacturing.conditional_acceptance', created.id, 'submitted'), { method: 'POST' });
      setAcceptanceInspection(''); setAcceptanceQty(''); setAcceptanceCondition(''); setAcceptanceJustification('');
      setNotice(t('Đã gửi đề nghị chấp nhận có điều kiện. Hàng vẫn bị giữ cho đến khi người có thẩm quyền phê duyệt.')); await load();
    } catch (reason) { await load(); setError(errorMessage(reason, t('Không gửi được đề nghị chấp nhận có điều kiện.'))); }
    finally { setBusy(''); }
  };

  const createWipReconciliationDraft = async (asOf: string): Promise<void> => {
    setCreatingAdjustment(true);
    setError('');
    setAdjustment(null);
    try {
      const result = await api<{ journal?: RecordRow | null; journalId?: string; status?: string; existing?: boolean }>(tenantPath('/reports/manufacturing/wip/reconciliation-journals'), {
        method: 'POST', body: { asOf, offsetAccountId, memo },
      });
      const journal = result.journal || null;
      const id = journal?.id || result.journalId;
      setAdjustment({ id, status: journal?.status || result.status || 'draft', existing: result.existing });
      await load();
    } catch (reason) {
      setError(errorMessage(reason, t('Không tạo được bút toán nháp đối chiếu WIP.')));
    } finally {
      setCreatingAdjustment(false);
    }
  };

  const operateConditionalAcceptance = async (row: RecordRow, action: string): Promise<void> => {
    setBusy(`${row.id}:${action}`); setError(''); setNotice('');
    try {
      await api(dataPath('manufacturing.conditional_acceptance', row.id, action), { method: 'POST' });
      setNotice(action === 'submitted' ? t('Đã gửi lại đề nghị vào hàng chờ phê duyệt.') : t('Đã hủy đề nghị chấp nhận có điều kiện.')); await load();
    } catch (reason) { setError(errorMessage(reason, t('Không cập nhật được đề nghị chấp nhận có điều kiện.'))); }
    finally { setBusy(''); }
  };

  const operateProductionDisposition = async (row: RecordRow, action: string): Promise<void> => {
    setBusy(`${row.id}:${action}`); setError('');
    try { await api(dataPath('manufacturing.production_disposition', row.id, action), { method: 'POST' }); await load(); }
    catch (reason) { setError(errorMessage(reason, t('Không cập nhật được phiếu xử lý thành phẩm.'))); }
    finally { setBusy(''); }
  };

  const onInspectionChange = (field: 'reworkInspection' | 'dispositionInspection' | 'acceptanceInspection', setter: (id: string) => void) => (id: string): void => {
    const inspection = inspections.find((row) => row.id === id);
    setter(id);
    const qtySetter = { reworkInspection: setReworkQty, dispositionInspection: setDispositionQty, acceptanceInspection: setAcceptanceQty }[field];
    qtySetter(inspection ? String(remainingFailedQty(inspection)) : '');
  };

  return {
    busy, error, setError, notice, setNotice,
    offsetAccountId, setOffsetAccountId, memo, setMemo, adjustment, creatingAdjustment,
    createWipReconciliationDraft,
    editingBom, bomProduct, bomOutputQty, components, resetBom, editBom, saveBom,
    setBomProduct, setBomOutputQty,
    onComponentChange: (index: number, field: 'product' | 'qty' | 'uom', value: string) => setComponents((rows) => rows.map((row, rowIndex) => rowIndex === index ? { ...row, [field]: value, ...(field === 'product' ? { uom: '' } : {}) } : row)),
    onAddComponent: () => setComponents((rows) => [...rows, newComponent()]),
    onRemoveComponent: (index: number) => setComponents((rows) => rows.filter((_, rowIndex) => rowIndex !== index)),
    selectedBom, orderValues: { bom: orderBom, qty: orderQty, warehouse: orderWarehouse, center: orderCenter, date: orderDate, outputLot, outputExpiry, scrapMethod, scrapAccount },
    setOrderField, createProductionOrder, outputs, setOutputs, operateOrder, qcNotes, setQcNotes, decideInspection,
    remainingFailedQty, remainingFailedProductionInspections,
    reworkInspection, reworkQty, reworkReason, setReworkQty, setReworkReason,
    createReworkOrder, operateRework,
    dispositionInspection, dispositionQty, dispositionNote, dispositionAccount,
    setDispositionQty, setDispositionNote, setDispositionAccount, createProductionDisposition, operateProductionDisposition,
    acceptanceInspection, acceptanceQty, acceptanceCondition, acceptanceJustification,
    setAcceptanceQty, setAcceptanceCondition, setAcceptanceJustification, submitConditionalAcceptance, operateConditionalAcceptance,
    onReworkInspectionChange: onInspectionChange('reworkInspection', setReworkInspection),
    onDispositionInspectionChange: onInspectionChange('dispositionInspection', setDispositionInspection),
    onAcceptanceInspectionChange: onInspectionChange('acceptanceInspection', setAcceptanceInspection),
  };
}
