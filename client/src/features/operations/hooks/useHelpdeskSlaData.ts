import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { DecimalLike, TranslateFn } from '../../../types/erp.ts';

export const HELPDESK_SLA_PAGE_SIZE = 50;

export interface HelpdeskSlaTicket {
  id: string;
  subject: string;
  status: string;
  createdAt?: string | null;
  firstResponseAt?: string | null;
  responseDueAt?: string | null;
  responseSla: string;
  resolutionDueAt?: string | null;
  resolutionSla: string;
}

export interface HelpdeskSlaReport {
  responseMet?: DecimalLike;
  responsePending?: DecimalLike;
  responseBreached?: DecimalLike;
  resolutionMet?: DecimalLike;
  resolutionPending?: DecimalLike;
  resolutionBreached?: DecimalLike;
  responseUnassigned?: DecimalLike;
  totalTickets?: number;
  hasMore?: boolean;
  tickets?: HelpdeskSlaTicket[];
}

const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useHelpdeskSlaData({ offset, t }: { offset: number; t: TranslateFn }) {
  const [report, setReport] = useState<HelpdeskSlaReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const latestRequest = useLatestRequest();

  const load = useCallback(async (): Promise<void> => {
    const isLatest = latestRequest();
    setLoading(true); setError('');
    try {
      const data = await api<HelpdeskSlaReport>(tenantPath(`/reports/helpdesk/sla?limit=${HELPDESK_SLA_PAGE_SIZE}&offset=${offset}`));
      if (isLatest()) setReport(data);
    } catch (reason) {
      if (isLatest()) setError(t(errorMessage(reason, 'Không tải được báo cáo SLA.')));
    } finally {
      if (isLatest()) setLoading(false);
    }
  }, [offset, t, latestRequest]);

  useEffect(() => { load(); }, [load]);
  return { report, loading, error };
}
