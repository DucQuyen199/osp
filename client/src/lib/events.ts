import { api, tenantPath } from './api.ts';
import { actionLabel } from './i18n.ts';
import { app, entity, entityLabel } from './state.ts';
import type { BusinessEvent } from '../types/erp.ts';

export const moduleName = (id: string): string => app.meta?.allModules?.find((module) => module.id === id)?.name || id;

export function eventTitle(type: string): { entity: string; verb: string; qname: string } {
  const parts = type.split('.');
  const qname = `${parts[0]}.${parts[1]}`;
  const verb = parts.slice(2).join('.');
  return { entity: entity(qname) ? entityLabel(qname) : parts[1], verb: actionLabel(verb), qname };
}

export const fetchEvents = (limit = 1000): Promise<BusinessEvent[]> => api<BusinessEvent[]>(tenantPath(`/events?limit=${limit}`));
export const fetchRecordEvents = (recordId: string): Promise<BusinessEvent[]> => api<BusinessEvent[]>(tenantPath(`/events/record/${encodeURIComponent(recordId)}`));

export function descendants(events: BusinessEvent[], rootIds: string[]): BusinessEvent[] {
  const ids = new Set(rootIds);
  let grew = true;
  while (grew) {
    grew = false;
    for (const event of events) {
      if (event.causationId && ids.has(event.causationId) && !ids.has(event.id)) {
        ids.add(event.id);
        grew = true;
      }
    }
  }
  return events.filter((event) => ids.has(event.id))
    .sort((left, right) => left.at.localeCompare(right.at) || left.depth - right.depth);
}
