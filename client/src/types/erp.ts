export type DecimalLike = string | number | bigint;

export type TranslateFn = (text: string) => string;

export interface ApiRequestOptions {
  method?: string;
  body?: unknown;
  token?: string;
  raw?: boolean;
  headers?: Record<string, string>;
  signal?: AbortSignal;
}

export interface SessionInfo {
  tenantId: string;
  token: string;
  tenantName?: string;
  [key: string]: unknown;
}

export interface UserInfo {
  id: string;
  name: string;
  email?: string;
  roles: string[];
  disabled?: boolean;
  [key: string]: unknown;
}

export interface EntityField {
  name: string;
  label?: string;
  type: string;
  required?: boolean;
  system?: boolean;
  ref?: string;
  options?: string[];
  default?: unknown;
  [key: string]: unknown;
}

export interface EntityStateConfig {
  field: string;
  initial: string;
  actions: Record<string, { from: string[]; to: string }>;
}

export interface EntityDef {
  name: string;
  label: string;
  fields: EntityField[];
  states?: EntityStateConfig | null;
  computed?: Record<string, unknown>;
  constraints?: unknown[];
  [key: string]: unknown;
}

export interface ModuleMeta {
  id: string;
  name: string;
  description?: string;
  category?: string;
  core?: boolean;
  entities: EntityDef[];
  [key: string]: unknown;
}

export interface RoleMeta {
  label?: string;
  permissions: string[];
  [key: string]: unknown;
}

export interface TenantSettings {
  baseCurrency?: string;
  businessTimezone?: string;
  einvoiceProvider?: string | null;
  [key: string]: unknown;
}

export interface TenantMeta {
  id?: string;
  name: string;
  vertical?: string;
  verticalName?: string;
  verticalDescription?: string;
  startRoute?: string;
  industryDashboardId?: string;
  setupEntities?: string[];
  summaryEntities?: string[];
  kpis?: string[];
  modules: ModuleMeta[];
  allModules?: ModuleMeta[];
  roles?: Record<string, RoleMeta>;
  terminology?: Record<string, string>;
  settings?: TenantSettings;
  [key: string]: unknown;
}

export interface RecordRow {
  id: string;
  status?: string;
  createdAt?: string;
  updatedAt?: string;
  created_at?: string;
  updated_at?: string;
  [key: string]: any;
}

export interface ListResponse<T = RecordRow> {
  items: T[];
  total?: number;
  [key: string]: unknown;
}

export interface RouteState {
  name: string;
  tab?: string;
  module?: string;
  qname?: string;
  id?: string;
  view?: string;
  token?: string;
  lotId?: string;
  [key: string]: string | undefined;
}

export interface IndependentReadResult<T extends Record<string, unknown>> {
  data: T;
  errors: unknown[];
}

export interface EventEffect {
  module: string;
  outcome: 'ok' | 'error' | 'skipped' | string;
  detail?: string;
}

export interface BusinessEvent {
  id: string;
  type: string;
  at: string;
  depth: number;
  recordId?: string;
  causationId?: string;
  handled: EventEffect[];
  [key: string]: unknown;
}
