import { useEffect, useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { api, dataPath, session } from '../../../lib/api.ts';
import { clearPersistentIdempotencyRequest, getPersistentIdempotencyRequest } from '../../../lib/idempotency.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface SiteFormState {
  name: string;
  project: string;
  address: string;
}

export interface DiaryFormState {
  site: string;
  date: string;
  weather: string;
  notes: string;
}

export interface BoqFormState {
  project: string;
  supersedes: string;
  revision_reason: string;
}

export interface BoqLineDraft {
  rowId: string;
  description: string;
  unit: string;
  product: string;
  uom: string;
  qty: string;
  unit_price: string;
}

export interface SubcontractFormState {
  project: string;
  vendor: string;
  value: string;
  scope: string;
}

export interface ClaimFormState {
  subcontract: string;
  period: string;
  amount: string;
  notes: string;
}

export interface MaterialRequestFormState {
  warehouse: string;
  sourcing_method: string;
  supplier: string;
  requested_by: string;
  reason: string;
}

const blankBoqLine = (): BoqLineDraft => ({
  rowId: crypto.randomUUID(), description: '', unit: '', product: '', uom: '', qty: '1', unit_price: '',
});

export interface UseConstructionWorkflowParams {
  load: (quiet?: boolean) => Promise<void>;
  projectId: string;
  setProjectId: Dispatch<SetStateAction<string>>;
  projects: RecordRow[];
  sites: RecordRow[];
  subcontracts: RecordRow[];
  parties: Map<string, RecordRow>;
  products: Map<string, RecordRow>;
  units: Map<string, RecordRow>;
  warehouses: RecordRow[];
  setError: Dispatch<SetStateAction<string>>;
  t: TranslateFn;
  today: () => string;
}

