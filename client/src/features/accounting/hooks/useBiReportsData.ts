import { type Dispatch, type SetStateAction, useCallback, useEffect, useState } from 'react';
import { api, dataPath, tenantPath } from '../../../lib/api.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, RouteState } from '../../../types/erp.ts';
import biEnglish from '../bi.en.ts';

const t = (text: string): string => uiTextWith(text, biEnglish);
const asItems = <T,>(value: ListResponse<T> | null | undefined): T[] => Array.isArray(value?.items) ? value.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });

export interface BiReportRunRecord {
  id: string;
  runAt: string;
  rowCount: number;
  result?: ListResponse<Record<string, any>>;
}

export interface UseBiReportsDataResult {
  dashboards: RecordRow[];
  reports: RecordRow[];
  kpis: RecordRow[];
  dashboard: RecordRow | null;
  report: RecordRow | null;
  result: ListResponse<Record<string, any>> | null;
  error: string;
  setError: Dispatch<SetStateAction<string>>;
  loading: boolean;
  reportRuns: BiReportRunRecord[];
  setReportRuns: Dispatch<SetStateAction<BiReportRunRecord[]>>;
  selectedRun: BiReportRunRecord | null;
  setSelectedRun: Dispatch<SetStateAction<BiReportRunRecord | null>>;
  setReport: Dispatch<SetStateAction<RecordRow | null>>;
  load: () => Promise<void>;
}

export function useBiReportsData({ route }: { route: RouteState }): UseBiReportsDataResult {
  const [dashboards, setDashboards] = useState<RecordRow[]>([]);
  const [reports, setReports] = useState<RecordRow[]>([]);
  const [kpis, setKpis] = useState<RecordRow[]>([]);
  const [dashboard, setDashboard] = useState<RecordRow | null>(null);
  const [report, setReport] = useState<RecordRow | null>(null);
  const [result, setResult] = useState<ListResponse<Record<string, any>> | null>(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reportRuns, setReportRuns] = useState<BiReportRunRecord[]>([]);
  const [selectedRun, setSelectedRun] = useState<BiReportRunRecord | null>(null);
  const beginCatalogRequest = useLatestRequest();
  const beginDetailRequest = useLatestRequest();

  const load = useCallback(async () => {
    const isCurrent = beginCatalogRequest();
    setLoading(true); setError('');
    try {
      const { data, errors } = await loadIndependentData({
        dashboards: can('bi.dashboard.read') ? loadAllResponse('bi.dashboard') : Promise.resolve(emptyResponse()),
        reports: can('bi.report.read') ? loadAllResponse('bi.report') : Promise.resolve(emptyResponse()),
        kpis: can('bi.kpi.read') ? loadAllResponse('bi.kpi') : Promise.resolve(emptyResponse()),
      }, { dashboards: emptyResponse(), reports: emptyResponse(), kpis: emptyResponse() });
      if (!isCurrent()) return;
      setDashboards(asItems(data.dashboards)); setReports(asItems(data.reports)); setKpis(asItems(data.kpis));
      if (errors.length) {
        setError(errors.map((reason) => t((reason as { message?: string })?.message || 'Không tải được danh mục báo cáo BI.')).join(' · '));
      }
    } catch (reason) {
      if (isCurrent()) setError(t((reason as { message?: string })?.message || 'Không tải được danh mục báo cáo BI.'));
    } finally {
      if (isCurrent()) setLoading(false);
    }
  }, [beginCatalogRequest]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    const isCurrent = beginDetailRequest();
    let active = true;
    setError(''); setDashboard(null); setReport(null); setResult(null); setReportRuns([]); setSelectedRun(null);
    const current = (): boolean => active && isCurrent();
    async function loadDetail(): Promise<void> {
      if (route.view === 'dashboard' && route.id) {
        try {
          const value = await api<RecordRow>(dataPath('bi.dashboard', route.id));
          if (current()) setDashboard(value);
        } catch (reason) {
          if (current()) setError(t((reason as { message?: string })?.message || 'Không tải được dashboard.'));
        }
      }
      if (route.view === 'report' && route.id) {
        let value: RecordRow;
        try {
          value = await api<RecordRow>(dataPath('bi.report', route.id));
          if (current()) setReport(value);
        } catch (reason) {
          if (current()) setError(t((reason as { message?: string })?.message || 'Không tải được báo cáo.'));
          return;
        }
        const requests: Array<Promise<unknown>> = [value.query ? api<ListResponse<Record<string, any>>>(tenantPath(`/reports/bi/${encodeURIComponent(route.id)}`)) : Promise.resolve(null)];
        if (can('bi.report.read')) requests.push(api<ListResponse<BiReportRunRecord>>(tenantPath(`/reports/bi/${encodeURIComponent(route.id)}/runs`)));
        const results = await Promise.allSettled(requests);
        if (!current()) return;
        const queryResult = results[0];
        if (queryResult.status === 'fulfilled') setResult(queryResult.value as ListResponse<Record<string, any>> | null);
        else setError(t((queryResult.reason as { message?: string })?.message || 'Không tải được báo cáo.'));
        if (requests.length > 1) {
          const runsResult = results[1];
          if (runsResult.status === 'fulfilled') setReportRuns(asItems(runsResult.value as ListResponse<BiReportRunRecord>));
          else setError((currentError) => [currentError, t((runsResult.reason as { message?: string })?.message || 'Could not load report run history.')].filter(Boolean).join(' · '));
        }
      }
    }
    void loadDetail();
    return () => { active = false; };
  }, [route.view, route.id, beginDetailRequest]);

  return {
    dashboards, reports, kpis, dashboard, report, result, error, setError,
    loading, reportRuns, setReportRuns, selectedRun, setSelectedRun, setReport, load,
  };
}
