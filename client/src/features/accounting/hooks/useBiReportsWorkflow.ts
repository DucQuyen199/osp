import { type Dispatch, type FormEvent, type SetStateAction, useState } from 'react';
import { api, dataPath, tenantPath } from '../../../lib/api.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import type { EntityField, ListResponse, RecordRow, RouteState } from '../../../types/erp.ts';
import biEnglish from '../bi.en.ts';
import type { BiDataSourceOption } from '../components/BiReportBuilderForm.tsx';
import type { BiReportRunRecord } from './useBiReportsData.ts';

const t = (text: string): string => uiTextWith(text, biEnglish);
const asItems = <T,>(value: ListResponse<T> | null | undefined): T[] => Array.isArray(value?.items) ? value.items : [];

function downloadBlob(blob: Blob, filename: string): void {
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = href;
  anchor.download = filename;
  anchor.click();
  window.setTimeout(() => URL.revokeObjectURL(href), 1000);
}

const reportWidgetTypes = (item: RecordRow | undefined): string[] => {
  if (!item?.query?.aggregate) return ['table'];
  return item.query.group_by ? ['line', 'bar', 'pie'] : ['number'];
};

export interface BiDashboardWidgetDraft {
  report: string;
  type: string;
}

export interface UseBiReportsWorkflowParams {
  route: RouteState;
  load: () => Promise<void>;
  sources: BiDataSourceOption[];
  reports: RecordRow[];
  setError: Dispatch<SetStateAction<string>>;
  setReport: Dispatch<SetStateAction<RecordRow | null>>;
  setReportRuns: Dispatch<SetStateAction<BiReportRunRecord[]>>;
}

export interface UseBiReportsWorkflowResult {
  exporting: boolean;
  creating: boolean;
  setCreating: Dispatch<SetStateAction<boolean>>;
  savingReport: boolean;
  draftName: string;
  setDraftName: Dispatch<SetStateAction<string>>;
  draftSource: string;
  setDraftSource: Dispatch<SetStateAction<string>>;
  draftOperation: string;
  setDraftOperation: Dispatch<SetStateAction<string>>;
  draftField: string;
  setDraftField: Dispatch<SetStateAction<string>>;
  draftGroup: string;
  setDraftGroup: Dispatch<SetStateAction<string>>;
  draftSearch: string;
  setDraftSearch: Dispatch<SetStateAction<string>>;
  draftFilter: string;
  setDraftFilter: Dispatch<SetStateAction<string>>;
  draftFilterValue: string;
  setDraftFilterValue: Dispatch<SetStateAction<string>>;
  draftSchedule: string;
  setDraftSchedule: Dispatch<SetStateAction<string>>;
  draftRecipients: string;
  setDraftRecipients: Dispatch<SetStateAction<string>>;
  creatingDashboard: boolean;
  setCreatingDashboard: Dispatch<SetStateAction<boolean>>;
  savingDashboard: boolean;
  dashboardName: string;
  setDashboardName: Dispatch<SetStateAction<string>>;
  widgetReportId: string;
  setWidgetReportId: Dispatch<SetStateAction<string>>;
  widgetType: string;
  setWidgetType: Dispatch<SetStateAction<string>>;
  dashboardWidgets: BiDashboardWidgetDraft[];
  setDashboardWidgets: Dispatch<SetStateAction<BiDashboardWidgetDraft[]>>;
  creatingKpi: boolean;
  setCreatingKpi: Dispatch<SetStateAction<boolean>>;
  savingKpi: boolean;
  kpiName: string;
  setKpiName: Dispatch<SetStateAction<string>>;
  kpiReportId: string;
  setKpiReportId: Dispatch<SetStateAction<string>>;
  kpiTarget: string;
  setKpiTarget: Dispatch<SetStateAction<string>>;
  kpiFormula: string;
  setKpiFormula: Dispatch<SetStateAction<string>>;
  selectedSource: BiDataSourceOption | undefined;
  sourceFields: EntityField[];
  numericFields: EntityField[];
  groupFields: EntityField[];
  selectedWidgetReport: RecordRow | undefined;
  widgetTypeOptions: string[];
  kpiReports: RecordRow[];
  reportWidgetTypes: (item: RecordRow | undefined) => string[];
  exportReport: () => Promise<void>;
  createReport: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  runReportAction: (action: string) => Promise<void>;
  addDashboardWidget: () => void;
  createDashboard: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  createKpi: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}

