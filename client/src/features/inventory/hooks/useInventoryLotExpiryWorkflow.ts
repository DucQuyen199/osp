import { useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { statusLabel, uiText } from '../../../lib/i18n.ts';

export interface WriteoffWarehouseTarget {
  id: string;
  name: string;
}

export interface WriteoffNotice {
  id?: string;
  message: string;
}

interface WriteoffCountResult {
  id?: string;
  existing?: boolean;
  status?: string;
  lineCount?: number;
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useInventoryLotExpiryWorkflow() {
  const [creatingWarehouse, setCreatingWarehouse] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<WriteoffNotice | null>(null);

  async function createWriteoff(warehouse: WriteoffWarehouseTarget): Promise<void> {
    setCreatingWarehouse(warehouse.id); setError(''); setNotice(null);
    try {
      const result = await api<WriteoffCountResult>(tenantPath('/reports/inventory/lot-expiry/writeoff-counts'), {
        method: 'POST', body: { warehouseId: warehouse.id },
      });
      setNotice({
        id: result.id,
        message: result.existing
          ? `${uiText('Đã có phiếu kiểm kê')} ${statusLabel(result.status || '')} ${uiText('cho')} ${warehouse.name}.`
          : `${uiText('Đã tạo phiếu kiểm kê nháp gồm')} ${result.lineCount ?? 0} ${uiText('vị trí lô hết hạn tại')} ${warehouse.name}.`,
      });
    } catch (reason) {
      setError(errorMessage(reason, uiText('Không tạo được phiếu kiểm kê xử lý hàng hết hạn.')));
    } finally {
      setCreatingWarehouse('');
    }
  }

  return { creatingWarehouse, error, notice, createWriteoff };
}
