import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, SetStateAction } from 'react';
import { addDecimals } from '../../../lib/decimal.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';

interface TaggedListResponse extends ListResponse<RecordRow> {
  sourceLoaded?: boolean;
}

const emptyResponse = (sourceLoaded = false): TaggedListResponse => ({ items: [], sourceLoaded });
const emptyMap = (): Map<string, RecordRow> => new Map();

export interface PharmacyWorkbenchData {
  products: RecordRow[];
  units: Map<string, RecordRow>;
  parties: Map<string, RecordRow>;
  prescriptions: RecordRow[];
  returnInspections: RecordRow[];
  returnDispositions: RecordRow[];
  setReturnDispositions: Dispatch<SetStateAction<RecordRow[]>>;
  dispensedByPrescription: Map<string, Map<string, string>>;
  dispensedDataAvailable: boolean;
  loading: boolean;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  load: () => Promise<void>;
}

/** Owns pharmacy reference, prescription, dispense, and returned-medicine reads. */
export function usePharmacyWorkbenchData({ t }: { t: TranslateFn }): PharmacyWorkbenchData {
  const [products, setProducts] = useState<RecordRow[]>([]);
  const [units, setUnits] = useState<Map<string, RecordRow>>(() => new Map());
  const [parties, setParties] = useState<Map<string, RecordRow>>(() => new Map());
  const [prescriptions, setPrescriptions] = useState<RecordRow[]>([]);
  const [returnInspections, setReturnInspections] = useState<RecordRow[]>([]);
  const [returnDispositions, setReturnDispositions] = useState<RecordRow[]>([]);
  const [dispensedByPrescription, setDispensedByPrescription] = useState<Map<string, Map<string, string>>>(() => new Map());
  const [dispensedDataAvailable, setDispensedDataAvailable] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginRequest();
    setLoading(true); setError('');
    try {
      const { data, errors } = await loadIndependentData({
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(emptyMap()),
        prescriptions: can('pharmacy.prescription.read') ? loadAllResponse<RecordRow>('pharmacy.prescription') : Promise.resolve(emptyResponse()),
        orders: can('pos.pos_order.read')
          ? loadAllResponse<RecordRow>('pos.pos_order').then((response): TaggedListResponse => ({ ...response, sourceLoaded: true }))
          : Promise.resolve(emptyResponse()),
        inspections: can('quality.inspection.read') ? loadAllResponse<RecordRow>('quality.inspection') : Promise.resolve(emptyResponse()),
        dispositions: can('pharmacy.return_disposition.read') ? loadAllResponse<RecordRow>('pharmacy.return_disposition') : Promise.resolve(emptyResponse()),
      }, {
        products: emptyMap(), parties: emptyMap(), units: emptyMap(), prescriptions: emptyResponse(),
        orders: emptyResponse(), inspections: emptyResponse(), dispositions: emptyResponse(),
      });
      if (!isCurrent()) return;
      const {
        products: productMap, parties: partyMap, units: unitMap, prescriptions: rxResponse,
        orders: orderResponse, inspections: inspectionResponse, dispositions: dispositionResponse,
      } = data;
      setProducts([...productMap.values()]
        .filter((product) => product.active !== false && (product.kind || 'goods') === 'goods'
          && product.tracked !== false && product.requires_prescription === true)
        .sort((a, b) => String(a.name).localeCompare(String(b.name), 'vi')));
      setUnits(unitMap);
      setParties(partyMap);
      setPrescriptions([...(rxResponse.items || [])]
        .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))));
      setReturnInspections((inspectionResponse.items || [])
        .filter((item) => item.source === 'pharmacy_return')
        .sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || ''))));
      setReturnDispositions(dispositionResponse.items || []);
      setDispensedDataAvailable((orderResponse as TaggedListResponse).sourceLoaded === true);
      const dispensed = new Map<string, Map<string, string>>();
      for (const order of orderResponse.items || []) {
        // A refund reverses the sale, but it does not mean the medicine was
        // physically returned. The backend's prescription limit check counts
        // both completed and refunded orders for the same reason.
        if (!['completed', 'refunded'].includes(String(order.status || '')) || !order.prescription) continue;
        const rxId = String(order.prescription);
        const quantities = dispensed.get(rxId) || new Map<string, string>();
        for (const line of Array.isArray(order.lines) ? (order.lines as RecordRow[]) : []) {
          if (!line.product) continue;
          const productId = String(line.product);
          quantities.set(productId, addDecimals([quantities.get(productId) || '0', line.base_qty ?? line.qty ?? 0]));
        }
        dispensed.set(rxId, quantities);
      }
      setDispensedByPrescription(dispensed);
      if (errors.length) {
        setError(errors.map((reason) => (reason as Error | undefined)?.message || t('Không tải được một phần dữ liệu nhà thuốc.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as Error).message || 'Không tải được danh sách đơn thuốc.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest, t]);

  useEffect(() => { void load(); }, [load]);

  return {
    products, units, parties, prescriptions, returnInspections, returnDispositions,
    setReturnDispositions, dispensedByPrescription, dispensedDataAvailable,
    loading, error, setError, load,
  };
}
