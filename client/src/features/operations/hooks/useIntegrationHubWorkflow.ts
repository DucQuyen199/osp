import { type FormEvent, useEffect, useState } from 'react';
import { api, dataPath, tenantPath } from '../../../lib/api.ts';
import { confirmDialog } from '../../../lib/feedback.ts';
import { app } from '../../../lib/state.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import integrationEnglish from '../integration.en.ts';

export type ConnectorAdapterKey =
  | 'http_event_sink'
  | 'casso_bank_feed'
  | 'sepay_bank_feed'
  | 'plaid_bank_feed'
  | 'salt_edge_bank_feed'
  | 'carrier_tracking_webhook';

export interface ConnectorFormState {
  name: string;
  kind: string;
  config: string;
}

export interface WebhookFormState {
  url: string;
  events: string;
  secret: string;
}

export interface LinkedBankAccount {
  accountId: string;
  name?: string;
  officialName?: string;
  mask?: string;
  type?: string;
  subtype?: string;
  nature?: string;
  currency?: string;
}

interface PlaidLinkHandler {
  open: () => void;
}

interface PlaidLinkCreateOptions {
  token: string;
  onSuccess: (publicToken: string, metadata?: { accounts?: Array<{ id: string; name?: string; mask?: string; type?: string; subtype?: string }> }) => void | Promise<void>;
  onExit: (linkError?: { display_message?: string; error_message?: string } | null) => void;
}

type PlaidWindow = Window & {
  Plaid?: {
    create: (options: PlaidLinkCreateOptions) => PlaidLinkHandler;
  };
};

const t: TranslateFn = (text) => uiTextWith(text, integrationEnglish);
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

const connectorConfigs: Record<ConnectorAdapterKey, string> = {
  http_event_sink: '{\n  "adapter": "http_event_sink",\n  "url": "https://api.example.com/osp/events",\n  "events": ["sales.*"],\n  "headers": {},\n  "secret": ""\n}',
  casso_bank_feed: '{\n  "adapter": "casso_bank_feed",\n  "app_id": "",\n  "app_secret": "",\n  "currency_code": "VND"\n}',
  sepay_bank_feed: '{\n  "adapter": "sepay_bank_feed",\n  "environment": "sandbox",\n  "api_token": "",\n  "bank_account_id": "",\n  "currency_code": "VND"\n}',
  plaid_bank_feed: '{\n  "adapter": "plaid_bank_feed",\n  "environment": "sandbox",\n  "client_id": "",\n  "secret": "",\n  "country_codes": ["US"]\n}',
  salt_edge_bank_feed: '{\n  "adapter": "salt_edge_bank_feed",\n  "app_id": "",\n  "secret": ""\n}',
  carrier_tracking_webhook: '{\n  "adapter": "carrier_tracking_webhook",\n  "carrier_name": "VNPost",\n  "secret_env": "OSP_CARRIER_WEBHOOK_SECRET_VNPOST"\n}',
};

function ensurePlaidLinkSdk(): Promise<void> {
  const plaidWindow = window as PlaidWindow;
  if (plaidWindow.Plaid?.create) return Promise.resolve();
  return new Promise((resolve, reject) => {
    let script = document.querySelector<HTMLScriptElement>('script[data-plaid-link-sdk]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://cdn.plaid.com/link/v2/stable/link-initialize.js';
      script.async = true;
      script.dataset.plaidLinkSdk = 'true';
      document.head.appendChild(script);
    }
    script.addEventListener('load', () => plaidWindow.Plaid?.create ? resolve() : reject(new Error('Plaid Link could not be initialized.')), { once: true });
    script.addEventListener('error', () => reject(new Error('Could not load Plaid Link.')), { once: true });
  });
}

