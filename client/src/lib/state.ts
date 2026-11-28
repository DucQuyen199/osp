import { api, dataPath, onDataMutation, session, tenantPath } from './api.ts';
import { fieldLabel, setBaseCurrency } from './i18n.ts';
import type { EntityDef, EntityField, IndependentReadResult, ListResponse, ModuleMeta, RecordRow, TenantMeta, UserInfo } from '../types/erp.ts';

export interface AppState {
  meta: TenantMeta | null;
  user: UserInfo | null;
  summary: Record<string, unknown>;
  entities: Map<string, { def: EntityDef; module: ModuleMeta }>;
}

export const app: AppState = {
  meta: null,
  user: null,
  summary: {},
  entities: new Map(), // qname -> {def, module}
};

let revision = 0;
const appListeners = new Set<() => void>();

export function subscribeAppState(listener: () => void): () => void {
  appListeners.add(listener);
  return () => { appListeners.delete(listener); };
}

export function getAppStateRevision(): number {
  return revision;
}

export function publishAppState(): void {
  revision += 1;
  for (const listener of appListeners) listener();
}

export function resetAppState(): void {
  app.meta = null;
  app.user = null;
  app.summary = {};
  app.entities.clear();
  resetCaches();
  publishAppState();
}

export async function loadMeta(): Promise<TenantMeta> {
  const s = session.current();
  const [meta, me] = await Promise.all([
    api<TenantMeta>(tenantPath('/meta')),
    api<{ user: UserInfo }>('/api/auth/me'),
  ]);
  app.meta = meta;
  setBaseCurrency(meta.settings?.baseCurrency || 'VND');
  app.user = me.user;
  app.entities.clear();
  for (const m of meta.modules) for (const e of m.entities) app.entities.set(`${m.id}.${e.name}`, { def: e, module: m });
  if (s) s.tenantName = meta.name;
  publishAppState();
  return meta;
}

export async function loadSummary(): Promise<Record<string, unknown>> {
  try {
    app.summary = await api<Record<string, unknown>>(tenantPath('/summary'));
  } catch {
    app.summary = {};
  }
  publishAppState();
  return app.summary;
}

export const entity = (qname: string): EntityDef | undefined => app.entities.get(qname)?.def;
export const moduleOf = (qname: string): ModuleMeta | undefined => app.entities.get(qname)?.module;

/** Tên hiển thị của entity theo thuật ngữ ngành (ví dụ "Bệnh nhân" thay cho "Đối tác"). */
export const entityLabel = (qname: string): string => app.meta?.terminology?.[qname] || entity(qname)?.label || qname;

export function fieldLabelOf(qname: string, name: string): string {
  // Thuật ngữ của ngành áp dụng cho trường tham chiếu tới entity có tên riêng ("party" -> "Bệnh nhân")
  const def = entity(qname);
  const f = def?.fields.find((x) => x.name === name);
  if (f?.type === 'ref' && f.ref && app.meta?.terminology?.[f.ref] && (name === 'party' || name === f.ref.split('.')[1])) {
    return app.meta.terminology[f.ref];
  }
  return fieldLabel(name);
}

// ───── Quyền phía client ─────
function permMatch(pattern: string, perm: string): boolean {
  if (pattern === '*') return true;
  const p = pattern.split('.');
  const q = perm.split('.');
  for (let i = 0; i < p.length; i++) {
    if (p[i] === '*') {
      if (i === p.length - 1) return q.length > i;
      if (q.length <= i) return false;
      continue;
    }
    if (p[i] !== q[i]) return false;
  }
  return p.length === q.length;
}

export function can(perm: string): boolean {
  const roles = app.user?.roles || [];
  return roles.some((r) => (app.meta?.roles?.[r]?.permissions || []).some((p) => permMatch(p, perm)));
}
export const isAdmin = (): boolean => can('tenant.admin');

// ───── Hiển thị bản ghi tham chiếu ─────
const LABEL_FIELDS = ['name', 'title', 'subject', 'sku', 'code', 'number', 'plate', 'period', 'memo', 'reading'];
export function recordLabel(qname: string, rec: RecordRow | null | undefined): string {
  if (!rec) return '—';
  const def = entity(qname);
  const f = LABEL_FIELDS.find((k) => rec[k] != null && rec[k] !== '' && def?.fields.some((x) => x.name === k));
  if (f) return String(rec[f]);
  const ref = def?.fields.find((x) => x.type === 'ref' && rec[x.name]);
  return ref ? `${entityLabel(qname)} · ${String(rec.id).slice(0, 6)}` : `#${String(rec.id).slice(0, 8)}`;
}