export function useBiReportsWorkflow({
  route,
  load,
  sources,
  reports,
  setError,
  setReport,
  setReportRuns,
}: UseBiReportsWorkflowParams): UseBiReportsWorkflowResult {
  const [exporting, setExporting] = useState(false);
  const [creating, setCreating] = useState(false);
  const [savingReport, setSavingReport] = useState(false);
  const [draftName, setDraftName] = useState('');
  const [draftSource, setDraftSource] = useState('');
  const [draftOperation, setDraftOperation] = useState('rows');
  const [draftField, setDraftField] = useState('');
  const [draftGroup, setDraftGroup] = useState('');
  const [draftSearch, setDraftSearch] = useState('');
  const [draftFilter, setDraftFilter] = useState('');
  const [draftFilterValue, setDraftFilterValue] = useState('');
  const [draftSchedule, setDraftSchedule] = useState('');
  const [draftRecipients, setDraftRecipients] = useState('');
  const [creatingDashboard, setCreatingDashboard] = useState(false);
  const [savingDashboard, setSavingDashboard] = useState(false);
  const [dashboardName, setDashboardName] = useState('');
  const [widgetReportId, setWidgetReportId] = useState('');
  const [widgetType, setWidgetType] = useState('table');
  const [dashboardWidgets, setDashboardWidgets] = useState<BiDashboardWidgetDraft[]>([]);
  const [creatingKpi, setCreatingKpi] = useState(false);
  const [savingKpi, setSavingKpi] = useState(false);
  const [kpiName, setKpiName] = useState('');
  const [kpiReportId, setKpiReportId] = useState('');
  const [kpiTarget, setKpiTarget] = useState('');
  const [kpiFormula, setKpiFormula] = useState('');

  const selectedSource = sources.find((item) => item.qname === draftSource) || sources[0];
  const sourceFields = selectedSource?.fields || [];
  const numericFields = sourceFields.filter((field) => ['number', 'money'].includes(field.type));
  const groupFields = sourceFields.filter((field) => !['json', 'text'].includes(field.type));
  const selectedWidgetReport = reports.find((item) => item.id === widgetReportId);
  const widgetTypeOptions = reportWidgetTypes(selectedWidgetReport);
  const kpiReports = reports.filter((item) => item.query?.aggregate && !item.query?.group_by);

  async function exportReport(): Promise<void> {
    if (!route.id || exporting) return;
    setExporting(true); setError('');
    try {
      const response = await api<Response>(tenantPath(`/reports/bi/${encodeURIComponent(route.id)}/export`), { raw: true });
      downloadBlob(await response.blob(), `bi-report-${route.id}.csv`);
    } catch (reason) { setError(t((reason as { message?: string })?.message || 'Không xuất được báo cáo.')); }
    finally { setExporting(false); }
  }

  async function createReport(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (savingReport || !draftName.trim() || !selectedSource) return;
    const query: Record<string, unknown> = { source: selectedSource.qname, limit: 100 };
    if (draftSearch.trim()) query.search = draftSearch.trim();
    if (draftFilter && draftFilterValue.trim()) query.filters = { [draftFilter]: draftFilterValue.trim() };
    if (draftOperation !== 'rows') {
      query.aggregate = { operation: draftOperation, ...(draftField ? { field: draftField } : {}) };
      if (draftGroup) query.group_by = draftGroup;
    }
    setSavingReport(true); setError('');
    try {
      const emailRecipients = draftRecipients.split(/[\n,;]/).map((email) => email.trim()).filter(Boolean);
      const created = await api<{ id?: string }>(dataPath('bi.report'), { method: 'POST', body: { name: draftName.trim(), query, ...(draftSchedule ? { schedule: draftSchedule } : {}), ...(emailRecipients.length ? { email_recipients: emailRecipients } : {}) } });
      setDraftName(''); setDraftSchedule(''); setDraftRecipients(''); setCreating(false);
      await load();
      if (created?.id) window.location.hash = `#/reports/bi/report/${encodeURIComponent(created.id)}`;
    } catch (reason) { setError(t((reason as { message?: string })?.message || 'Could not create report.')); }
    finally { setSavingReport(false); }
  }

  async function runReportAction(action: string): Promise<void> {
    if (!route.id) return;
    setError('');
    try {
      await api(dataPath('bi.report', route.id, action), { method: 'POST' });
      const [updated, runs] = await Promise.all([
        api<RecordRow>(dataPath('bi.report', route.id)),
        api<ListResponse<BiReportRunRecord>>(tenantPath(`/reports/bi/${encodeURIComponent(route.id)}/runs`)),
      ]);
      setReport(updated); setReportRuns(asItems(runs));
    } catch (reason) { setError(t((reason as { message?: string })?.message || 'Could not update report schedule.')); }
  }

  function addDashboardWidget(): void {
    const reportItem = reports.find((item) => item.id === widgetReportId);
    if (!reportItem || !reportWidgetTypes(reportItem).includes(widgetType) || dashboardWidgets.length >= 24) return;
    setDashboardWidgets((items) => [...items, { report: reportItem.id, type: widgetType }]);
  }

  async function createDashboard(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (savingDashboard || !dashboardName.trim() || !dashboardWidgets.length) return;
    setSavingDashboard(true); setError('');
    try {
      const created = await api<{ id?: string }>(dataPath('bi.dashboard'), { method: 'POST', body: { name: dashboardName.trim(), widgets: dashboardWidgets } });
      setCreatingDashboard(false); setDashboardName(''); setDashboardWidgets([]);
      await load();
      if (created?.id) window.location.hash = `#/reports/bi/dashboard/${encodeURIComponent(created.id)}`;
    } catch (reason) { setError(t((reason as { message?: string })?.message || 'Could not create dashboard.')); }
    finally { setSavingDashboard(false); }
  }

  async function createKpi(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    if (savingKpi || !kpiName.trim() || !kpiReportId) return;
    const body: Record<string, unknown> = { name: kpiName.trim(), report: kpiReportId };
    if (kpiTarget.trim()) body.target = kpiTarget;
    if (kpiFormula.trim()) body.formula = kpiFormula.trim();
    setSavingKpi(true); setError('');
    try {
      await api(dataPath('bi.kpi'), { method: 'POST', body });
      setCreatingKpi(false); setKpiName(''); setKpiTarget(''); setKpiFormula('');
      await load();
    } catch (reason) { setError(t((reason as { message?: string })?.message || 'Could not create KPI.')); }
    finally { setSavingKpi(false); }
  }

  return {
    exporting, creating, setCreating, savingReport, draftName, setDraftName, draftSource, setDraftSource,
    draftOperation, setDraftOperation, draftField, setDraftField, draftGroup, setDraftGroup,
    draftSearch, setDraftSearch, draftFilter, setDraftFilter, draftFilterValue, setDraftFilterValue,
    draftSchedule, setDraftSchedule, draftRecipients, setDraftRecipients,
    creatingDashboard, setCreatingDashboard, savingDashboard, dashboardName,
    setDashboardName, widgetReportId, setWidgetReportId, widgetType, setWidgetType, dashboardWidgets,
    setDashboardWidgets, creatingKpi, setCreatingKpi, savingKpi, kpiName, setKpiName, kpiReportId,
    setKpiReportId, kpiTarget, setKpiTarget, kpiFormula, setKpiFormula, selectedSource, sourceFields,
    numericFields, groupFields, selectedWidgetReport, widgetTypeOptions, kpiReports, reportWidgetTypes, exportReport,
    createReport, runReportAction, addDashboardWidget, createDashboard, createKpi,
  };
}
