import type { EngineerDto, Role } from '../types/api';

/** The roles that can be named as a team's or a department's head. Shared between TeamsPage and
 *  DepartmentsPage so the two never drift apart on who counts as a department head. */
export const DEPARTMENT_HEAD_ROLES = new Set<Role>([
  'head_of_rd', 'head_of_product', 'head_of_design', 'head_of_pmo',
  'head_of_functional', 'head_of_core_banking', 'head_of_infra_devops',
]);

export function departmentHeadOptions(engineers: EngineerDto[], blankLabel = 'None') {
  return [
    { value: '', label: blankLabel },
    ...engineers.filter((e) => e.isActive && DEPARTMENT_HEAD_ROLES.has(e.role)).map((e) => ({ value: e.id, label: e.name })),
  ];
}
