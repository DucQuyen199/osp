import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { BusinessEvent, ListResponse } from '../../../types/erp.ts';

export interface UseEventsStreamDataParams {
  page: number;
  pageSize: number;
  rootsOnly: boolean;
}

export interface UseEventsStreamDataResult {
  events: BusinessEvent[];
  total: number;
  loading: boolean;
  error: string;
  reload: () => void;
}

const emptyPage = (): ListResponse<BusinessEvent> => ({ items: [], total: 0 });

/** Loads a paginated tenant business-event stream with stale-request and abort protection. */
export function useEventsStreamData({ page, pageSize, rootsOnly }: UseEventsStreamDataParams): UseEventsStreamDataResult {
  const [events, setEvents] = useState<BusinessEvent[]>([]);
  const [total, setTotal] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const beginRequest = useLatestRequest();

  const reload = useCallback(() => {
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    const isCurrent = beginRequest();
    const query = new URLSearchParams({
      limit: String(pageSize),
      offset: String(page * pageSize),
      rootsOnly: String(rootsOnly),
    });
    setLoading(true);
    setError('');
    void loadIndependentData(
      {
        pageData: api<ListResponse<BusinessEvent>>(tenantPath(`/events/page?${query}`), { signal: controller.signal }),
      },
      { pageData: emptyPage() },
    ).then(({ data: reads, errors }) => {
      if (controller.signal.aborted || !isCurrent()) return;
      const firstError = errors[0] as { name?: string; message?: string } | undefined;
      if (firstError) {
        if (firstError.name !== 'AbortError') setError(firstError.message || uiText('Không tải được dòng sự kiện.'));
        return;
      }
      setEvents(Array.isArray(reads.pageData?.items) ? reads.pageData.items : []);
      setTotal(Number(reads.pageData?.total || 0));
    }).catch((reason) => {
      const err = reason as { name?: string; message?: string };
      if (!controller.signal.aborted && isCurrent() && err?.name !== 'AbortError') {
        setError(err?.message || uiText('Không tải được dòng sự kiện.'));
      }
    }).finally(() => {
      if (!controller.signal.aborted && isCurrent()) setLoading(false);
    });
    return () => controller.abort();
  }, [page, pageSize, reloadKey, rootsOnly, beginRequest]);

  return { events, total, loading, error, reload };
}
