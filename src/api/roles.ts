import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from './client';
import type {
  RoleDto, RoleHolderDto, PendingRoleAssignmentRequestDto, PermissionCatalogEntryDto, PermissionGrantRequestDto,
  PendingGrantRequestDto, RolePermissionChangeDto, UpdateRolePermissionsResultDto,
} from '../types/api';

export const roleKeys = {
  all: () => ['roles'] as const,
  pendingAssignments: () => ['roles', 'pending-assignment-requests'] as const,
  catalog: () => ['roles', 'permission-catalog'] as const,
  pendingGrants: () => ['roles', 'pending-grant-requests'] as const,
};

/** roles.view: every role in the organization with its permission grants. */
export function useRoleList() {
  return useQuery({
    queryKey: roleKeys.all(),
    queryFn: () => client.get<RoleDto[]>('/roles').then((r) => r.data),
    staleTime: 0, // holder counts change on the Users page
  });
}

/** The people behind a role's holder count — fetched only while the list is open. */
export function useRoleHolders(roleId: string) {
  return useQuery({
    queryKey: [...roleKeys.all(), roleId, 'holders'],
    queryFn: () => client.get<RoleHolderDto[]>(`/roles/${roleId}/holders`).then((r) => r.data),
    staleTime: 0,
  });
}

/** Sensitive roles waiting to be given to someone. */
export function usePendingRoleRequests() {
  return useQuery({
    queryKey: roleKeys.pendingAssignments(),
    queryFn: () => client.get<PendingRoleAssignmentRequestDto[]>('/role-assignment-requests').then((r) => r.data),
  });
}

export function useApproveRoleRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (requestId: string) =>
      client.post<boolean>(`/role-assignment-requests/${requestId}/approve`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: roleKeys.all() });
      qc.invalidateQueries({ queryKey: ['users'] });
    },
  });
}

export function useRejectRoleRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string | null }) =>
      client.post<boolean>(`/role-assignment-requests/${requestId}/reject`, { reason }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.pendingAssignments() }),
  });
}

/** Every permission that exists, not just a role's current grants. Static: it only changes with a release. */
export function usePermissionCatalog(enabled = true) {
  return useQuery({
    queryKey: roleKeys.catalog(),
    queryFn: () => client.get<PermissionCatalogEntryDto[]>('/roles/permission-catalog').then((r) => r.data),
    enabled,
    staleTime: Infinity,
  });
}

export interface CreateRoleRequest {
  name: string;
  description?: string | null;
  assignableByDepartmentHeads?: boolean;
}

export function useCreateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CreateRoleRequest) => client.post<RoleDto>('/roles', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all() }),
  });
}

export function useCloneRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, newName }: { roleId: string; newName: string }) =>
      client.post<RoleDto>(`/roles/${roleId}/clone`, { newName }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all() }),
  });
}

export interface UpdateRoleRequest {
  name: string;
  description?: string | null;
}

export function useUpdateRole(roleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: UpdateRoleRequest) => client.patch<RoleDto>(`/roles/${roleId}`, body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all() }),
  });
}

export function useDeactivateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (roleId: string) => client.post<RoleDto>(`/roles/${roleId}/deactivate`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all() }),
  });
}

export function useReactivateRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (roleId: string) => client.post<RoleDto>(`/roles/${roleId}/reactivate`).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.all() }),
  });
}

export function useResetRole() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (roleId: string) => client.post<RoleDto>(`/roles/${roleId}/reset`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: roleKeys.all() });
      qc.invalidateQueries({ queryKey: roleKeys.pendingGrants() });
    },
  });
}

/** The role editor's Save: every staged addition, removal and scope change at once, all or nothing. */
export function useUpdateRolePermissions(roleId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: RolePermissionChangeDto[]) =>
      client.put<UpdateRolePermissionsResultDto>(`/roles/${roleId}/permission-grants`, { changes }).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: roleKeys.all() });
      qc.invalidateQueries({ queryKey: roleKeys.pendingGrants() });
    },
  });
}

/** The Approvals screen: every pending sensitive-permission request, across all roles. */
export function usePendingGrantRequests(enabled = true) {
  return useQuery({
    queryKey: roleKeys.pendingGrants(),
    queryFn: () => client.get<PendingGrantRequestDto[]>('/permission-grant-requests').then((r) => r.data),
    enabled,
  });
}

export function useApproveGrantRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, requestId }: { roleId: string; requestId: string }) =>
      client.post<PermissionGrantRequestDto>(`/roles/${roleId}/permission-grants/${requestId}/approve`).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: roleKeys.all() });
      qc.invalidateQueries({ queryKey: roleKeys.pendingGrants() });
    },
  });
}

export function useRejectGrantRequest() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ roleId, requestId, reason }: { roleId: string; requestId: string; reason: string | null }) =>
      client.post<PermissionGrantRequestDto>(`/roles/${roleId}/permission-grants/${requestId}/reject`, { reason }).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: roleKeys.pendingGrants() }),
  });
}
