import { useState } from 'react';
import { api, dataPath, tenantPath } from '../../../lib/api.ts';
import { compareDecimals } from '../../../lib/decimal.ts';
import { recordHref } from '../../../lib/routes.ts';
import type { TranslateFn } from '../../../types/erp.ts';
import { isDeliveredShort, isDeliveredWithinLimit } from '../domain/deliveryQuantities.ts';
import type { ShipmentBoardItem } from './useLogisticsDeliveryData.ts';

export interface DeliveryProofDraft {
  deliveredQuantities?: Record<number, string>;
  shortDeliveryReason?: string;
  receivedBy?: string;
  evidence?: string;
}

export interface UseLogisticsDeliveryWorkflowParams {
  load: (quiet?: boolean) => Promise<void>;
  setError: (message: string) => void;
  t: TranslateFn;
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useLogisticsDeliveryWorkflow({ load, setError, t }: UseLogisticsDeliveryWorkflowParams) {
  const [busy, setBusy] = useState('');
  const [deliveryProof, setDeliveryProof] = useState<Record<string, DeliveryProofDraft>>({});

  async function transition(shipment: ShipmentBoardItem, action: string): Promise<void> {
    const key = `${shipment.id}:${action}`;
    setBusy(key);
    setError('');
    try {
      await api(dataPath('logistics.shipment', shipment.id, action), { method: 'POST' });
      await load(true);
    } catch (reason) {
      setError(errorMessage(reason, t('Không cập nhật được vận đơn.')));
      await load(true);
    } finally {
      setBusy('');
    }
  }

  async function confirmDelivered(shipment: ShipmentBoardItem): Promise<void> {
    const proof = deliveryProof[shipment.id] || {};
    const receivedBy = proof.receivedBy?.trim() || '';
    const evidence = proof.evidence?.trim() || '';
    const lines = shipment.lines || [];
    const deliveredLines = lines.map((line, index) => {
      const receivedQty = String(proof.deliveredQuantities?.[index] ?? line.qty ?? '0');
      const shipmentLine = { ...line };
      delete shipmentLine.productName;
      return { ...shipmentLine, qty: receivedQty };
    }).filter((line) => { try { return compareDecimals(line.qty, '0') > 0; } catch { return false; } });
    const invalidQuantity = lines.some((line, index) => {
      const receivedValue = proof.deliveredQuantities?.[index] ?? line.qty ?? 0;
      try { return compareDecimals(receivedValue, '0') < 0 || !isDeliveredWithinLimit(receivedValue, line.qty || 0); } catch { return true; }
    });
    const hasShortDelivery = lines.some((line, index) => isDeliveredShort(
      proof.deliveredQuantities?.[index] ?? line.qty ?? 0,
      line.qty || 0,
    ));
    const shortReason = proof.shortDeliveryReason?.trim() || '';
    if (!receivedBy && !evidence) {
      setError(t('Nhập tên người nhận hoặc mã/bằng chứng giao hàng trước khi xác nhận.'));
      return;
    }
    if (!deliveredLines.length || invalidQuantity) {
      setError(t('Số lượng giao thực tế phải hợp lệ và không vượt số lượng trên vận đơn.'));
      return;
    }
    if (hasShortDelivery && (shortReason.length < 5 || shortReason.length > 500)) {
      setError(t('Giao thiếu cần lý do từ 5 đến 500 ký tự.'));
      return;
    }
    const key = `${shipment.id}:delivered`;
    setBusy(key);
    setError('');
    try {
      await api(dataPath('logistics.shipment', shipment.id, 'delivered'), {
        method: 'POST',
        body: {
          ...(receivedBy ? { received_by: receivedBy } : {}),
          ...(evidence ? { delivery_evidence: evidence } : {}),
          delivered_lines: deliveredLines,
          ...(hasShortDelivery ? { short_delivery_reason: shortReason } : {}),
        },
      });
      setDeliveryProof((current) => { const next = { ...current }; delete next[shipment.id]; return next; });
      await load(true);
    } catch (reason) {
      setError(errorMessage(reason, t('Không hoàn tất được giao hàng. Kiểm tra bằng chứng giao hàng và số lượng đã điều phối.')));
      await load(true);
    } finally {
      setBusy('');
    }
  }

  async function redeliver(shipment: ShipmentBoardItem): Promise<void> {
    setBusy(`${shipment.id}:redeliver`);
    setError('');
    try {
      const result = await api<{ id: string }>(tenantPath(`/reports/logistics/shipments/${encodeURIComponent(shipment.id)}/redeliver`), { method: 'POST' });
      location.hash = recordHref('logistics.shipment', result.id);
    } catch (reason) {
      setError(errorMessage(reason, t('Không tạo được vận đơn giao lại.')));
      await load(true);
    } finally {
      setBusy('');
    }
  }

  const changeDeliveredQuantity = (shipmentId: string, index: number, value: string): void => setDeliveryProof((current) => ({
    ...current,
    [shipmentId]: { ...current[shipmentId], deliveredQuantities: { ...current[shipmentId]?.deliveredQuantities, [index]: value } },
  }));
  const changeShortDeliveryReason = (shipmentId: string, value: string): void => setDeliveryProof((current) => ({
    ...current,
    [shipmentId]: { ...current[shipmentId], shortDeliveryReason: value },
  }));
  const changeReceivedBy = (shipmentId: string, value: string): void => setDeliveryProof((current) => ({
    ...current,
    [shipmentId]: { ...current[shipmentId], receivedBy: value },
  }));
  const changeEvidence = (shipmentId: string, value: string): void => setDeliveryProof((current) => ({
    ...current,
    [shipmentId]: { ...current[shipmentId], evidence: value },
  }));

  return {
    busy, deliveryProof, transition, confirmDelivered, redeliver,
    changeDeliveredQuantity, changeShortDeliveryReason, changeReceivedBy, changeEvidence,
  };
}
