import { useCallback, useEffect, useState } from 'react';
import { app, can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface PosWorkbenchDataState {
  warehouses: Map<string, RecordRow>;
  branches: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  units: Map<string, RecordRow>;
  taxes: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  accounts: Map<string, RecordRow>;
  sessions: RecordRow[];
  orders: RecordRow[];
  returns: RecordRow[];
  prescriptions: RecordRow[];
  cashMovements: RecordRow[];
}

const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] =>
  Array.isArray(response?.items) ? response.items : [];
const emptyData = (): PosWorkbenchDataState => ({
  warehouses: new Map(), branches: new Map(), products: new Map(), units: new Map(), taxes: new Map(), parties: new Map(),
  accounts: new Map(), sessions: [], orders: [], returns: [], prescriptions: [], cashMovements: [],
});

export function usePosWorkbenchData(translate: TranslateFn) {
  const [data, setData] = useState<PosWorkbenchDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true);
    setError('');
    try {
      const pharmacyEnabled = app.meta?.modules?.some((module) => module.id === 'pharmacy');
      const emptyMap = (): Map<string, RecordRow> => new Map();
      const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
      const { data: reads, errors } = await loadIndependentData({
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        branches: can('master-data.branch.read') ? loadRefs('master-data.branch') : Promise.resolve(emptyMap()),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(emptyMap()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        taxes: can('master-data.tax.read') ? loadRefs('master-data.tax') : Promise.resolve(emptyMap()),
        accounts: can('accounting.account.read') ? loadRefs('accounting.account') : Promise.resolve(emptyMap()),
        sessionResponse: can('pos.pos_session.read') ? loadAllResponse('pos.pos_session') : Promise.resolve(emptyResponse()),
        orderResponse: can('pos.pos_order.read') ? loadAllResponse('pos.pos_order') : Promise.resolve(emptyResponse()),
        movementResponse: can('pos.cash_movement.read') ? loadAllResponse('pos.cash_movement') : Promise.resolve(emptyResponse()),
        prescriptionResponse: pharmacyEnabled && can('pharmacy.prescription.read') ? loadAllResponse('pharmacy.prescription') : Promise.resolve(emptyResponse()),
        returnResponse: can('pos.pos_return.read') ? loadAllResponse('pos.pos_return') : Promise.resolve(emptyResponse()),
      }, {
        warehouses: emptyMap(), branches: emptyMap(), products: emptyMap(), units: emptyMap(), parties: emptyMap(), taxes: emptyMap(), accounts: emptyMap(),
        sessionResponse: emptyResponse(), orderResponse: emptyResponse(), movementResponse: emptyResponse(), prescriptionResponse: emptyResponse(), returnResponse: emptyResponse(),
      });
      if (!isCurrent()) return;
      const { warehouses, branches, products, units, parties, taxes, accounts, sessionResponse, orderResponse, movementResponse, prescriptionResponse, returnResponse } = reads;
      const firstError = errors[0] as { message?: string } | undefined;
      setError(firstError?.message || (errors.length ? translate('Một số dữ liệu POS không tải được.') : ''));
      setData({
        warehouses, branches, products, units, parties, taxes, accounts,
        sessions: itemsOf(sessionResponse).filter((row) => row.status === 'open').sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))),
        orders: itemsOf(orderResponse).sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))),
        returns: itemsOf(returnResponse),
        cashMovements: itemsOf(movementResponse).filter((row) => row.status === 'draft').sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))),
        prescriptions: itemsOf(prescriptionResponse).filter((row) => ['verified', 'partially_dispensed'].includes(row.status || '')).sort((a, b) => String(a.valid_until || '').localeCompare(String(b.valid_until || ''))),
      });
    } catch (reason) {
      if (isCurrent()) setError(translate((reason as { message?: string })?.message || 'Không tải được dữ liệu quầy POS.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [translate, beginRequest]);

  useEffect(() => { load(); }, [load]);
  return { ...data, loading, error, load };
}
