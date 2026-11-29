import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import { addCalendarDays, localDate } from '../../../lib/dates.ts';
import { api, dataPath } from '../../../lib/api.ts';
import { uiText } from '../../../lib/i18n.ts';
import { can } from '../../../lib/state.ts';
import type { RecordRow } from '../../../types/erp.ts';

export interface ScheduleCycleDay {
  rowId: string;
  is_working: boolean;
  start_time: string;
  end_time: string;
  break_minutes: number;
}

export interface SchedulePatternFormState {
  employees: string[];
  start_date: string;
  end_date: string;
  timezone: string;
  cycle: ScheduleCycleDay[];
}

interface UseSchedulePatternControllerParams {
  employees: RecordRow[];
  scheduleTemplates: RecordRow[];
  run: (key: string, operation: () => Promise<unknown>, success: string) => Promise<void>;
}

const MAX_ROTATION_DAYS = 3653;
const MAX_GENERATED_SCHEDULE_ROWS = 40_000;
const blankCycleDay = (is_working = true): ScheduleCycleDay => ({
  rowId: crypto.randomUUID(),
  is_working,
  start_time: is_working ? '09:00' : '',
  end_time: is_working ? '17:00' : '',
  break_minutes: is_working ? 60 : 0,
});
const serializeCycle = (cycle: ScheduleCycleDay[]) => cycle.map(({ rowId: _rowId, ...day }) => day);
const rotationDayLimit = (employeeCount: number): number => Math.min(
  MAX_ROTATION_DAYS,
  Math.floor(MAX_GENERATED_SCHEDULE_ROWS / Math.max(employeeCount, 1)),
);
const addLocalDays = addCalendarDays;
const action = (entity: string, row: RecordRow, verb: string): Promise<unknown> => api(dataPath(entity, row.id, verb), { method: 'POST' });

