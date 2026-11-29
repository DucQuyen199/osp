import { type FormEvent, useEffect, useMemo, useState } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import { app } from '../../../lib/state.ts';
import { uiTextWith } from '../../../lib/i18n.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';
import helpdeskEnglish from '../helpdesk.en.ts';

export interface HelpdeskTicketFormState {
  subject: string;
  party: string;
  priority: string;
  channel: string;
  sla_policy: string;
  description: string;
  assignee: string;
  assignee_employee: string;
}

export interface HelpdeskMessageFormState {
  direction: string;
  author: string;
  body: string;
}

export interface UseHelpdeskWorkbenchWorkflowParams {
  tickets: RecordRow[];
  parties: Map<string, RecordRow>;
  policies: Map<string, RecordRow>;
  employees: Map<string, RecordRow>;
  load: (quiet?: boolean) => Promise<void>;
  setError: (message: string) => void;
}

const t: TranslateFn = (text) => uiTextWith(text, helpdeskEnglish);
const emptyTicket: HelpdeskTicketFormState = {
  subject: '', party: '', priority: 'normal', channel: 'email', sla_policy: '', description: '', assignee: '', assignee_employee: '',
};
const errorMessage = (reason: unknown, fallback: string): string =>
  reason instanceof Error && reason.message ? reason.message : fallback;

export function useHelpdeskWorkbenchWorkflow({
  tickets,
  parties,
  policies,
  employees,
  load,
  setError,
}: UseHelpdeskWorkbenchWorkflowParams) {
  const [selectedId, setSelectedId] = useState('');
  const [ticketForm, setTicketForm] = useState<HelpdeskTicketFormState>(emptyTicket);
  const [messageForm, setMessageForm] = useState<HelpdeskMessageFormState>({ direction: 'outbound', author: app.user?.name || '', body: '' });
  const [assignment, setAssignment] = useState('');
  const [assignmentEmployee, setAssignmentEmployee] = useState('');
  const [resolution, setResolution] = useState('');
  const [filter, setFilter] = useState('active');
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');
  const selected = tickets.find((ticket) => ticket.id === selectedId);
  const visibleTickets = useMemo(() => tickets.filter((ticket) => filter === 'all'
    || (filter === 'active' ? ['open', 'in_progress'].includes(ticket.status || '') : ticket.status === filter)), [tickets, filter]);

  useEffect(() => {
    setSelectedId((current) => current && tickets.some((ticket) => ticket.id === current) ? current : tickets[0]?.id || '');
  }, [tickets]);
  useEffect(() => {
    setTicketForm((current) => ({ ...current, party: current.party || [...parties.keys()][0] || '', sla_policy: current.sla_policy || [...policies.keys()][0] || '' }));
  }, [parties, policies]);
  useEffect(() => {
    if (!visibleTickets.some((ticket) => ticket.id === selectedId)) setSelectedId(visibleTickets[0]?.id || '');
  }, [visibleTickets, selectedId]);
  useEffect(() => {
    setAssignment(String(selected?.assignee || ''));
    setAssignmentEmployee(String(selected?.assignee_employee || ''));
    setResolution(String(selected?.resolution || ''));
    setMessageForm((current) => ({ ...current, author: app.user?.name || current.author || '' }));
  }, [selectedId, selected?.assignee, selected?.assignee_employee, selected?.resolution]);

  async function run<T>(key: string, operation: () => Promise<T>, success?: string): Promise<T | undefined> {
    setBusy(key); setError(''); setNotice('');
    try {
      const result = await operation();
      await load(true);
      if (success) setNotice(t(success));
      return result;
    } catch (reason) {
      setError(t(errorMessage(reason, 'Không thể hoàn tất thao tác.')));
      await load(true);
      return undefined;
    } finally { setBusy(''); }
  }

  async function createTicket(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    const created = await run('ticket', async () => {
      const ticket = await api<RecordRow>(dataPath('helpdesk.ticket'), { method: 'POST', body: {
        subject: ticketForm.subject.trim(), ...(ticketForm.party ? { party: ticketForm.party } : {}),
        priority: ticketForm.priority, channel: ticketForm.channel,
        ...(ticketForm.sla_policy ? { sla_policy: ticketForm.sla_policy } : {}),
        ...(ticketForm.description.trim() ? { description: ticketForm.description.trim() } : {}),
        ...(ticketForm.assignee.trim() ? { assignee: ticketForm.assignee.trim() } : {}),
        ...(ticketForm.assignee_employee ? { assignee_employee: ticketForm.assignee_employee } : {}),
      } });
      setTicketForm({ ...emptyTicket, party: ticketForm.party, sla_policy: ticketForm.sla_policy });
      return ticket;
    }, 'Đã tiếp nhận ticket hỗ trợ.');
    if (created) { setFilter('active'); setSelectedId(created.id); }
  }

  async function saveAssignment(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selected) return;
    const employee = employees.get(assignmentEmployee);
    await run(`${selected.id}:assignment`, () => api(dataPath('helpdesk.ticket', selected.id), { method: 'PATCH', body: {
      assignee: employee?.name || assignment.trim() || null,
      assignee_employee: assignmentEmployee || null,
    } }), 'Đã lưu người phụ trách.');
  }

  async function addMessage(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selected) return;
    const direction = messageForm.direction;
    await run(`${selected.id}:message`, async () => {
      await api(dataPath('helpdesk.message'), { method: 'POST', body: {
        ticket: selected.id, direction, author: messageForm.author.trim(), body: messageForm.body.trim(),
      } });
      setMessageForm((current) => ({ ...current, body: '' }));
    }, direction === 'outbound'
      ? 'Đã gửi phản hồi và cập nhật thời điểm phản hồi SLA.'
      : direction === 'internal'
        ? 'Đã lưu ghi chú nội bộ.'
        : 'Đã ghi nhận tin nhắn khách hàng.');
  }

  async function resolveTicket(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selected) return;
    await run(`${selected.id}:resolved`, () => api(dataPath('helpdesk.ticket', selected.id, 'resolved'), { method: 'POST', body: { resolution: resolution.trim() } }), 'Đã giải quyết ticket và ghi thời điểm SLA.');
  }

  async function transition(action: string, message: string): Promise<void> {
    if (!selected) return;
    await run(`${selected.id}:${action}`, () => api(dataPath('helpdesk.ticket', selected.id, action), { method: 'POST' }), message);
  }

  return {
    selectedId, setSelectedId, selected, ticketForm, setTicketForm, messageForm, setMessageForm,
    assignment, setAssignment, assignmentEmployee, setAssignmentEmployee, resolution, setResolution,
    filter, setFilter, busy, notice, visibleTickets,
    createTicket, saveAssignment, addMessage, resolveTicket, transition,
  };
}