export function useConstructionWorkflow({
  load, projectId, setProjectId, projects, sites, subcontracts, parties, products, units, warehouses, setError, t, today,
}: UseConstructionWorkflowParams) {
  const [siteForm, setSiteForm] = useState<SiteFormState>({ name: '', project: '', address: '' });
  const [diaryForm, setDiaryForm] = useState<DiaryFormState>({ site: '', date: today(), weather: '', notes: '' });
  const [boqForm, setBoqForm] = useState<BoqFormState>({ project: '', supersedes: '', revision_reason: '' });
  const [boqLines, setBoqLines] = useState<BoqLineDraft[]>([blankBoqLine()]);
  const [subcontractForm, setSubcontractForm] = useState<SubcontractFormState>({ project: '', vendor: '', value: '', scope: '' });
  const [claimForm, setClaimForm] = useState<ClaimFormState>({ subcontract: '', period: today(), amount: '', notes: '' });
  const [materialRequestForm, setMaterialRequestForm] = useState<MaterialRequestFormState>({
    warehouse: '', sourcing_method: 'competitive', supplier: '', requested_by: '', reason: '',
  });
  const [createdMaterialRequests, setCreatedMaterialRequests] = useState<Record<string, RecordRow>>({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  async function createRecord(qname: string, payload: Record<string, unknown>): Promise<RecordRow> {
    const scope = `${session.current()?.tenantId || ''}:create:${qname}`;
    const { key, fingerprint } = getPersistentIdempotencyRequest(scope, JSON.stringify(payload));
    const result = await api<RecordRow>(dataPath(qname), {
      method: 'POST',
      body: payload,
      headers: { 'idempotency-key': key },
    });
    clearPersistentIdempotencyRequest(scope, fingerprint);
    return result;
  }

  useEffect(() => {
    setSiteForm((current) => ({ ...current, project: current.project || projects.find((row) => ['planned', 'active'].includes(row.status || ''))?.id || '' }));
    setDiaryForm((current) => ({ ...current, site: current.site || sites.find((site) => site.project === projects[0]?.id)?.id || sites.find((site) => !site.project)?.id || '' }));
    setBoqForm((current) => ({ ...current, project: current.project || projects.find((row) => ['planned', 'active'].includes(row.status || ''))?.id || '' }));
    setSubcontractForm((current) => ({ ...current, project: current.project || projects.find((row) => row.status === 'active')?.id || '', vendor: current.vendor || [...parties.keys()][0] || '' }));
    setClaimForm((current) => ({ ...current, subcontract: current.subcontract || subcontracts.find((row) => row.status === 'signed')?.id || '' }));
    setMaterialRequestForm((current) => ({ ...current, warehouse: warehouses.some((row) => row.id === current.warehouse) ? current.warehouse : warehouses[0]?.id || '' }));
  }, [projects, sites, subcontracts, parties, warehouses]);

  async function run<T>(key: string, operation: () => Promise<T>, success: string): Promise<T | boolean> {
    setBusy(key); setError(''); setNotice('');
    try { const result = await operation(); setNotice(t(success)); await load(true); return result ?? true; }
    catch (reason) { setError(t((reason as { message?: string })?.message || 'Thao tác không thành công.')); await load(true); return false; }
    finally { setBusy(''); }
  }

  async function createSite(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const created = await run('site', () => createRecord('construction.site', { ...siteForm, project: projectId || undefined }), 'Đã tạo hồ sơ công trường.');
    if (created) setSiteForm((current) => ({ ...current, name: '', address: '' }));
  }

  async function createDiary(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload = { ...diaryForm, weather: diaryForm.weather || undefined, notes: diaryForm.notes || undefined };
    const created = await run('diary', () => createRecord('construction.site_diary', payload), 'Đã ghi nhật ký thi công. Nhật ký được lưu thành lịch sử không thể sửa.');
    if (created) setDiaryForm((current) => ({ ...current, weather: '', notes: '' }));
  }

  async function createBoq(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const created = await run('boq', async () => {
      const payload = {
        project: boqForm.project,
        supersedes: boqForm.supersedes || undefined,
        revision_reason: boqForm.revision_reason || undefined,
        items: boqLines.map((line) => ({
          description: line.description.trim(), unit: line.unit.trim(), qty: String(line.qty), unit_price: String(line.unit_price),
          ...(line.product ? { product: line.product, uom: line.uom || undefined } : {}),
        })),
      };
      await createRecord('construction.boq', payload);
    }, 'Đã lập dự toán BOQ nháp; tổng giá trị được máy chủ tính từ khối lượng và đơn giá.');
    if (created) {
      setBoqLines([blankBoqLine()]);
      setBoqForm((current) => ({ ...current, supersedes: '', revision_reason: '' }));
    }
  }

  async function createSubcontract(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const payload = { ...subcontractForm, project: projectId, value: String(subcontractForm.value) };
    const created = await run('subcontract', () => createRecord('construction.subcontract', payload), 'Đã lập dự thảo hợp đồng thầu phụ.');
    if (created) setSubcontractForm((current) => ({ ...current, value: '', scope: '' }));
  }

  async function createClaim(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const contract = subcontracts.find((row) => row.id === claimForm.subcontract);
    if (!contract) return;
    const payload = { ...claimForm, vendor: contract.vendor, amount: String(claimForm.amount), notes: claimForm.notes || undefined };
    const created = await run('claim', () => createRecord('construction.progress_claim', payload), 'Đã lập hồ sơ nghiệm thu/đề nghị thanh toán nháp.');
    if (created) setClaimForm((current) => ({ ...current, amount: '', notes: '' }));
  }

  async function createMaterialRequest(event: FormEvent<HTMLFormElement>, boq: RecordRow | undefined): Promise<void> {
    event.preventDefault();
    if (!boq || !materialRequestForm.warehouse) return;
    const payload = {
      boq: boq.id,
      warehouse: materialRequestForm.warehouse,
      sourcing_method: materialRequestForm.sourcing_method,
      ...(materialRequestForm.sourcing_method === 'direct' && materialRequestForm.supplier ? { supplier: materialRequestForm.supplier } : {}),
      ...(materialRequestForm.requested_by.trim() ? { requested_by: materialRequestForm.requested_by.trim() } : {}),
      ...(materialRequestForm.reason.trim() ? { reason: materialRequestForm.reason.trim() } : { reason: `Vật tư theo ${boq.number}` }),
    };
    const created = await run('material-request', () => createRecord('construction.material_request', payload), 'Đã tạo đề nghị mua nháp liên kết với BOQ. Rà soát và gửi duyệt trong Mua hàng.');
    if (created && typeof created === 'object') {
      setCreatedMaterialRequests((current) => ({ ...current, [boq.id]: created }));
      setMaterialRequestForm((current) => ({ ...current, supplier: '', requested_by: '', reason: '' }));
    }
  }

  async function transition(entityQname: string, row: RecordRow, verb: string, success: string): Promise<void> {
    await run(`${row.id}:${verb}`, () => api(dataPath(entityQname, row.id, verb), { method: 'POST' }), success);
  }

  function selectProject(id: string): void {
    setProjectId(id);
    setSiteForm((current) => ({ ...current, project: id }));
    setSubcontractForm((current) => ({ ...current, project: id }));
    setDiaryForm((current) => ({ ...current, site: sites.find((site) => site.project === id)?.id || sites.find((site) => !site.project)?.id || '' }));
  }

  function addBoqLine(): void { setBoqLines((current) => [...current, blankBoqLine()]); }
  function updateBoqLine(index: number, field: keyof BoqLineDraft, value: string): void {
    setBoqLines((current) => current.map((line, i) => {
      if (i !== index) return line;
      if (field === 'product') {
        const product = products.get(value);
        const uom = product?.uom || '';
        return { ...line, product: value, uom, unit: units.get(uom)?.name || line.unit };
      }
      if (field === 'uom') return { ...line, uom: value, unit: units.get(value)?.name || line.unit };
      return { ...line, [field]: value };
    }));
  }
  function removeBoqLine(index: number): void { setBoqLines((current) => current.filter((_, i) => i !== index)); }
  function reviseBoq(row: RecordRow): void {
    setBoqForm({ project: row.project, supersedes: row.id, revision_reason: '' });
    setBoqLines(((row.items || []) as RecordRow[]).map((item) => ({
      ...blankBoqLine(),
      description: item.description || '',
      unit: item.unit || '',
      product: item.product || '',
      uom: item.uom || '',
      qty: String(item.qty || 1),
      unit_price: String(item.unit_price || 0),
    })));
  }

  return {
    siteForm, setSiteForm, diaryForm, setDiaryForm, boqForm, setBoqForm, boqLines, setBoqLines,
    materialRequestForm, setMaterialRequestForm,
    createdMaterialRequests,
    subcontractForm, setSubcontractForm, claimForm, setClaimForm,
    busy, notice, createSite, createDiary, createBoq, createSubcontract, createClaim, createMaterialRequest, transition,
    selectProject, addBoqLine, updateBoqLine, removeBoqLine, reviseBoq,
  };
}