export function useSchedulePatternController({ employees, scheduleTemplates, run }: UseSchedulePatternControllerParams) {
  const [patternForm, setPatternForm] = useState<SchedulePatternFormState>(() => ({
    employees: [],
    start_date: localDate(),
    end_date: addLocalDays(localDate(), 27),
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
    cycle: [blankCycleDay(), blankCycleDay(false)],
  }));
  const [scheduleTemplateName, setScheduleTemplateName] = useState('');
  const [scheduleTemplateId, setScheduleTemplateId] = useState('');
  const [patternEmployeeFilter, setPatternEmployeeFilter] = useState('');

  useEffect(() => {
    setPatternForm((form) => ({
      ...form,
      employees: form.employees.filter((id) => employees.some((row) => row.id === id && row.status === 'active')),
    }));
  }, [employees]);

  const activeEmployees = useMemo(() => employees.filter((row) => row.status === 'active'), [employees]);
  const matchingPatternEmployees = useMemo(() => activeEmployees
    .filter((row) => `${row.name || ''} ${row.code || ''}`
      .toLocaleLowerCase('vi')
      .includes(patternEmployeeFilter.trim().toLocaleLowerCase('vi')))
    .slice(0, 50), [activeEmployees, patternEmployeeFilter]);
  const dayLimit = rotationDayLimit(patternForm.employees.length);
  const maxPatternEndDate = patternForm.start_date
    ? addLocalDays(patternForm.start_date, dayLimit - 1)
    : undefined;

  async function createSchedulePattern(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('schedule-pattern:create', async () => {
      const row = await api<RecordRow>(dataPath('hrm.work_schedule_pattern'), {
        method: 'POST',
        body: { ...patternForm, cycle: serializeCycle(patternForm.cycle) },
      });
      if (can('hrm.work_schedule_pattern.applied')) await action('hrm.work_schedule_pattern', row, 'applied');
    }, can('hrm.work_schedule_pattern.applied')
      ? uiText('Đã tạo lịch luân phiên và sinh các ca theo ngày; payroll và hạn mức phép sẽ dùng lịch mới.')
      : uiText('Đã lưu mẫu ca nháp để người có quyền áp dụng.'));
  }

  function updatePatternEmployees(employeeId: string, selected: boolean): void {
    setPatternForm((form) => {
      const selectedEmployees = selected
        ? [...form.employees, employeeId]
        : form.employees.filter((id) => id !== employeeId);
      const maxEnd = addLocalDays(form.start_date, rotationDayLimit(selectedEmployees.length) - 1);
      return {
        ...form,
        employees: selectedEmployees,
        end_date: form.end_date > maxEnd ? maxEnd : form.end_date,
      };
    });
  }

  function updatePatternStartDate(startDate: string): void {
    setPatternForm((form) => {
      const maxEnd = addLocalDays(startDate, rotationDayLimit(form.employees.length) - 1);
      return {
        ...form,
        start_date: startDate,
        end_date: !form.end_date || form.end_date < startDate
          ? startDate
          : form.end_date > maxEnd ? maxEnd : form.end_date,
      };
    });
  }

  function updatePatternField(field: 'end_date' | 'timezone', value: string): void {
    setPatternForm((form) => ({ ...form, [field]: value }));
  }

  function togglePatternCycleDay(index: number, isWorking: boolean): void {
    setPatternForm((form) => ({
      ...form,
      cycle: form.cycle.map((day, itemIndex) => itemIndex === index ? {
        ...day,
        is_working: isWorking,
        start_time: isWorking ? (day.start_time || '09:00') : '',
        end_time: isWorking ? (day.end_time || '17:00') : '',
        break_minutes: isWorking ? (day.break_minutes || 0) : 0,
      } : day),
    }));
  }

  function updatePatternCycleField(index: number, field: 'start_time' | 'end_time' | 'break_minutes', value: string | number): void {
    setPatternForm((form) => ({
      ...form,
      cycle: form.cycle.map((day, itemIndex) => itemIndex === index ? { ...day, [field]: value } : day),
    }));
  }

  function removePatternCycleDay(index: number): void {
    setPatternForm((form) => ({ ...form, cycle: form.cycle.filter((_, itemIndex) => itemIndex !== index) }));
  }

  function addPatternCycleDay(): void {
    setPatternForm((form) => ({ ...form, cycle: [...form.cycle, blankCycleDay()] }));
  }

  function useScheduleTemplate(id: string): void {
    setScheduleTemplateId(id);
    const template = scheduleTemplates.find((row) => row.id === id);
    setScheduleTemplateName(String(template?.name || ''));
    if (template) {
      setPatternForm((form) => ({
        ...form,
        timezone: String(template.timezone || form.timezone),
        cycle: Array.isArray(template.cycle)
          ? (template.cycle as Array<Omit<ScheduleCycleDay, 'rowId'>>).map((day) => ({ ...day, rowId: crypto.randomUUID() }))
          : form.cycle,
      }));
    }
  }

  async function saveScheduleTemplate(): Promise<void> {
    const name = scheduleTemplateName.trim();
    if (!name) return;
    await run('schedule-template:save', async () => {
      const body = { name, timezone: patternForm.timezone, cycle: serializeCycle(patternForm.cycle) };
      if (scheduleTemplateId && scheduleTemplates.some((row) => row.id === scheduleTemplateId)) {
        await api(dataPath('hrm.work_schedule_template', scheduleTemplateId), { method: 'PATCH', body });
      } else {
        const row = await api<RecordRow>(dataPath('hrm.work_schedule_template'), { method: 'POST', body });
        setScheduleTemplateId(row.id);
      }
    }, uiText('Đã lưu mẫu ca vào thư viện để tái sử dụng.'));
  }

  async function removeScheduleTemplate(row: RecordRow): Promise<void> {
    await run(`${row.id}:template-remove`, () => api(dataPath('hrm.work_schedule_template', row.id), { method: 'DELETE' }), uiText('Đã xóa mẫu ca khỏi thư viện.'));
    if (scheduleTemplateId === row.id) {
      setScheduleTemplateId('');
      setScheduleTemplateName('');
    }
  }

  async function applySchedulePattern(row: RecordRow): Promise<void> {
    await run(`${row.id}:applied`, () => action('hrm.work_schedule_pattern', row, 'applied'), uiText('Đã sinh lịch luân phiên thành các ca theo ngày.'));
  }

  async function removeSchedulePattern(row: RecordRow): Promise<void> {
    await run(`${row.id}:remove`, () => api(dataPath('hrm.work_schedule_pattern', row.id), { method: 'DELETE' }), uiText('Đã xóa mẫu ca nháp.'));
  }

  return {
    patternForm,
    scheduleTemplateName,
    scheduleTemplateId,
    patternEmployeeFilter,
    matchingPatternEmployees,
    dayLimit,
    maxPatternEndDate,
    setScheduleTemplateName,
    setPatternEmployeeFilter,
    createSchedulePattern,
    updatePatternEmployees,
    updatePatternStartDate,
    updatePatternField,
    togglePatternCycleDay,
    updatePatternCycleField,
    removePatternCycleDay,
    addPatternCycleDay,
    useScheduleTemplate,
    saveScheduleTemplate,
    removeScheduleTemplate,
    applySchedulePattern,
    removeSchedulePattern,
  };
}
