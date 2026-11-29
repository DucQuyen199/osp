import { useCallback, useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { ListResponse } from '../../../types/erp.ts';

export interface UseSettingsQueueDataOptions {
  path: string;
  status: string;
  page: number;
  pageSize: number;
  errorMessage: string;
  setPage: Dispatch<SetStateAction<number>>;
}

export function useSettingsQueueData<T = Record<string, any>>({
  path,
  status,
  page,
  pageSize,
  errorMessage,
  setPage,
}: UseSettingsQueueDataOptions) {
  const [entries, setEntries] = useState<T[]>([]);
  const [total, setTotal] = useState(0);
  const [error, setError] = useState('');
  const beginRequest = useLatestRequest();
  const currentQuery = useRef({ status, page });
  currentQuery.current = { status, page };

  const reload = useCallback(async (nextStatus = status, nextPage = page): Promise<null | void> => {
    const isCurrent = beginRequest();
    setError('');
    try {
      const query = new URLSearchParams({
        status: nextStatus,
        limit: String(pageSize),
        offset: String(nextPage * pageSize),
      });
      const response = await api<ListResponse<T>>(tenantPath(`${path}?${query}`));
      if (!isCurrent()) return;

      const nextEntries = Array.isArray(response?.items) ? response.items : [];
      const nextTotal = Number(response?.total || 0);
      setEntries(nextEntries);
      setTotal(nextTotal);
      const lastPage = Math.max(0, Math.ceil(nextTotal / pageSize) - 1);
      if (nextPage > lastPage) setPage(lastPage);
    } catch (reason: any) {
      if (isCurrent()) setError(reason?.message || uiText(errorMessage));
      return null;
    }
  }, [beginRequest, errorMessage, page, pageSize, path, setPage, status]);

  const reloadCurrent = useCallback(() => reload(currentQuery.current.status, currentQuery.current.page), [reload]);

  useEffect(() => { void reload(); }, [reload]);

  return { entries, total, error, setError, reloadCurrent };
}
