import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi } from 'vitest';
import RolesPage from '../RolesPage';
import { renderWithProviders } from '../../../test/renderWithProviders';

vi.mock('../../../api/roles', () => ({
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
});
