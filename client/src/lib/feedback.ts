import { uiText } from './i18n.ts';

export interface ToastItem {
  id: number;
  message: string;
  kind: string;
}

export interface FeedbackDialogRequest {
  id: number;
  type: 'confirm' | 'text';
  title: string;
  message: string;
  label?: string;
  initialValue?: string;
  minLength?: number;
  maxLength?: number;
  confirmLabel: string;
  danger: boolean;
  resolve: (value: any) => void;
}

export interface FeedbackSnapshot {
  toasts: ToastItem[];
  dialog: FeedbackDialogRequest | null;
}

let nextId = 1;
let state: FeedbackSnapshot = Object.freeze({ toasts: [], dialog: null });
const listeners = new Set<() => void>();
const queuedDialogs: FeedbackDialogRequest[] = [];
const toastTimers = new Map<number, ReturnType<typeof setTimeout>>();

const publish = (next: FeedbackSnapshot): void => {
  state = Object.freeze(next);
  listeners.forEach((listener) => listener());
};

export const subscribeFeedback = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
};
export const getFeedbackSnapshot = (): FeedbackSnapshot => state;

function dismissToast(id: number): void {
  const timer = toastTimers.get(id);
  if (timer) clearTimeout(timer);
  toastTimers.delete(id);
  publish({ ...state, toasts: state.toasts.filter((item) => item.id !== id) });
}

export function toast(message: string, kind = ''): void {
  const item: ToastItem = { id: nextId++, message: uiText(message), kind };
  publish({ ...state, toasts: [...state.toasts, item] });
  toastTimers.set(item.id, setTimeout(() => dismissToast(item.id), kind === 'danger' || kind === 'error' ? 7000 : 3800));
}

function showNextDialog(): void {
  const dialog = queuedDialogs.shift() || null;
  publish({ ...state, dialog });
}

export function resolveFeedbackDialog(id: number, value: unknown): void {
  if (!state.dialog || state.dialog.id !== id) return;
  const current = state.dialog;
  current.resolve(value);
  showNextDialog();
}

function requestDialog<T>(options: Omit<FeedbackDialogRequest, 'id' | 'resolve'>): Promise<T> {
  return new Promise<T>((resolve) => {
    const dialog: FeedbackDialogRequest = { id: nextId++, ...options, resolve };
    if (state.dialog) queuedDialogs.push(dialog);
    else publish({ ...state, dialog });
  });
}

export function confirmDialog({
  title,
  message,
  confirmLabel = 'Xác nhận',
  danger = false,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
}): Promise<boolean> {
  return requestDialog<boolean>({ type: 'confirm', title, message, confirmLabel, danger });
}

export function textDialog({
  title,
  message,
  label,
  initialValue = '',
  minLength = 1,
  maxLength = 1000,
  confirmLabel = 'Lưu',
  danger = false,
}: {
  title: string;
  message: string;
  label: string;
  initialValue?: string;
  minLength?: number;
  maxLength?: number;
  confirmLabel?: string;
  danger?: boolean;
}): Promise<string | null> {
  return requestDialog<string | null>({ type: 'text', title, message, label, initialValue, minLength, maxLength, confirmLabel, danger });
}
