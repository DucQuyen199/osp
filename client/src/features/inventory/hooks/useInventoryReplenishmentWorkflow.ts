import { useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';

export interface ReplenishmentNotice {
  id?: string;
  message: string;
}

export interface UseInventoryReplenishmentWorkflowParams {
  load: () => Promise<void>;
  clearLoadError: () => void;
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useInventoryReplenishmentWorkflow({ load, clearLoadError }: UseInventoryReplenishmentWorkflowParams) {
  const [creatingWarehouse, setCreatingWarehouse] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<ReplenishmentNotice | null>(null);

  async function createRequisition(warehouseId: string): Promise<void> {
    clearLoadError(); setCreatingWarehouse(warehouseId); setError(''); setNotice(null);
    try {
      const requisition = await api<{ id?: string }>(tenantPath('/reports/inventory/replenishment/purchase-requisitions'), {
        method: 'POST', body: { warehouseId },
      });
      setNotice(requisition?.id ? {
        id: requisition.id,
        message: `${uiText('Đã tạo đề nghị mua nháp')} ${requisition.id}. ${uiText('Hãy bổ sung nhà cung cấp và đơn giá trước khi gửi duyệt.')}`,
      } : { message: uiText('Đã tạo đề nghị mua nháp.') });
      await load();
    } catch (reason) {
      await load();
      setError(errorMessage(reason, uiText('Không tạo được đề nghị mua.')));
    } finally {
      setCreatingWarehouse('');
    }
  }

  return { creatingWarehouse, error, notice, createRequisition };
}
