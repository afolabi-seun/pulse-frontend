import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from './client';
import type { DirectiveDetailDto, DirectiveDto, DirectivePriority, DirectiveStatus, TaskDto } from '../types/api';

export const directiveKeys = {
  all: () => ['directives'] as const,
  list: (filters: { status?: string; departmentId?: string; overdue?: boolean }) =>
    ['directives', 'list', filters] as const,
  detail: (id: string) => ['directives', id] as const,
};

export interface ListDirectivesFilters {
  status?: DirectiveStatus;
  departmentId?: string;
  overdue?: boolean;
}

export function useDirectiveList(filters: ListDirectivesFilters) {
  return useQuery({
    queryKey: directiveKeys.list(filters),
    queryFn: () =>
      client.get<DirectiveDto[]>('/directives', { params: filters }).then((r) => r.data),
  });
}

/** Who a directive can be assigned to as a person. Only for people who may create directives. */
export function useDirectiveAssignees(enabled: boolean) {
  return useQuery({
    queryKey: [...directiveKeys.all(), 'assignees'],
    queryFn: () => client.get<{ id: string; name: string }[]>('/directives/assignees').then((r) => r.data),
    enabled,
  });
}

export function useDirective(id: string | undefined) {
  return useQuery({
    queryKey: directiveKeys.detail(id ?? ''),
    queryFn: () => client.get<DirectiveDetailDto>(`/directives/${id}`).then((r) => r.data),
    enabled: !!id,
  });
}

function invalidateAll(qc: ReturnType<typeof useQueryClient>, id?: string) {
  qc.invalidateQueries({ queryKey: directiveKeys.all() });
  if (id) qc.invalidateQueries({ queryKey: directiveKeys.detail(id) });
}

export interface CreateDirectiveBody {
  title: string;
  description?: string | null;
  successCriteria?: string | null;
  assigneeEngineerId: string;
  dueDate: string;
  priority: DirectivePriority;
}

export function useCreateDirective() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateDirectiveBody) => client.post<DirectiveDto>('/directives', body).then((r) => r.data),
    onSuccess: () => invalidateAll(qc),
  });
}

export interface AssignDirectiveToDepartmentsBody {
  title: string;
  description?: string | null;
  successCriteria?: string | null;
  departmentIds: string[];
  dueDate: string;
  priority: DirectivePriority;
}

export function useAssignDirectiveToDepartments() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: AssignDirectiveToDepartmentsBody) =>
      client.post<DirectiveDto[]>('/directives/departments', body).then((r) => r.data),
    onSuccess: () => invalidateAll(qc),
  });
}

export interface EditDirectiveBody {
  title: string;
  description?: string | null;
  successCriteria?: string | null;
  dueDate: string;
  priority: DirectivePriority;
}

export function useEditDirective(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: EditDirectiveBody) => client.patch<DirectiveDto>(`/directives/${id}`, body).then((r) => r.data),
    onSuccess: () => invalidateAll(qc, id),
  });
}

export interface ReassignDirectiveBody {
  newAssigneeEngineerId?: string;
  newDepartmentId?: string;
}

export function useReassignDirective(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ReassignDirectiveBody) => client.post<DirectiveDto>(`/directives/${id}/reassign`, body).then((r) => r.data),
    onSuccess: () => invalidateAll(qc, id),
  });
}

function useSimpleAction(id: string, path: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => client.post<DirectiveDto>(`/directives/${id}/${path}`).then((r) => r.data),
    onSuccess: () => invalidateAll(qc, id),
  });
}

export const useCancelDirective = (id: string) => useSimpleAction(id, 'cancel');
export const useAcceptDirective = (id: string) => useSimpleAction(id, 'accept');
export const useMarkDirectiveInProgress = (id: string) => useSimpleAction(id, 'start');
export const useMarkDirectiveDone = (id: string) => useSimpleAction(id, 'done');
export const useReopenDirective = (id: string) => useSimpleAction(id, 'reopen');

export function useRequestDirectiveClarification(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (note: string) => client.post<DirectiveDto>(`/directives/${id}/request-clarification`, { note }).then((r) => r.data),
    onSuccess: () => invalidateAll(qc, id),
  });
}

export function useAnswerDirectiveClarification(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (answer: string) => client.post<DirectiveDto>(`/directives/${id}/answer-clarification`, { answer }).then((r) => r.data),
    onSuccess: () => invalidateAll(qc, id),
  });
}

/** BD-01/02, from the directive's own side — links an arbitrary (not-yet-known) task, unlike
 * api/tasks.ts's useLinkTaskToDirective/useUnlinkTaskFromDirective, which are bound to one fixed
 * task id (for a future task-detail-page integration). BD-04: reason is required when the task's
 * own due date is already past this directive's. */
export function useLinkTaskToThisDirective(directiveId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { taskId: string; reason?: string | null }) =>
      client.post<TaskDto>(`/tasks/${body.taskId}/directive`, { directiveId, reason: body.reason }).then((r) => r.data),
    onSuccess: () => invalidateAll(qc, directiveId),
  });
}

export function useUnlinkTaskFromThisDirective(directiveId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (taskId: string) => client.delete<TaskDto>(`/tasks/${taskId}/directive`).then((r) => r.data),
    onSuccess: () => invalidateAll(qc, directiveId),
  });
}