export function useIntegrationHubWorkflow({ load, setError }: { load: (quiet?: boolean) => Promise<void>; setError: (message: string) => void }) {
  const [connectorForm, setConnectorForm] = useState<ConnectorFormState>({ name: '', kind: '', config: connectorConfigs.http_event_sink });
  const [connectorAdapter, setConnectorAdapter] = useState<ConnectorAdapterKey>('http_event_sink');
  const [plaidAccounts, setPlaidAccounts] = useState<Record<string, LinkedBankAccount[]>>({});
  const [saltEdgeAccounts, setSaltEdgeAccounts] = useState<Record<string, LinkedBankAccount[]>>({});
  const [webhookForm, setWebhookForm] = useState<WebhookFormState>({ url: '', events: '', secret: '' });
  const [eventSearch, setEventSearch] = useState('');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const availableEvents: string[] = Array.isArray(app.meta?.events) ? (app.meta.events as string[]) : [];

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const connectorId = params.get('salt_edge_connector');
    const connectionId = params.get('connection_id');
    const errorClass = params.get('error_class');
    if (!connectorId || (!connectionId && !errorClass)) return;
    const cleaned = new URL(window.location.href);
    ['salt_edge_connector', 'connection_id', 'error_class'].forEach((key) => cleaned.searchParams.delete(key));
    window.history.replaceState({}, '', `${cleaned.pathname}${cleaned.search}${cleaned.hash}`);
    if (errorClass || !connectionId) {
      setError(t(`Salt Edge could not complete the bank connection${errorClass ? ` (${errorClass})` : ''}.`));
      return;
    }
    (async () => {
      setBusy(`${connectorId}:salt-edge-complete`); setError('');
      try {
        await api(tenantPath(`/connectors/${connectorId}/salt-edge/complete`), { method: 'POST', body: { connectionId } });
        const result = await api<{ accounts?: LinkedBankAccount[] }>(tenantPath(`/connectors/${connectorId}/salt-edge/accounts`));
        setSaltEdgeAccounts((current) => ({ ...current, [connectorId]: result.accounts || [] }));
        await load();
        setNotice(t('Salt Edge bank linked. Set its account ID as bank_account_id on the matching ledger account.'));
      } catch (reason) { setError(errorMessage(reason, t('Could not complete Salt Edge bank connection.'))); }
      finally { setBusy(''); }
    })();
  }, [load, setError]);

  async function run(key: string, operation: () => Promise<void>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); await load(true); setNotice(t(success)); }
    catch (reason) { setError(t(errorMessage(reason, 'Thao tác không thành công.'))); }
    finally { setBusy(''); }
  }

  async function createConnector(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    let config: unknown;
    try { config = connectorForm.config.trim() ? JSON.parse(connectorForm.config) : {}; }
    catch { setError(t('Cấu hình connector phải là JSON hợp lệ.')); return; }
    if (!config || Array.isArray(config) || typeof config !== 'object') { setError(t('Cấu hình connector phải là một đối tượng JSON.')); return; }
    if ((config as Record<string, unknown>).adapter !== connectorAdapter) { setError(t('Adapter trong cấu hình phải khớp loại connector đã chọn.')); return; }
    await run('connector:create', async () => {
      await api(dataPath('integration-hub.connector'), { method: 'POST', body: { name: connectorForm.name.trim(), kind: connectorForm.kind.trim(), config, enabled: true } });
      setConnectorForm({ name: '', kind: '', config: connectorConfigs.http_event_sink });
      setConnectorAdapter('http_event_sink');
    }, 'Đã thêm connector.');
  }

  function selectConnectorAdapter(adapter: ConnectorAdapterKey): void {
    setConnectorAdapter(adapter);
    setConnectorForm((form) => ({ ...form, kind: adapter === 'carrier_tracking_webhook' ? 'carrier' : form.kind, config: connectorConfigs[adapter] }));
  }

  async function connectPlaid(row: RecordRow): Promise<void> {
    setBusy(`${row.id}:plaid`); setError(''); setNotice('');
    try {
      const { linkToken } = await api<{ linkToken: string }>(tenantPath(`/connectors/${row.id}/plaid/link-token`), { method: 'POST', body: {} });
      await ensurePlaidLinkSdk();
      const plaidWindow = window as PlaidWindow;
      await new Promise<void>((resolve, reject) => {
        let finished = false;
        const finish = (): void => { if (!finished) { finished = true; resolve(); } };
        const handler = plaidWindow.Plaid!.create({
          token: linkToken,
          onSuccess: async (publicToken, metadata) => {
            try {
              await api(tenantPath(`/connectors/${row.id}/plaid/exchange`), { method: 'POST', body: { publicToken } });
              await load();
              try {
                const result = await api<{ accounts?: LinkedBankAccount[] }>(tenantPath(`/connectors/${row.id}/plaid/accounts`));
                setPlaidAccounts((current) => ({ ...current, [row.id]: result.accounts || [] }));
              } catch {
                const accounts: LinkedBankAccount[] = (metadata?.accounts || []).map((account) => ({
                  accountId: account.id,
                  name: account.name,
                  mask: account.mask,
                  type: account.type,
                  subtype: account.subtype,
                }));
                setPlaidAccounts((current) => ({ ...current, [row.id]: accounts }));
              }
              setNotice(t('Đã liên kết ngân hàng Plaid. Dùng account ID bên dưới làm bank_account_id trên tài khoản sổ cái.'));
              finish();
            } catch (reason) { reject(reason); }
          },
          onExit: (linkError) => {
            if (linkError) setError(linkError.display_message || linkError.error_message || t('Không thể hoàn tất kết nối Plaid.'));
            finish();
          },
        });
        handler.open();
      });
    } catch (reason) { setError(errorMessage(reason, t('Không thể hoàn tất kết nối Plaid.'))); }
    finally { setBusy(''); }
  }

  async function loadPlaidAccounts(row: RecordRow): Promise<void> {
    setBusy(`${row.id}:plaid-accounts`); setError('');
    try {
      const result = await api<{ accounts?: LinkedBankAccount[] }>(tenantPath(`/connectors/${row.id}/plaid/accounts`));
      setPlaidAccounts((current) => ({ ...current, [row.id]: result.accounts || [] }));
    } catch (reason) { setError(errorMessage(reason, t('Không thể tải tài khoản Plaid.'))); }
    finally { setBusy(''); }
  }

  async function disconnectPlaid(row: RecordRow): Promise<void> {
    if (!await confirmDialog({ title: t('Disconnect Plaid'), message: t('Revoke Plaid access and remove this linked bank Item?'), danger: true, confirmLabel: t('Disconnect bank') })) return;
    setBusy(`${row.id}:plaid-disconnect`); setError(''); setNotice('');
    try {
      await api(tenantPath(`/connectors/${row.id}/plaid/disconnect`), { method: 'POST', body: {} });
      setPlaidAccounts((current) => { const next = { ...current }; delete next[row.id]; return next; });
      setNotice(t('Plaid bank disconnected.'));
      await load();
    } catch (reason) { setError(errorMessage(reason, t('Could not disconnect Plaid.'))); }
    finally { setBusy(''); }
  }

  async function connectSaltEdge(row: RecordRow): Promise<void> {
    setBusy(`${row.id}:salt-edge`); setError(''); setNotice('');
    try {
      const returnUrl = new URL(window.location.href);
      returnUrl.searchParams.set('salt_edge_connector', row.id);
      const { connectUrl } = await api<{ connectUrl: string }>(tenantPath(`/connectors/${row.id}/salt-edge/connect`), { method: 'POST', body: { returnTo: returnUrl.toString() } });
      window.location.assign(connectUrl);
    } catch (reason) { setError(errorMessage(reason, t('Could not start Salt Edge bank connection.'))); setBusy(''); }
  }

  async function loadSaltEdgeAccounts(row: RecordRow): Promise<void> {
    setBusy(`${row.id}:salt-edge-accounts`); setError('');
    try {
      const result = await api<{ accounts?: LinkedBankAccount[] }>(tenantPath(`/connectors/${row.id}/salt-edge/accounts`));
      setSaltEdgeAccounts((current) => ({ ...current, [row.id]: result.accounts || [] }));
    } catch (reason) { setError(errorMessage(reason, t('Could not load Salt Edge accounts.'))); }
    finally { setBusy(''); }
  }

  async function disconnectSaltEdge(row: RecordRow): Promise<void> {
    if (!await confirmDialog({ title: t('Disconnect Salt Edge'), message: t('Remove the linked bank connection from Salt Edge?'), danger: true, confirmLabel: t('Disconnect bank') })) return;
    setBusy(`${row.id}:salt-edge-disconnect`); setError(''); setNotice('');
    try {
      await api(tenantPath(`/connectors/${row.id}/salt-edge/disconnect`), { method: 'POST', body: {} });
      setSaltEdgeAccounts((current) => { const next = { ...current }; delete next[row.id]; return next; });
      setNotice(t('Salt Edge bank disconnected.'));
      await load();
    } catch (reason) { setError(errorMessage(reason, t('Could not disconnect Salt Edge.'))); }
    finally { setBusy(''); }
  }

  async function createWebhook(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const events = webhookForm.events.split(/[\n,;]/).map((value) => value.trim()).filter(Boolean);
    if (!events.length) { setError(t('Hãy nhập ít nhất một loại sự kiện webhook nhận.')); return; }
    await run('webhook:create', async () => {
      await api(dataPath('integration-hub.webhook'), { method: 'POST', body: {
        url: webhookForm.url.trim(), events, active: true,
        ...(webhookForm.secret ? { secret: webhookForm.secret } : {}),
      } });
      setWebhookForm({ url: '', events: '', secret: '' });
    }, 'Đã tạo webhook. Bí mật ký chỉ được nhập lúc tạo và không hiển thị trong danh sách.');
  }

  function addCatalogEvent(): void {
    const eventType = eventSearch.trim();
    if (!eventType || !availableEvents.includes(eventType)) return;
    const selected = webhookForm.events.split(/[\n,;]/).map((value) => value.trim()).filter(Boolean);
    if (!selected.includes(eventType)) selected.push(eventType);
    setWebhookForm((current) => ({ ...current, events: selected.join('\n') }));
    setEventSearch('');
  }

  async function toggle(entity: string, row: RecordRow, field: string): Promise<void> {
    const next = !(row[field] === true);
    await run(`${row.id}:${field}`, () => api(dataPath(entity, row.id), { method: 'PATCH', body: { [field]: next } }), next ? 'Đã bật cấu hình.' : 'Đã tạm ngưng cấu hình.');
  }

  async function testConnector(row: RecordRow): Promise<void> {
    await run(`${row.id}:test`, () => api(tenantPath(`/connectors/${row.id}/test`), { method: 'POST', body: {} }), 'Đã kết nối thử thành công.');
  }

  async function testWebhook(row: RecordRow): Promise<void> {
    await run(`${row.id}:test`, () => api(tenantPath(`/webhooks/${row.id}/test`), { method: 'POST', body: {} }), 'Đã gửi thử thành công.');
  }

  return {
    connectorForm, setConnectorForm, connectorAdapter, selectConnectorAdapter,
    plaidAccounts, saltEdgeAccounts, webhookForm, setWebhookForm, eventSearch, setEventSearch,
    busy, notice, availableEvents, run, createConnector, connectPlaid, loadPlaidAccounts,
    disconnectPlaid, connectSaltEdge, loadSaltEdgeAccounts, disconnectSaltEdge,
    createWebhook, addCatalogEvent, toggle, testConnector, testWebhook,
  };
}
