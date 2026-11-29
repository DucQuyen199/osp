import { useCallback, useEffect, useState } from 'react';
import { can, loadAll, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface ClinicWorkbenchData {
  patients: RecordRow[];
  parties: Map<string, RecordRow>;
  encounters: RecordRow[];
  prescriptions: RecordRow[];
  labOrders: RecordRow[];
  products: Map<string, RecordRow>;
  units: Map<string, RecordRow>;
  warehouses: Map<string, RecordRow>;
  selectedId: string;
  setSelectedId: React.Dispatch<React.SetStateAction<string>>;
  loading: boolean;
  error: string;
  load: (quiet?: boolean) => Promise<void>;
}

export function useClinicWorkbenchData({ t }: { t: TranslateFn }): ClinicWorkbenchData {
  const [patients, setPatients] = useState<RecordRow[]>([]);
  const [parties, setParties] = useState<Map<string, RecordRow>>(() => new Map());
  const [encounters, setEncounters] = useState<RecordRow[]>([]);
  const [prescriptions, setPrescriptions] = useState<RecordRow[]>([]);
  const [labOrders, setLabOrders] = useState<RecordRow[]>([]);
  const [products, setProducts] = useState<Map<string, RecordRow>>(() => new Map());
  const [units, setUnits] = useState<Map<string, RecordRow>>(() => new Map());
  const [warehouses, setWarehouses] = useState<Map<string, RecordRow>>(() => new Map());
  const [selectedId, setSelectedId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isCurrent = beginRequest();
    if (!quiet) setLoading(true);
    setError('');
    try {
      const { data, errors } = await loadIndependentData({
        patients: can('clinic.patient.read') ? loadAll<RecordRow>('clinic.patient') : Promise.resolve([]),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(new Map<string, RecordRow>()),
        encounters: can('clinic.encounter.read') ? loadAll<RecordRow>('clinic.encounter') : Promise.resolve([]),
        prescriptions: can('clinic.prescription.read') ? loadAll<RecordRow>('clinic.prescription') : Promise.resolve([]),
        labOrders: can('clinic.lab_order.read') ? loadAll<RecordRow>('clinic.lab_order') : Promise.resolve([]),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(new Map<string, RecordRow>()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(new Map<string, RecordRow>()),
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(new Map<string, RecordRow>()),
      }, {
        patients: [], parties: new Map(), encounters: [], prescriptions: [], labOrders: [],
        products: new Map(), units: new Map(), warehouses: new Map(),
      });
      if (!isCurrent()) return;
      const encounterItems = [...data.encounters].sort((a, b) => String(b.created_at || '').localeCompare(String(a.created_at || '')));
      setPatients(data.patients); setParties(data.parties); setEncounters(encounterItems);
      setPrescriptions(data.prescriptions); setLabOrders(data.labOrders);
      setProducts(data.products); setUnits(data.units); setWarehouses(data.warehouses);
      setSelectedId((current) => encounterItems.some((item) => item.id === current)
        ? current : encounterItems.find((item) => item.status === 'open')?.id || encounterItems[0]?.id || '');
      if (errors.length) {
        setError(errors.map((reason) => (reason as Error | undefined)?.message || t('Không tải được một phần dữ liệu phòng khám.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError((reason as Error).message || t('Không tải được dữ liệu phòng khám.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginRequest, t]);

  useEffect(() => { void load(); }, [load]);

  return {
    patients, parties, encounters, prescriptions, labOrders, products, units, warehouses,
    selectedId, setSelectedId, loading, error, load,
  };
}
