import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import RolesPage from '../RolesPage';
import { renderWithProviders } from '../../../test/renderWithProviders';

const allowManage = vi.hoisted(() => ({ value: false }));
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => ({ allow: () => allowManage.value }) }));
vi.mock('../../../api/roles', () => ({
  useCreateRole: () => ({ mutate: vi.fn(), isPending: false }),
  useCloneRole: () => ({ mutate: vi.fn(), isPending: false }),
  useDeactivateRole: () => ({ mutate: vi.fn(), isPending: false }),
  useReactivateRole: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateRole: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateRolePermissions: () => ({ mutate: vi.fn(), isPending: false }),
  useResetRole: () => ({ mutate: vi.fn(), isPending: false }),
  usePendingGrantRequests: () => ({ data: [], isLoading: false, error: null, refetch: vi.fn() }),
  usePermissionCatalog: () => ({ data: [], isLoading: false }),
  useRoleList: () => ({
    data: [
      {
        id: 'r1', name: 'head_of_pmo', description: 'Runs the PMO', isActive: true, isStarterRole: true, holderCount: 1,
        permissions: [{ permissionKey: 'roles.view', description: 'See roles and what they allow', area: 'People and access', scope: 'Organisation' }],
      },
      { id: 'r2', name: 'engineer', description: 'Does the work', isActive: true, isStarterRole: true, holderCount: 0, permissions: [] },
    ],
    isLoading: false, error: null, refetch: vi.fn(),
  }),
  useRoleHolders: () => ({
    data: [{ id: 'e1', name: 'Ada Obi', email: 'ada@example.com' }], isLoading: false, error: null, refetch: vi.fn(),
  }),
}));
vi.mock('../../../api/meta', () => ({
  useMeta: () => ({ data: { roles: [{ value: 'head_of_pmo', label: 'Head of PMO' }] } }),
}));

describe('RolesPage', () => {
  it('lists roles with their labels and permission grants', () => {
    renderWithProviders(<RolesPage />);

    expect(screen.getByText('Head of PMO')).toBeInTheDocument();
    expect(screen.getByText('See roles and what they allow')).toBeInTheDocument();
    expect(screen.getByText('No permissions granted.')).toBeInTheDocument();
  });

  it('filters roles by search query', async () => {
    renderWithProviders(<RolesPage />);
    await userEvent.type(screen.getByPlaceholderText('Search roles or permissions…'), 'Does the work');

    expect(screen.getByText('engineer')).toBeInTheDocument();
    expect(screen.queryByText('Runs the PMO')).not.toBeInTheDocument();
  });

  it('shows who holds a role when the holder count is clicked', async () => {
    renderWithProviders(<RolesPage />);
    expect(screen.queryByText('Ada Obi')).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Show the 1 person holding Head of PMO' }));

    expect(screen.getByRole('dialog')).toHaveTextContent('Ada Obi');
  });

  it('offers no editing to someone who cannot manage roles', () => {
    allowManage.value = false;
    renderWithProviders(<RolesPage />);

    expect(screen.queryByRole('button', { name: /Create role/ })).not.toBeInTheDocument();
    expect(screen.queryByTitle('Clone')).not.toBeInTheDocument();
    expect(screen.queryByTitle('Deactivate')).not.toBeInTheDocument();
  });

  it('offers create, clone and deactivate to someone who can manage roles', () => {
    allowManage.value = true;
    renderWithProviders(<RolesPage />);

    expect(screen.getByRole('button', { name: /Create role/ })).toBeInTheDocument();
    expect(screen.getAllByTitle('Clone')).toHaveLength(2);
    expect(screen.getAllByTitle('Deactivate')).toHaveLength(2);
    allowManage.value = false;
  });
});
