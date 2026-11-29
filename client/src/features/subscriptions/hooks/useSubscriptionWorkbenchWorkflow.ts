import { useCallback, useEffect, useState } from 'react';
import type { Dispatch, FormEvent, SetStateAction } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { localDate } from '../../../lib/dates.ts';
import { can, loadAllResponse, loadIndependentData, loadRefs } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse, RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface SubscriptionFormState {
  party: string;
  plan: string;
  start: string;
}

type SubscriptionStatusAction = 'paused' | 'resumed' | 'cancelled';

const today = localDate;
const itemsOf = (response: ListResponse<RecordRow> | undefined): RecordRow[] => (Array.isArray(response?.items) ? response.items : []);
const emptyResponse = (): ListResponse<RecordRow> => ({ items: [] });
const emptyMap = (): Map<string, RecordRow> => new Map();
const transition = (entity: string, row: RecordRow, action: string): Promise<unknown> => api(dataPath(entity, row.id, action), { method: 'POST' });

export interface SubscriptionWorkbenchWorkflow {
  plans: RecordRow[];
  subscriptions: RecordRow[];
  cycles: RecordRow[];
  invoices: RecordRow[];
  parties: Map<string, RecordRow>;
  form: SubscriptionFormState;
  setForm: Dispatch<SetStateAction<SubscriptionFormState>>;
  busy: string;
  loading: boolean;
  error: string;
  notice: string;
  load: (quiet?: boolean) => Promise<void>;
  createSubscription: (event: FormEvent<HTMLFormElement>) => Promise<void>;
  changeStatus: (row: RecordRow, action: SubscriptionStatusAction) => Promise<void>;
}

export function useSubscriptionWorkbenchWorkflow({ t }: { t: TranslateFn }): SubscriptionWorkbenchWorkflow {
  const [plans, setPlans] = useState<RecordRow[]>([]);
  const [subscriptions, setSubscriptions] = useState<RecordRow[]>([]);
  const [cycles, setCycles] = useState<RecordRow[]>([]);
  const [invoices, setInvoices] = useState<RecordRow[]>([]);
  const [parties, setParties] = useState<Map<string, RecordRow>>(() => new Map());
  const [form, setForm] = useState<SubscriptionFormState>({ party: '', plan: '', start: today() });
  const [busy, setBusy] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (quiet = false) => {
    const isLatest = latestRequest();
    if (!quiet) { setLoading(true); setError(''); }
    try {
      const { data: reads, errors } = await loadIndependentData({
        plans: can('subscription.plan.read') ? loadAllResponse<RecordRow>('subscription.plan') : Promise.resolve(emptyResponse()),
        subscriptions: can('subscription.subscription.read') ? loadAllResponse<RecordRow>('subscription.subscription') : Promise.resolve(emptyResponse()),
        cycles: can('subscription.billing_cycle.read') ? loadAllResponse<RecordRow>('subscription.billing_cycle') : Promise.resolve(emptyResponse()),
        invoices: can('accounting.invoice.read') ? loadAllResponse<RecordRow>('accounting.invoice') : Promise.resolve(emptyResponse()),
        parties: can('master-data.party.read') ? loadRefs('master-data.party') : Promise.resolve(emptyMap()),
      }, {
        plans: emptyResponse(), subscriptions: emptyResponse(), cycles: emptyResponse(), invoices: emptyResponse(), parties: emptyMap(),
      });
      const planRows = itemsOf(reads.plans);
      if (isLatest()) {
        setPlans(planRows);
        setSubscriptions(itemsOf(reads.subscriptions));
        setCycles(itemsOf(reads.cycles));
        setInvoices(itemsOf(reads.invoices));
        setParties(reads.parties);
        setForm((current) => ({ ...current, party: current.party || [...reads.parties.keys()][0] || '', plan: current.plan || planRows[0]?.id || '' }));
        if (errors.length) setError(errors.map((reason) => t((reason as Error | undefined)?.message || 'Không tải được hồ sơ thuê bao.')).join(' · '));
      }
    } catch (reason) {
      if (isLatest()) setError(t((reason as Error).message || 'Không tải được hồ sơ thuê bao.'));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [latestRequest, t]);

  useEffect(() => { void load(); }, [load]);

  async function run(key: string, operation: () => Promise<unknown>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try {
      await operation();
      setNotice(t(success));
      await load(true);
    } catch (reason) {
      setError(t((reason as Error).message || 'Thao tác không thành công.'));
      await load(true);
    } finally { setBusy(''); }
  }

  async function createSubscription(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('create', () => api(dataPath('subscription.subscription'), { method: 'POST', body: { ...form, status: 'active' } }), 'Đã kích hoạt thuê bao. Hệ thống tự tạo kỳ thu đầu tiên theo ngày bắt đầu và giá gói.');
  }

  async function changeStatus(row: RecordRow, action: SubscriptionStatusAction): Promise<void> {
    const messages: Record<SubscriptionStatusAction, string> = {
      paused: 'Đã tạm dừng; các kỳ chưa đến hạn được hủy.',
      resumed: 'Đã tiếp tục thuê bao; kỳ tiếp theo được lên lịch lại.',
      cancelled: 'Đã hủy thuê bao; các kỳ chưa đến hạn được hủy.',
    };
    await run(`${row.id}:${action}`, () => transition('subscription.subscription', row, action), messages[action]);
  }

  return { plans, subscriptions, cycles, invoices, parties, form, setForm, busy, loading, error, notice, load, createSubscription, changeStatus };
}
