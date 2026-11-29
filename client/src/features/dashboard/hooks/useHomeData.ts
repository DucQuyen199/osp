import { useCallback, useEffect, useState } from 'react';
import { api, tenantPath } from '../../../lib/api.ts';
import { fetchEvents } from '../../../lib/events.ts';
import { isAdmin, loadIndependentData } from '../../../lib/state.ts';
import { useLatestRequest } from '../../../lib/useLatestRequest.ts';
import type { BusinessEvent } from '../../../types/erp.ts';

interface AlertsSummary {
  failures?: number;
  outboxDead?: number;
}

const emptyAlerts = (): AlertsSummary => ({ failures: 0, outboxDead: 0 });

export interface UseHomeDataResult {
  events: BusinessEvent[] | null;
  failures: number;
  dead: number;
  reload: () => Promise<void>;
}

/** Loads recent business events and admin alert counters independently for HomePage. */
export function useHomeData(): UseHomeDataResult {
  const [events, setEvents] = useState<BusinessEvent[] | null>(null);
  const [failures, setFailures] = useState(0);
  const [dead, setDead] = useState(0);
  const beginRequest = useLatestRequest();

  const reload = useCallback(async () => {
    const isCurrent = beginRequest();
    const { data } = await loadIndependentData<{ events: BusinessEvent[]; alerts: AlertsSummary }>(
      {
        events: fetchEvents(60),
        alerts: isAdmin() ? api<AlertsSummary>(tenantPath('/alerts')) : Promise.resolve(emptyAlerts()),
      },
      { events: [], alerts: emptyAlerts() },
    );
    if (!isCurrent()) return;
    setEvents(Array.isArray(data.events) ? data.events : []);
    setFailures(Number(data.alerts?.failures || 0));
    setDead(Number(data.alerts?.outboxDead || 0));
  }, [beginRequest]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { events, failures, dead, reload };
}
