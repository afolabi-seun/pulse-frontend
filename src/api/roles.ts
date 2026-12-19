import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from './client';
import type { RoleDto, RoleHolderDto, PendingRoleAssignmentRequestDto } from '../types/api';

export const roleKeys = {
  all: () => ['roles'] as const,
  pendingAssignments: () => ['roles', 'pending-assignment-requests'] as const,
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