const REF_CACHE_TTL_MS = 30_000;
interface RefCacheEntry {
  promise: Promise<Map<string, RecordRow>> | null;
  value: Map<string, RecordRow> | null;
  loadedAt: number;
  settled: boolean;
}
const refCache = new Map<string, RefCacheEntry>();
const refVersions = new Map<string, number>();

export async function loadAll<T = RecordRow>(qname: string, filters: Record<string, string> = {}): Promise<T[]> {
  const rows: T[] = [];
  let offset = 0;
  for (;;) {
    const query = new URLSearchParams({ ...filters, limit: '1000', offset: String(offset) });
    const response = await api<ListResponse<T>>(`${dataPath(qname)}?${query}`);
    const items = Array.isArray(response?.items) ? response.items : [];
    rows.push(...items);
    offset += items.length;
    const total = Number(response?.total);
    if (!items.length || items.length < 1000 || (Number.isFinite(total) && offset >= total)) break;
  }
  return rows;
}

export async function loadAllResponse<T = RecordRow>(qname: string, filters: Record<string, string> = {}): Promise<ListResponse<T>> {
  const items = await loadAll<T>(qname, filters);
  return { items, total: items.length };
}

/** Load unrelated feature datasets concurrently without letting one failed request erase the others. */
export async function loadIndependentData<T extends Record<string, any>>(
  reads: { [K in keyof T]: Promise<T[K]> },
  fallbacks: Partial<T> = {},
): Promise<IndependentReadResult<T>> {
  const entries = Object.entries(reads) as Array<[keyof T, Promise<T[keyof T]>]>;
  const results = await Promise.allSettled(entries.map(([, request]) => request));
  const data = {} as T;
  const errors: unknown[] = [];
  entries.forEach(([key], index) => {
    const result = results[index];
    if (result.status === 'fulfilled') data[key] = result.value;
    else {
      data[key] = fallbacks[key] as T[keyof T];
      errors.push(result.reason);
    }
  });
  return { data, errors };
}

export function loadRefs(qname: string): Promise<Map<string, RecordRow>> {
  const cached = refCache.get(qname);
  if (cached?.promise && (!cached.settled || Date.now() - cached.loadedAt < REF_CACHE_TTL_MS)) {
    return cached.promise;
  }

  const version = refVersions.get(qname) || 0;
  const entry: RefCacheEntry = { promise: null, value: null, loadedAt: 0, settled: false };
  entry.promise = loadAll<RecordRow>(qname)
    .then((rows) => {
      const records = new Map(rows.map((row) => [row.id, row]));
      entry.settled = true;
      entry.loadedAt = Date.now();
      entry.value = records;
      if (refVersions.get(qname) === version && refCache.get(qname) === entry) {
        refCache.set(qname, entry);
      }
      return records;
    })
    .catch((error) => {
      entry.settled = true;
      if (refVersions.get(qname) === version && refCache.get(qname) === entry) {
        refCache.delete(qname);
      }
      throw error;
    });
  refCache.set(qname, entry);
  return entry.promise;
}

export function invalidateRefs(qname?: string): void {
  if (qname) {
    refVersions.set(qname, (refVersions.get(qname) || 0) + 1);
    refCache.delete(qname);
    return;
  }
  for (const key of refCache.keys()) refVersions.set(key, (refVersions.get(key) || 0) + 1);
  refCache.clear();
}
onDataMutation(invalidateRefs);
export const resetCaches = (): void => invalidateRefs();

// ───── Chọn cột hiển thị cho danh sách ─────
export function listColumns(def: EntityDef, max = 6): EntityField[] {
  const visibleFields = def.fields.filter((f) => !f.system);
  const names = visibleFields.map((f) => f.name);
  const lead = ['name', 'title', 'subject', 'sku', 'code', 'number', 'plate'].find((k) => names.includes(k));
  const order: string[] = [];
  if (lead) order.push(lead);
  const skip = new Set(['text', 'json']);
  for (const f of visibleFields) {
    if (order.includes(f.name) || skip.has(f.type)) continue;
    if (f.required || f.type === 'ref' || f.type === 'money' || f.name === def.states?.field) order.push(f.name);
  }
  for (const f of visibleFields) {
    if (order.length >= max) break;
    if (!order.includes(f.name) && !skip.has(f.type)) order.push(f.name);
  }
  const cols = order.slice(0, max);
  // Luôn đưa trạng thái lên hiển thị
  if (def.states && !cols.includes(def.states.field)) cols[cols.length - 1] = def.states.field;
  return cols.map((n) => visibleFields.find((f) => f.name === n)).filter((f): f is EntityField => Boolean(f));
}
