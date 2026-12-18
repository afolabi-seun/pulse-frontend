import { useQuery } from '@tanstack/react-query';
import client from './client';
import type { RoleDto, RoleHolderDto } from '../types/api';

export const roleKeys = {
  all: () => ['roles'] as const,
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
