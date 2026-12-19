import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import client from './client';
import type { DepartmentDto } from '../types/api';

export const departmentKeys = {
  all: () => ['departments'] as const,
  detail: (id: string) => ['departments', id] as const,
};

/** Department records, separate from the free-text Team.department label. */
export function useDepartmentList(enabled = true) {
  return useQuery({
    queryKey: departmentKeys.all(),
    queryFn: () => client.get<DepartmentDto[]>('/departments').then((r) => r.data),
    enabled,
  });
}

export function useCreateDepartment() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; headId?: string }) =>
      client.post<DepartmentDto>('/departments', body).then((r) => r.data),
    onSuccess: () => qc.invalidateQueries({ queryKey: departmentKeys.all() }),
  });
}

export function useUpdateDepartment(id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name?: string; headId?: string; clearHead?: boolean; deactivate?: boolean }) =>
      client.patch<DepartmentDto>(`/departments/${id}`, body).then((r) => r.data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: departmentKeys.detail(id) });
      qc.invalidateQueries({ queryKey: departmentKeys.all() });
    },
  });
}
