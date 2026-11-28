import type { ApiRequestOptions, SessionInfo } from '../types/erp.ts';

const KEY = 'osp.session';

export class ApiError extends Error {
  status: number;
  code: string;
  details: unknown;

  constructor(status: number, code: string, message: string, details?: unknown) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

let memory: SessionInfo | null = null;

export const session = {
  get(): SessionInfo | null {
    try {
      return JSON.parse(sessionStorage.getItem(KEY) || localStorage.getItem(KEY) || 'null') as SessionInfo | null;
    } catch {
      return null;
    }
  },
  set(data: SessionInfo, remember?: boolean): void {
    this.clear();
    try {
      (remember ? localStorage : sessionStorage).setItem(KEY, JSON.stringify(data));
    } catch { /* trình duyệt chặn lưu trữ: phiên chỉ sống trong bộ nhớ */ }
    memory = data;
  },
  clear(): void {
    memory = null;
    try { sessionStorage.removeItem(KEY); localStorage.removeItem(KEY); } catch { /* bỏ qua */ }
  },
  current(): SessionInfo | null {
    return memory || this.get();
  },
};

// Quote number tokens whose precision JavaScript Number could round; leave strings
// and ordinary numeric fields unchanged for existing UI consumers.
function preservePreciseJsonNumbers(text: string): string {
  let output = '';
  let inString = false;
  let escaped = false;
  for (let index = 0; index < text.length;) {
    const character = text[index];
    if (inString) {
      output += character;
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') inString = false;
      index += 1;
      continue;
    }
    if (character === '"') {
      inString = true;
      output += character;
      index += 1;
      continue;
    }
    if (character !== '-' && (character < '0' || character > '9')) {
      output += character;
      index += 1;
      continue;
    }

    const start = index;
    if (text[index] === '-') index += 1;
    while (text[index] >= '0' && text[index] <= '9') index += 1;
    if (text[index] === '.') {
      index += 1;
      while (text[index] >= '0' && text[index] <= '9') index += 1;
    }
    if (text[index] === 'e' || text[index] === 'E') {
      index += 1;
      if (text[index] === '+' || text[index] === '-') index += 1;
      while (text[index] >= '0' && text[index] <= '9') index += 1;
    }
    const source = text.slice(start, index);
    const mantissa = source.split(/[eE]/, 1)[0].replace(/^[+-]/, '').replace('.', '');
    const significantDigits = mantissa.replace(/^0+/, '').replace(/0+$/, '').length;
    const number = Number(source);
    const preserveAsText = significantDigits > 15
      || (Number.isInteger(number) && !Number.isSafeInteger(number));
    output += preserveAsText ? JSON.stringify(source) : source;
  }
  return output;
}

function parseResponseJson(text: string): any {
  return JSON.parse(preservePreciseJsonNumbers(text));
}

const listeners = new Set<() => void>();
export const onUnauthorized = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
};

const dataMutationListeners = new Set<(qname: string) => void>();
export const onDataMutation = (fn: (qname: string) => void): (() => void) => {
  dataMutationListeners.add(fn);
  return () => { dataMutationListeners.delete(fn); };
};

function notifyDataMutation(path: string): void {
  const match = String(path).match(/^\/api\/t\/[^/?]+\/data\/([^/?]+)\/([^/?]+)/);
  if (!match) return;
  const qname = `${match[1]}.${match[2]}`;
  dataMutationListeners.forEach((fn) => {
    try { fn(qname); } catch { /* cache notifications must not mask a successful write */ }
  });
}

export async function api<T = any>(
  path: string,
  { method = 'GET', body, token, raw = false, headers = {}, signal }: ApiRequestOptions = {},
): Promise<T> {
  const requestMethod = method.toUpperCase();
  const isWrite = !['GET', 'HEAD', 'OPTIONS'].includes(requestMethod);
  if (isWrite && typeof navigator !== 'undefined' && navigator.onLine === false) {
    throw new ApiError(0, 'OFFLINE_WRITE', 'Thiết bị đang ngoại tuyến. Thay đổi chưa được gửi; hãy kết nối lại rồi kiểm tra dữ liệu trước khi thử lại.');
  }
  const s = session.current();
  const tok = token ?? s?.token;
  const h: Record<string, string> = { ...headers };
  if (tok) h.authorization = `Bearer ${tok}`;
  let payload: BodyInit | undefined = body as BodyInit | undefined;
  if (body !== undefined && typeof body !== 'string') {
    const isRawBody = (typeof Blob !== 'undefined' && body instanceof Blob)
      || (typeof ArrayBuffer !== 'undefined' && body instanceof ArrayBuffer)
      || (typeof ArrayBuffer !== 'undefined' && ArrayBuffer.isView(body));
    if (isRawBody) payload = body as BodyInit;
    else {
      h['content-type'] = 'application/json';
      payload = JSON.stringify(body);
    }
  }
  let res: Response;
  try {
    res = await fetch(path, { method: requestMethod, headers: h, body: payload, signal });
  } catch {
    if (isWrite) {
      throw new ApiError(0, 'NETWORK_WRITE_UNKNOWN', 'Mất kết nối khi gửi thay đổi nên chưa thể xác nhận giao dịch đã được lưu. Hãy tải lại dữ liệu và kiểm tra trạng thái trước khi thử lại.');
    }
    throw new ApiError(0, 'NETWORK', 'Không kết nối được máy chủ. Kiểm tra mạng và thử lại.');
  }
  if (raw && res.ok) {
    if (isWrite) notifyDataMutation(path);
    return res as unknown as T;
  }
  const text = await res.text();
  let data: any = null;
  try { data = text ? parseResponseJson(text) : null; } catch { /* không phải JSON */ }
  if (!res.ok) {
    const e = data?.error || {};
    if (res.status === 401 && tok && !path.includes('/auth/login')) listeners.forEach((fn) => fn());
    throw new ApiError(res.status, e.code || 'ERROR', e.message || `Lỗi ${res.status}`, e.details ?? data);
  }
  if (isWrite) notifyDataMutation(path);
  return data as T;
}

/** Đường dẫn dữ liệu của tenant hiện tại */
export const dataPath = (qname: string, id = '', action = ''): string => {
  const s = session.current();
  const [m, e] = [qname.slice(0, qname.indexOf('.')), qname.slice(qname.indexOf('.') + 1)];
  return `/api/t/${s?.tenantId || ''}/data/${m}/${e}${id ? `/${id}` : ''}${action ? `/${action}` : ''}`;
};
export const tenantPath = (suffix = ''): string => `/api/t/${session.current()?.tenantId || ''}${suffix}`;
