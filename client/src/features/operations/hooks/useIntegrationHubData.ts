import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';
import integrationEnglish from '../integration.en.ts';

export interface IntegrationHubDataState {
  connectors: RecordRow[];
  webhooks: RecordRow[];
}

const t: TranslateFn = (text) => uiTextWith(text, integrationEnglish);
const itemsOf = (value: ListResponse<RecordRow> | null | undefined): RecordRow[] =>
  Array.isArray(value?.items) ? value.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyData = (): IntegrationHubDataState => ({ connectors: [], webhooks: [] });
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useIntegrationHubData() {
  const [data, setData] = useState<IntegrationHubDataState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false): Promise<void> => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        connectors: can('integration-hub.connector.read') ? loadAllResponse('integration-hub.connector') : Promise.resolve(emptyResponse()),
        webhooks: can('integration-hub.webhook.read') ? loadAllResponse('integration-hub.webhook') : Promise.resolve(emptyResponse()),
      }, { connectors: emptyResponse(), webhooks: emptyResponse() });
      if (!isCurrent()) return;
      setData({
        connectors: itemsOf(reads.connectors).sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), 'vi')),
        webhooks: itemsOf(reads.webhooks).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))),
      });
      if (errors.length) setError(errors.map((reason) => errorMessage(reason, t('Không tải được cấu hình tích hợp.'))).join(' · '));
    } catch (reason) { if (isCurrent()) setError(t(errorMessage(reason, 'Không tải được cấu hình tích hợp.'))); }
    finally { if (isCurrent()) setLoading(false); }
  }, [beginRequest]);

  useEffect(() => { load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
