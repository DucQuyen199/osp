import { useCallback, useEffect, useState } from 'react';
import { uiTextWith } from '../../../lib/i18n.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';
import helpdeskEnglish from '../helpdesk.en.ts';

export interface HelpdeskWorkbenchState {
  tickets: RecordRow[];
  messages: RecordRow[];
  parties: Map<string, RecordRow>;
  policies: Map<string, RecordRow>;
  employees: Map<string, RecordRow>;
}

const t: TranslateFn = (text) => uiTextWith(text, helpdeskEnglish);
const itemsOf = (value: ListResponse<RecordRow> | null | undefined): RecordRow[] =>
  Array.isArray(value?.items) ? value.items : [];
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const emptyData = (): HelpdeskWorkbenchState => ({ tickets: [], messages: [], parties: new Map(), policies: new Map(), employees: new Map() });
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useHelpdeskWorkbenchData() {
  const [data, setData] = useState<HelpdeskWorkbenchState>(emptyData);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();

  const load = useCallback(async (quiet = false): Promise<void> => {
    const isCurrent = beginRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        tickets: can('helpdesk.ticket.read') ? loadAllResponse('helpdesk.ticket') : Promise.resolve(emptyResponse()),
        messages: can('helpdesk.message.read') ? loadAllResponse('helpdesk.message') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
        policies: can('helpdesk.sla_policy.read') ? loadRefs('helpdesk.sla_policy') : Promise.resolve(emptyMap()),
        employees: can('hrm.employee.read') ? loadRefs('hrm.employee') : Promise.resolve(emptyMap()),
      }, { tickets: emptyResponse(), messages: emptyResponse(), parties: emptyMap(), policies: emptyMap(), employees: emptyMap() });
      if (!isCurrent()) return;
      const tickets = itemsOf(reads.tickets).sort((a, b) => String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || '')));
      setData({ tickets, messages: itemsOf(reads.messages), parties: reads.parties, policies: reads.policies, employees: reads.employees });
      if (errors.length) setError(errors.map((reason) => errorMessage(reason, t('Không thể tải hộp thư hỗ trợ.'))).join(' · '));
    } catch (reason) { if (isCurrent()) setError(t(errorMessage(reason, 'Không thể tải hộp thư hỗ trợ.'))); }
    finally { if (isCurrent()) setLoading(false); }
  }, [beginRequest]);

  useEffect(() => { load(); }, [load]);
  return { ...data, loading, error, setError, load };
}
