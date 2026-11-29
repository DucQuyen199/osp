import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { can, loadRefs, loadAllResponse, loadIndependentData } from '../../../lib/state.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike, ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';
import manufacturingEnglish from '../manufacturing.en.ts';

export interface ManufacturingWipOrderRow {
  id: string;
  product: string;
  status: string;
  qualityStatus?: string | null;
  plannedQty: DecimalLike;
  goodQty: DecimalLike;
  scrapQty: DecimalLike;
  scrapReason?: string | null;
  materialCost: DecimalLike;
  finishedCost: DecimalLike;
  qcScrapCost: DecimalLike;
  wipValue: DecimalLike;
}

export interface ManufacturingWipReportData {
  orderCount?: number;
  totalWipValue: DecimalLike;
  ledgerComparisonAvailable?: boolean;
  ledgerWipBalance?: DecimalLike;
  wipVariance?: DecimalLike;
  reconciled?: boolean;
  asOf: string;
  orders?: ManufacturingWipOrderRow[];
}

const t: TranslateFn = (text) => uiTextWith(text, manufacturingEnglish);
const emptyList = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useManufacturingWipData(asOf: string) {
  const [report, setReport] = useState<ManufacturingWipReportData | null>(null);
  const [accounts, setAccounts] = useState<Map<string, RecordRow>>(emptyMap);
  const [boms, setBoms] = useState<RecordRow[]>([]);
  const [productionOrders, setProductionOrders] = useState<RecordRow[]>([]);
  const [reworkOrders, setReworkOrders] = useState<RecordRow[]>([]);
  const [productionDispositions, setProductionDispositions] = useState<RecordRow[]>([]);
  const [conditionalAcceptances, setConditionalAcceptances] = useState<RecordRow[]>([]);
  const [inspections, setInspections] = useState<RecordRow[]>([]);
  const [workCenters, setWorkCenters] = useState<Map<string, RecordRow>>(emptyMap);
  const [products, setProducts] = useState<Map<string, RecordRow>>(emptyMap);
  const [warehouses, setWarehouses] = useState<Map<string, RecordRow>>(emptyMap);
  const [units, setUnits] = useState<Map<string, RecordRow>>(emptyMap);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (): Promise<void> => {
    const isCurrent = beginRequest();
    setLoading(true);
    setLoadError('');
    try {
      const params = new URLSearchParams();
      if (asOf) params.set('asOf', asOf);
      const { data, errors } = await loadIndependentData({
        report: api<ManufacturingWipReportData | null>(`${tenantPath('/reports/manufacturing/wip')}?${params}`),
        boms: can('manufacturing.bom.read') ? loadAllResponse('manufacturing.bom') : Promise.resolve(emptyList()),
        productionOrders: can('manufacturing.production_order.read') ? loadAllResponse('manufacturing.production_order') : Promise.resolve(emptyList()),
        reworkOrders: can('manufacturing.rework_order.read') ? loadAllResponse('manufacturing.rework_order') : Promise.resolve(emptyList()),
        inspections: can('quality.inspection.read') ? loadAllResponse('quality.inspection') : Promise.resolve(emptyList()),
        dispositions: can('manufacturing.production_disposition.read') ? loadAllResponse('manufacturing.production_disposition') : Promise.resolve(emptyList()),
        acceptances: can('manufacturing.conditional_acceptance.read') ? loadAllResponse('manufacturing.conditional_acceptance') : Promise.resolve(emptyList()),
        workCenters: can('manufacturing.work_center.read') ? loadRefs('manufacturing.work_center') : Promise.resolve(emptyMap()),
        products: can('master-data.product.read') ? loadRefs('master-data.product') : Promise.resolve(emptyMap()),
        warehouses: can('inventory.warehouse.read') ? loadRefs('inventory.warehouse') : Promise.resolve(emptyMap()),
        units: can('master-data.uom.read') ? loadRefs('master-data.uom') : Promise.resolve(emptyMap()),
        accounts: can('accounting.account.read') ? loadRefs('accounting.account') : Promise.resolve(emptyMap()),
      }, {
        report: null, boms: emptyList(), productionOrders: emptyList(), reworkOrders: emptyList(),
        inspections: emptyList(), dispositions: emptyList(), acceptances: emptyList(),
        workCenters: emptyMap(), products: emptyMap(), warehouses: emptyMap(), units: emptyMap(), accounts: emptyMap(),
      });
      if (!isCurrent()) return;
      setReport(data.report);
      setBoms(Array.isArray(data.boms.items) ? data.boms.items : []);
      setProductionOrders(Array.isArray(data.productionOrders.items) ? data.productionOrders.items : []);
      setReworkOrders(Array.isArray(data.reworkOrders.items) ? data.reworkOrders.items : []);
      setProductionDispositions(Array.isArray(data.dispositions.items) ? data.dispositions.items : []);
      setConditionalAcceptances(Array.isArray(data.acceptances.items) ? data.acceptances.items : []);
      setInspections(Array.isArray(data.inspections.items) ? data.inspections.items : []);
      setWorkCenters(data.workCenters); setProducts(data.products); setWarehouses(data.warehouses); setUnits(data.units); setAccounts(data.accounts);
      if (errors.length) setLoadError(errors.map((reason) => errorMessage(reason, t('Không tải được báo cáo WIP.'))).join(' · '));
    } catch (reason) {
      if (!isCurrent()) return;
      setReport(null);
      setLoadError(errorMessage(reason, t('Không tải được báo cáo WIP.')));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [asOf, beginRequest]);

  useEffect(() => { load(); }, [load]);

  return {
    report, accounts, boms, productionOrders, reworkOrders, productionDispositions,
    conditionalAcceptances, inspections, workCenters, products, warehouses, units,
    loading, loadError, load,
  };
}
