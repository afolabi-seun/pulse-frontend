import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import client from './client';
import type { UserDto, Role, PagedResult, MyRoleRequestDto } from '../types/api';

export interface UserListParams {
  cursor?: string;
  role?: string;
  team?: string;
  isActive?: boolean;
  isQa?: boolean;
}

export const userKeys = {
  all:    (params?: UserListParams) => ['users', params] as const,
  detail: (id: string)              => ['users', id]     as const,
};

export interface CreateUserRequest {
  name: string;
  email: string;
  role: Role;
  baselinePoints: number;
  baselineCycleDays: number;
  teamId?: string;
  isQa?: boolean;
  discipline?: string;
}

export interface UpdateUserRequest {
  isActive?: boolean;
  unlockAccount?: boolean;
  teamId?: string;
  isQa?: boolean;
  discipline?: string;
}

/** One of a user's currently-held roles; a null end date means no expiry. */
export interface RoleAssignmentDto {
  role: Role;
  roleDescription: string | null;
  endDate: string | null;
  assignedByName: string | null;
  assignedAt: string;
}

export interface GiveRoleRequest {
  role: Role;
  endDate?: string | null;
}

export function useUserList(params: UserListParams = {}) {
  return useQuery({
    queryKey: userKeys.all(params),
    queryFn:  () =>
      client.get<PagedResult<UserDto>>('/users', { params: { limit: 25, ...params } }).then((r) => r.data),
  });
}

export function useCreateUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateUserRequest) =>
      client.post<UserDto>('/users', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useUpdateUser(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateUserRequest) =>
      client.patch<UserDto>(`/users/${id}`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

/** Whether the caller may edit, deactivate or re-invite this user. */
export function useCanManageUser(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['users', id, 'can-manage'],
    queryFn: () => client.get<boolean>(`/users/${id}/can-manage`).then((r) => r.data),
    enabled,
  });
}

/** The roles the caller may give this user; empty when they may give none. */
export function useAssignableRoles(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['users', id, 'assignable-roles'],
    queryFn: () => client.get<Role[]>(`/users/${id}/assignable-roles`).then((r) => r.data),
    enabled,
  });
}

/** The caller's own role requests for this user that are still waiting for approval. */
export function useMyRoleRequests(id: string, enabled: boolean) {
  return useQuery({
    queryKey: ['users', id, 'role-requests'],
    queryFn: () => client.get<MyRoleRequestDto[]>(`/users/${id}/role-requests`).then((r) => r.data),
    enabled,
  });
}

export function useWithdrawRoleRequest(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) => client.delete<boolean>(`/users/${id}/role-requests/${requestId}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users', id, 'role-requests'] }),
  });
}

export function useUserRoles(id: string) {
  return useQuery({
    queryKey: ['users', id, 'roles'],
    queryFn: () => client.get<RoleAssignmentDto[]>(`/users/${id}/roles`).then((r) => r.data),
  });
}

export function useGiveRole(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: GiveRoleRequest) =>
      client.post<UserDto>(`/users/${id}/roles`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useRemoveRole(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (role: Role) =>
      client.delete<UserDto>(`/users/${id}/roles/${encodeURIComponent(role)}`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useDeleteUser() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => client.delete(`/users/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['users'] }),
  });
}

export function useResendInvite() {
  return useMutation({
    mutationFn: (id: string) => client.post(`/users/${id}/resend-invite`),
  });
}

export interface EmailExistsDto {
  email: string;
  exists: boolean;
}

export function useCheckEmailsExist() {
  return useMutation({
    mutationFn: (emails: string[]) =>
      client.post<EmailExistsDto[]>('/users/check-emails', { emails }).then((r) => r.data),
  });
}
