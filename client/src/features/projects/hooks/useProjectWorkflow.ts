import { useState, type Dispatch, type FormEvent, type SetStateAction } from 'react';
import { api, dataPath } from '../../../lib/api.ts';
import type { RecordRow, TranslateFn } from '../../../types/erp.ts';

export interface ProjectFormState {
  name: string;
  party: string;
  budget: string;
}

export interface TaskFormState {
  title: string;
  assignee: string;
  assignee_employee: string;
  due: string;
}

export interface DependencyFormState {
  predecessor: string;
  successor: string;
}

export interface TimesheetFormState {
  task: string;
  employee: string;
  employee_ref: string;
  hours: string;
  date: string;
  rate: string;
}

export interface TaskAssignmentState {
  employee: string;
  assignee: string;
}

export interface ProjectWorkflowMessages {
  translate: TranslateFn;
  genericError: string;
  createProject: string;
  createTask: string;
  assignTask: string;
  createDependency: string;
  removeDependency: string;
  createTimesheet: string;
}

export interface UseProjectWorkflowParams {
  load: (quiet?: boolean) => Promise<void>;
  selectedProject?: RecordRow;
  employees: Map<string, RecordRow>;
  projectForm: ProjectFormState;
  setProjectForm: Dispatch<SetStateAction<ProjectFormState>>;
  taskForm: TaskFormState;
  setTaskForm: Dispatch<SetStateAction<TaskFormState>>;
  dependencyForm: DependencyFormState;
  setDependencyForm: Dispatch<SetStateAction<DependencyFormState>>;
  timesheetForm: TimesheetFormState;
  setTimesheetForm: Dispatch<SetStateAction<TimesheetFormState>>;
  emptyProject: ProjectFormState;
  emptyTask: TaskFormState;
  emptyDependency: DependencyFormState;
  emptyTimesheet: TimesheetFormState;
  defaultEmployeeName: string;
  setProjectId: Dispatch<SetStateAction<string>>;
  setError: Dispatch<SetStateAction<string>>;
  messages: ProjectWorkflowMessages;
}

export function useProjectWorkflow({
  load, selectedProject, employees, projectForm, setProjectForm, taskForm, setTaskForm,
  dependencyForm, setDependencyForm, timesheetForm, setTimesheetForm, emptyProject,
  emptyTask, emptyDependency, emptyTimesheet, defaultEmployeeName, setProjectId,
  setError, messages,
}: UseProjectWorkflowParams) {
  const [taskAssignmentForms, setTaskAssignmentForms] = useState<Record<string, TaskAssignmentState>>({});
  const [busy, setBusy] = useState('');
  const [notice, setNotice] = useState('');

  async function run(key: string, operation: () => Promise<unknown>, success: string): Promise<void> {
    setBusy(key); setError(''); setNotice('');
    try { await operation(); await load(true); setNotice(success); }
    catch (reason) { setError((reason as { message?: string })?.message || messages.genericError); await load(true); }
    finally { setBusy(''); }
  }

  async function createProject(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('project', async () => {
      const project = await api<RecordRow>(dataPath('project.project'), {
        method: 'POST',
        body: {
          name: projectForm.name.trim(), ...(projectForm.party ? { party: projectForm.party } : {}),
          ...(projectForm.budget !== '' ? { budget: String(projectForm.budget) } : {}), status: 'planned',
        },
      });
      setProjectId(project.id); setProjectForm(emptyProject);
    }, messages.createProject);
  }

  async function createTask(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selectedProject) return;
    await run('task', async () => {
      const employee = employees.get(taskForm.assignee_employee);
      await api(dataPath('project.task'), {
        method: 'POST',
        body: {
          project: selectedProject.id, title: taskForm.title.trim(),
          ...(employee ? { assignee: employee.name, assignee_employee: employee.id } : taskForm.assignee.trim() ? { assignee: taskForm.assignee.trim() } : {}),
          ...(taskForm.due ? { due: taskForm.due } : {}), status: 'todo',
        },
      });
      setTaskForm(emptyTask);
    }, messages.createTask);
  }

  function taskAssignment(task: RecordRow): TaskAssignmentState {
    return taskAssignmentForms[task.id] || { employee: task.assignee_employee || '', assignee: task.assignee || '' };
  }

  async function saveTaskAssignment(event: FormEvent<HTMLFormElement>, task: RecordRow): Promise<void> {
    event.preventDefault();
    const assignment = taskAssignment(task);
    const employee = employees.get(assignment.employee);
    await run(`${task.id}:assignment`, async () => {
      await api(dataPath('project.task', task.id), {
        method: 'PATCH',
        body: {
          assignee_employee: employee?.id || null,
          assignee: employee?.name || assignment.assignee.trim(),
        },
      });
      setTaskAssignmentForms((current) => { const next = { ...current }; delete next[task.id]; return next; });
    }, messages.assignTask);
  }

  async function changeStatus(entityQname: string, row: RecordRow, action: string, message: string): Promise<void> {
    await run(`${row.id}:${action}`, () => api(dataPath(entityQname, row.id, action), { method: 'POST' }), messages.translate(message));
  }

  async function createDependency(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    await run('dependency', async () => {
      await api(dataPath('project.task_dependency'), { method: 'POST', body: dependencyForm });
      setDependencyForm(emptyDependency);
    }, messages.createDependency);
  }

  async function removeDependency(dependency: RecordRow): Promise<void> {
    await run(`dependency:${dependency.id}`, () => api(dataPath('project.task_dependency', dependency.id), { method: 'DELETE' }), messages.removeDependency);
  }

  async function createTimesheet(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault(); if (!selectedProject) return;
    await run('timesheet', async () => {
      const employee = employees.get(timesheetForm.employee_ref);
      await api(dataPath('project.timesheet'), {
        method: 'POST',
        body: {
          project: selectedProject.id, ...(timesheetForm.task ? { task: timesheetForm.task } : {}),
          ...(employee ? { employee_ref: employee.id, employee: employee.name } : (timesheetForm.employee.trim() ? { employee: timesheetForm.employee.trim() } : {})),
          hours: String(timesheetForm.hours), date: timesheetForm.date,
          ...(timesheetForm.rate !== '' ? { rate: String(timesheetForm.rate) } : {}),
        },
      });
      setTimesheetForm({ ...emptyTimesheet, employee: defaultEmployeeName || '' });
    }, messages.createTimesheet);
  }

  return {
    taskAssignment, busy, notice, createProject, createTask, saveTaskAssignment,
    changeStatus, createDependency, removeDependency, createTimesheet,
    onTaskFieldChange: (field: keyof TaskFormState, value: string): void => setTaskForm((current) => ({
      ...current, [field]: value,
      ...(field === 'assignee_employee' ? { assignee: employees.get(value)?.name || '' } : {}),
    })),
    onAssignmentEmployeeChange: (task: RecordRow, value: string): void => {
      const employee = employees.get(value);
      setTaskAssignmentForms((current) => ({ ...current, [task.id]: { employee: value, assignee: employee?.name || '' } }));
    },
    onAssignmentNameChange: (task: RecordRow, value: string): void => setTaskAssignmentForms((current) => ({
      ...current, [task.id]: { ...taskAssignment(task), assignee: value },
    })),
  };
}
