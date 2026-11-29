import { useEffect, useMemo, useState } from 'react';
import type { FormEvent, KeyboardEvent } from 'react';
import { localDate } from '../../../lib/dates.ts';
import { api, dataPath, session } from '../../../lib/api.ts';
import { confirmDialog, textDialog } from '../../../lib/feedback.ts';
import { fmtMoney } from '../../../lib/i18n.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../../lib/idempotency.ts';
import { addDecimals, compareDecimals, multiplyDecimals } from '../../../lib/decimal.ts';
import { app } from '../../../lib/state.ts';
import type { DecimalLike, RecordRow, TranslateFn } from '../../../types/erp.ts';
import { calculatePosTotals } from '../domain/posTotals.ts';
import type { PosCartItem } from '../domain/posTotals.ts';
import { buildPosReturnLines, estimatePosReturnTotal, remainingPosReturnQuantity } from '../domain/posReturns.ts';
import type { PosWorkbenchDataState } from './usePosWorkbenchData.ts';

interface UsePosTerminalWorkflowArgs {
  data: PosWorkbenchDataState & { load: () => Promise<void> };
  t: TranslateFn;
  setPrintingOrderId: (id: string) => void;
}

export function usePosTerminalWorkflow({ data, t, setPrintingOrderId }: UsePosTerminalWorkflowArgs) {
  const { warehouses, products, units, taxes, parties, sessions, orders, returns, prescriptions, load: loadData } = data;
  const [returningOrder, setReturningOrder] = useState<RecordRow | null>(null);
  const [returnQuantities, setReturnQuantities] = useState<Record<number, string>>({});
  const [returnReason, setReturnReason] = useState('');
  const [returnDraftId, setReturnDraftId] = useState('');
  const [returnDraftSignature, setReturnDraftSignature] = useState('');
  const [prescriptionId, setPrescriptionId] = useState('');
  const [sessionId, setSessionId] = useState('');
  const [warehouseId, setWarehouseId] = useState('');
  const [branchId, setBranchId] = useState('');
  const [openingCash, setOpeningCash] = useState('0');
  const [closingCash, setClosingCash] = useState('');
  const [partyId, setPartyId] = useState('');
  const [voucherCode, setVoucherCode] = useState('');
  const [method, setMethod] = useState('cash');
  const [cashReceived, setCashReceived] = useState('');
  const [pendingCashReceived, setPendingCashReceived] = useState<Record<string, string>>({});
  const [cashDirection, setCashDirection] = useState('cash_out');
  const [cashAmount, setCashAmount] = useState('');
  const [cashAccount, setCashAccount] = useState('');
  const [cashReason, setCashReason] = useState('');
  const [query, setQuery] = useState('');
  const [quantities, setQuantities] = useState<Record<string, string>>({});
  const [selectedUnits, setSelectedUnits] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const load = async (keepNotice = false) => {
    if (!keepNotice) setNotice('');
    setError('');
    await loadData();
  };

  useEffect(() => {
    setSessionId((current) => (sessions.some((item) => item.id === current) ? current : sessions[0]?.id || ''));
  }, [sessions]);

  const activeSession = sessions.find((item) => item.id === sessionId) || null;
  const activeWarehouse = activeSession ? warehouses.get(activeSession.warehouse as string) || null : null;
  const pharmacyEnabled = Boolean(app.meta?.modules?.some((module) => module.id === 'pharmacy'));
  const loyaltyEnabled = Boolean(app.meta?.modules?.some((module) => module.id === 'loyalty'));
  const sessionOrders = useMemo(() => orders.filter((item) => item.session === sessionId && item.status === 'open'), [orders, sessionId]);
  const recentTransactions = useMemo(() => orders.filter((item) => ['completed', 'refunded'].includes(item.status || '')).slice(0, 20), [orders]);

  const cart = useMemo<PosCartItem[]>(() => Object.entries(quantities)
    .map(([id, qty]) => ({ product: products.get(id), uom: selectedUnits[id] || (products.get(id)?.uom as string) || '', qty: String(qty) }))
    .filter((row): row is PosCartItem => Boolean(row.product) && compareDecimals(row.qty, 0) > 0), [quantities, products, selectedUnits]);

  const unitsFor = (product: RecordRow | undefined): RecordRow[] =>
    product?.uom ? [...units.values()].filter((unit) => unit.id === product.uom || unit.base_uom === product.uom) : [];

  const priceFor = (product: RecordRow | undefined, uomId: string): string => {
    const unit = units.get(uomId);
    return multiplyDecimals([product?.price || 0, unit?.base_uom ? unit.ratio || 0 : 1]);
  };

  const rxRequired = cart.some(({ product }) => product.requires_prescription === true);
  useEffect(() => { if (!rxRequired && prescriptionId) setPrescriptionId(''); }, [rxRequired, prescriptionId]);

  const { subtotal, tax: estimatedTax, total, lines: estimatedLines } = calculatePosTotals(cart, units, taxes);
  const filteredProducts = [...products.values()]
    .filter((product) => product.active !== false && (!query || `${product.name} ${product.sku || ''} ${product.barcode || ''}`.toLocaleLowerCase().includes(query.toLocaleLowerCase())))
    .sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi'));
  const partyOptions = [...parties.values()].filter((item) => item.active !== false && item.is_customer !== false);
  const eligiblePrescriptions = prescriptions.filter((item) => ['verified', 'partially_dispensed'].includes(item.status || '') && item.valid_until && String(item.valid_until) >= localDate());

  const startSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const payload = {
        warehouse: warehouseId, branch: branchId || undefined,
        cashier: app.user?.name || app.user?.email || t('Thu ngân'), opening_cash: String(openingCash || '0').trim(),
      };
      const idempotencyScope = `${session.current()?.tenantId || ''}:pos-session-open`;
      const { key: requestKey, fingerprint } = getPersistentIdempotencyRequest(idempotencyScope, JSON.stringify(payload));
      const created = await api<RecordRow>(dataPath('pos.pos_session'), {
        method: 'POST', body: payload, headers: { 'idempotency-key': requestKey },
      });
      clearPersistentIdempotencyRequest(idempotencyScope, fingerprint);
      await load(true); setSessionId(created.id); setNotice(t('Đã mở ca bán hàng.'));
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Không mở được ca bán hàng.'));
    } finally {
      setBusy(false);
    }
  };

  const setQty = (productId: string, value: DecimalLike | null | undefined) => setQuantities((current) => {
    const next = { ...current };
    try { if (compareDecimals(value || 0, 0) <= 0) delete next[productId]; else next[productId] = String(value); }
    catch { delete next[productId]; }
    return next;
  });

  const adjustQty = (productId: string, delta: number) => setQty(productId, addDecimals([quantities[productId] || 0, delta]));

  const scanProduct = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter') return;
    const scanned = event.currentTarget.value.trim().toLocaleUpperCase();
    if (!scanned) return;
    const availableProducts = [...products.values()].filter((product) => product.active !== false);
    const matches = availableProducts.filter((product) => String(product.barcode || '').trim().toLocaleUpperCase() === scanned);
    const exactMatches = matches.length ? matches : availableProducts.filter((product) => String(product.sku || '').trim().toLocaleUpperCase() === scanned);
    if (exactMatches.length === 1) {
      event.preventDefault(); const product = exactMatches[0]; adjustQty(product.id, 1);
      setQuery(''); setError(''); setNotice(`${t('Đã thêm')} ${product.name} ${t('vào giỏ.')}`);
    } else if (exactMatches.length > 1) {
      event.preventDefault(); setError(`${t('Mã')} “${scanned}” ${t('khớp với nhiều sản phẩm. Hãy kiểm tra lại barcode và SKU trong danh mục.')}`);
    }
  };

  const checkout = async (event?: { preventDefault: () => void }) => {
    event?.preventDefault(); if (!activeSession || !cart.length) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = {
        session: activeSession.id, warehouse: activeSession.warehouse,
        ...(activeSession.branch ? { branch: activeSession.branch } : {}),
        ...(partyId ? { party: partyId } : {}), ...(rxRequired && prescriptionId ? { prescription: prescriptionId } : {}), ...(voucherCode.trim() ? { voucher_code: voucherCode.trim() } : {}), method,
        ...(method === 'cash' ? { cash_received: cashReceived } : {}),
        lines: cart.map(({ product, uom, qty }) => ({ product: product.id, uom: uom || undefined, qty, price: priceFor(product, uom) })),
      };
      const idempotencyScope = `${session.current()?.tenantId || ''}:pos-checkout:${activeSession.id}`;
      const { key: requestKey, fingerprint } = getPersistentIdempotencyRequest(idempotencyScope, JSON.stringify(payload));
      const created = await api<RecordRow>(dataPath('pos.pos_order'), {
        method: 'POST', body: payload, headers: { 'idempotency-key': requestKey },
      });
      clearPersistentIdempotencyRequest(idempotencyScope, fingerprint);
      setQuantities({}); setSelectedUnits({}); setPartyId(''); setPrescriptionId(''); setVoucherCode(''); setCashReceived('');
      let completionError = '';
      try { await api(dataPath('pos.pos_order', created.id, 'completed'), { method: 'POST' }); }
      catch (reason) { completionError = t((reason as { message?: string })?.message || 'Chưa thể hoàn tất đơn hàng.'); }
      await load(true);
      if (completionError) {
        setNotice(`${t('Đã lưu đơn chờ thanh toán')} ${String(created.id).slice(0, 8)}. ${t('Mở mục đơn chờ bên dưới để hoàn tất hoặc xóa đơn.')}`);
        setError(completionError);
      } else setNotice(`${t('Đã thanh toán')} ${fmtMoney(created.total ?? total)}.`);
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Không tạo được đơn POS.'));
    } finally {
      setBusy(false);
    }
  };

  const completeOrder = async (order: RecordRow) => {
    setBusy(true); setError(''); setNotice('');
    try {
      if (order.method === 'cash') {
        const received = pendingCashReceived[order.id] ?? order.cash_received;
        let enoughCash = false;
        try { enoughCash = received != null && compareDecimals(received, order.total || 0) >= 0; } catch { /* Invalid cash input is rejected below. */ }
        if (!enoughCash) throw new Error(t('Nhập số tiền khách đưa bằng hoặc lớn hơn tổng đơn tiền mặt.'));
        if (compareDecimals(received, order.cash_received || 0) !== 0) {
          await api(dataPath('pos.pos_order', order.id), { method: 'PATCH', body: { cash_received: received } });
        }
      }
      await api(dataPath('pos.pos_order', order.id, 'completed'), { method: 'POST' });
      setPendingCashReceived((current) => { const next = { ...current }; delete next[order.id]; return next; });
      setNotice(`${t('Đã hoàn tất đơn')} ${String(order.id).slice(0, 8)}.`); await load(true);
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Không hoàn tất được đơn. Kiểm tra lại tồn kho và thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  const removeOrder = async (order: RecordRow) => {
    setBusy(true); setError(''); setNotice('');
    try { await api(dataPath('pos.pos_order', order.id), { method: 'DELETE' }); setNotice(t('Đã hủy đơn chờ.')); await load(true); }
    catch (reason) { setError(t((reason as { message?: string })?.message || 'Không hủy được đơn chờ.')); }
    finally { setBusy(false); }
  };

  const refundOrder = async (order: RecordRow) => {
    const reasonInput = await textDialog({ title: t('Hoàn toàn bộ giao dịch'), message: t('Nhập lý do để lưu cùng biên nhận và lịch sử hoàn tiền.'), label: t('Lý do hoàn đơn'), minLength: 5, maxLength: 500, confirmLabel: t('Tiếp tục') });
    if (!reasonInput) return;
    if (reasonInput.length < 5 || reasonInput.length > 500) { setError(t('Lý do hoàn đơn cần từ 5 đến 500 ký tự.')); return; }
    if (!await confirmDialog({ title: t('Xác nhận hoàn giao dịch'), message: `${String(order.id).slice(0, 8)} · ${fmtMoney(order.total || 0)}. ${t('Hàng hóa theo dõi tồn kho sẽ được nhập lại và chứng từ kế toán sẽ được đảo.')}`, danger: true, confirmLabel: t('Hoàn giao dịch') })) return;
    setBusy(true); setError(''); setNotice('');
    try { await api(dataPath('pos.pos_order', order.id, 'refunded'), { method: 'POST', body: { refund_reason: reasonInput } }); setNotice(`${t('Đã hoàn toàn bộ giao dịch')} ${String(order.id).slice(0, 8)}.`); await load(true); }
    catch (reason) { setError(t((reason as { message?: string })?.message || 'Không hoàn được giao dịch. Với tiền mặt, cần ca đang mở cùng thu ngân và chi nhánh với ca bán.')); }
    finally { setBusy(false); }
  };

  const beginPartialReturn = (order: RecordRow) => {
    setReturningOrder(order); setReturnQuantities({}); setReturnReason(''); setReturnDraftId(''); setReturnDraftSignature(''); setError('');
  };

  const submitPartialReturn = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!returningOrder) return;
    const trimmedReason = returnReason.trim(); const lines = buildPosReturnLines(returnQuantities);
    if (trimmedReason.length < 5 || trimmedReason.length > 500) { setError(t('Lý do trả hàng cần từ 5 đến 500 ký tự.')); return; }
    if (!lines.length) { setError(t('Nhập số lượng lớn hơn 0 cho ít nhất một mặt hàng.')); return; }
    if (lines.some((line) => compareDecimals(line.qty, remainingPosReturnQuantity(returningOrder, line.line_index, returns)) > 0)) { setError(t('Số lượng trả vượt số lượng còn được phép.')); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      let returnId = returnDraftId; const draftSignature = JSON.stringify({ reason: trimmedReason, lines });
      if (!returnId) {
        const payload = { pos_order: returningOrder.id, reason: trimmedReason, lines };
        const idempotencyScope = `${session.current()?.tenantId || ''}:pos-return:${returningOrder.id}`;
        const { key: requestKey, fingerprint } = getPersistentIdempotencyRequest(idempotencyScope, JSON.stringify(payload));
        const created = await api<RecordRow>(dataPath('pos.pos_return'), {
          method: 'POST', body: payload, headers: { 'idempotency-key': requestKey },
        });
        clearPersistentIdempotencyRequest(idempotencyScope, fingerprint);
        returnId = created.id; setReturnDraftId(returnId); setReturnDraftSignature(draftSignature);
      } else if (draftSignature !== returnDraftSignature) {
        await api(dataPath('pos.pos_return', returnId), { method: 'PATCH', body: { reason: trimmedReason, lines } }); setReturnDraftSignature(draftSignature);
      }
      const received = await api<RecordRow>(dataPath('pos.pos_return', returnId, 'received'), { method: 'POST' });
      const refundTotal = received?.total ?? estimatePosReturnTotal(returningOrder, lines);
      setNotice(`${t('Đã ghi nhận phiếu trả hàng')} ${String(returnId).slice(0, 8)} · ${fmtMoney(refundTotal)}.`);
      setReturningOrder(null); setReturnDraftId(''); setReturnDraftSignature(''); await load(true); setPrintingOrderId(returnId);
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Không ghi nhận được phiếu trả hàng. Phiếu nháp vẫn được giữ để thử lại.'));
    } finally {
      setBusy(false);
    }
  };

  const createCashMovement = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!activeSession) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const payload = {
        session: activeSession.id, direction: cashDirection, amount: String(cashAmount), offset_account: cashAccount, reason: cashReason.trim(),
      };
      const idempotencyScope = `${session.current()?.tenantId || ''}:pos-cash-movement:${activeSession.id}`;
      const { key: requestKey, fingerprint } = getPersistentIdempotencyRequest(idempotencyScope, JSON.stringify(payload));
      await api(dataPath('pos.cash_movement', 'create-and-act', 'posted'), {
        method: 'POST', body: payload, headers: { 'idempotency-key': requestKey },
      });
      clearPersistentIdempotencyRequest(idempotencyScope, fingerprint);
      setCashAmount(''); setCashReason(''); setNotice(t(cashDirection === 'cash_in' ? 'Đã ghi nhận tiền nộp thêm vào quỹ.' : 'Đã ghi nhận khoản chi từ quỹ.')); await load(true);
    } catch (reason) {
      await load(true); setError(t((reason as { message?: string })?.message || 'Không ghi nhận được giao dịch quỹ.'));
    } finally {
      setBusy(false);
    }
  };

  const postCashMovement = async (movement: RecordRow) => {
    setBusy(true); setError(''); setNotice('');
    try { await api(dataPath('pos.cash_movement', movement.id, 'posted'), { method: 'POST' }); setNotice(t('Đã ghi sổ phiếu thu chi.')); await load(true); }
    catch (reason) { setError(t((reason as { message?: string })?.message || 'Không ghi sổ được phiếu thu chi.')); }
    finally { setBusy(false); }
  };

  const removeCashMovement = async (movement: RecordRow) => {
    setBusy(true); setError(''); setNotice('');
    try { await api(dataPath('pos.cash_movement', movement.id), { method: 'DELETE' }); setNotice(t('Đã xóa phiếu nháp.')); await load(true); }
    catch (reason) { setError(t((reason as { message?: string })?.message || 'Không xóa được phiếu nháp.')); }
    finally { setBusy(false); }
  };

  const closeSession = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (!activeSession) return;
    setBusy(true); setError(''); setNotice('');
    try {
      const closed = await api<RecordRow>(dataPath('pos.pos_session', activeSession.id, 'closed'), { method: 'POST', body: { closing_cash: String(closingCash).trim() } });
      setNotice(`${t('Đã chốt ca. Tiền kỳ vọng')} ${fmtMoney(closed.expected_cash || 0)}; ${t('chênh lệch')} ${fmtMoney(closed.cash_difference || 0)}.`); setClosingCash(''); await load(true);
    } catch (reason) {
      setError(t((reason as { message?: string })?.message || 'Không chốt được ca. Hãy xử lý hết đơn chờ và phiếu thu chi nháp trước.'));
    } finally {
      setBusy(false);
    }
  };

  return {
    returningOrder, setReturningOrder, returnQuantities, setReturnQuantities, returnReason, setReturnReason, returnDraftId,
    prescriptionId, setPrescriptionId, sessionId, setSessionId, warehouseId, setWarehouseId, branchId, setBranchId,
    openingCash, setOpeningCash, closingCash, setClosingCash, partyId, setPartyId, voucherCode, setVoucherCode,
    method, setMethod, cashReceived, setCashReceived, pendingCashReceived, setPendingCashReceived,
    cashDirection, setCashDirection, cashAmount, setCashAmount, cashAccount, setCashAccount, cashReason, setCashReason,
    query, setQuery, quantities, setQuantities, selectedUnits, setSelectedUnits, busy, error, notice, load,
    activeSession, activeWarehouse, pharmacyEnabled, loyaltyEnabled, sessionOrders, recentTransactions, cart,
    unitsFor, priceFor, rxRequired, subtotal, estimatedTax, total, estimatedLines, filteredProducts, partyOptions, eligiblePrescriptions,
    startSession, setQty, adjustQty, scanProduct, checkout, completeOrder, removeOrder, refundOrder,
    beginPartialReturn, submitPartialReturn, createCashMovement, postCashMovement, removeCashMovement, closeSession,
  };
}
