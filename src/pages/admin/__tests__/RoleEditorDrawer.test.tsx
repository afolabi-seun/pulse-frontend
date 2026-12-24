import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import RoleEditorDrawer from '../RoleEditorDrawer';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { RoleDto } from '../../../types/api';

const savePermissions = vi.hoisted(() => vi.fn());
const pendingGrants = vi.hoisted(() => vi.fn());
vi.mock('../../../api/roles', () => ({
  usePermissionCatalog: () => ({
    isLoading: false,
    data: [
      { key: 'projects.follow', description: 'Follow projects outside their own', area: 'Projects',
        scopes: [{ scope: 'Department', tier: 'Standard' }, { scope: 'Organisation', tier: 'Standard' }] },
      { key: 'thresholds.manage', description: 'Change overwork and escalation thresholds', area: 'Feedback and alerts',
        scopes: [{ scope: 'Organisation', tier: 'Protected' }] },
    ],
  }),
  usePendingGrantRequests: () => pendingGrants(),
  useUpdateRole: () => ({ mutate: vi.fn(), isPending: false }),
  useUpdateRolePermissions: () => ({ mutate: savePermissions, isPending: false }),
  useResetRole: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../../../api/meta', () => ({ useMeta: () => ({ data: { roles: [{ value: 'team_lead', label: 'Team Lead' }] } }) }));

const role: RoleDto = {
  id: 'r1', name: 'team_lead', description: 'Leads a team', isActive: true, isStarterRole: true, holderCount: 3,
  permissions: [{ permissionKey: 'projects.follow', description: 'Follow projects outside their own', area: 'Projects', scope: 'Department' }],
};

async function pick(label: string, option: string) {
  await userEvent.click(screen.getByLabelText(label));
  await userEvent.click(screen.getByRole('button', { name: option }));
}

describe('RoleEditorDrawer', () => {
  beforeEach(() => {
    savePermissions.mockReset();
    pendingGrants.mockReturnValue({ data: [], isLoading: false });
  });

  it('shows every permission with its current scope and how many people hold the role', () => {
    renderWithProviders(<RoleEditorDrawer role={role} canManage onClose={vi.fn()} />);

    expect(screen.getByText('3 people hold this role')).toBeInTheDocument();
    expect(screen.getByLabelText('Access for projects.follow')).toHaveValue('Department');
    expect(screen.getByLabelText('Access for thresholds.manage')).toHaveValue('— Not granted —');
  });

  it('sends only what changed when saved, with a null scope for a removal', async () => {
    renderWithProviders(<RoleEditorDrawer role={role} canManage onClose={vi.fn()} />);

    await pick('Access for projects.follow', '— Not granted —');
    await pick('Access for thresholds.manage', 'Organisation (Protected)');

    expect(screen.getByText(/2 changes/)).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Save changes' }));

    expect(savePermissions).toHaveBeenCalledWith(
      expect.arrayContaining([
        { permissionKey: 'projects.follow', scope: null },
        { permissionKey: 'thresholds.manage', scope: 'Organisation' },
      ]),
      expect.anything(),
    );
    expect(savePermissions.mock.calls[0][0]).toHaveLength(2);
  });

  it('can discard staged changes', async () => {
    renderWithProviders(<RoleEditorDrawer role={role} canManage onClose={vi.fn()} />);

    await pick('Access for projects.follow', 'Organisation');
    await userEvent.click(screen.getByRole('button', { name: 'Discard' }));

    expect(screen.getByLabelText('Access for projects.follow')).toHaveValue('Department');
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
  });

  it('shows a permission already waiting for approval instead of a picker', () => {
    pendingGrants.mockReturnValue({
      isLoading: false,
      data: [{ id: 'g1', roleId: 'r1', permissionKey: 'thresholds.manage', scope: 'Organisation', requestedByName: 'Nina' }],
    });
    renderWithProviders(<RoleEditorDrawer role={role} canManage onClose={vi.fn()} />);

    expect(screen.getByText('Pending: Organisation')).toBeInTheDocument();
    expect(screen.queryByLabelText('Access for thresholds.manage')).not.toBeInTheDocument();
  });

  it('is read-only without permission to manage roles', () => {
    renderWithProviders(<RoleEditorDrawer role={role} canManage={false} onClose={vi.fn()} />);

    expect(screen.queryByLabelText('Access for projects.follow')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Save changes' })).not.toBeInTheDocument();
    expect(screen.queryByText('Details')).not.toBeInTheDocument();
  });

  it('offers a reset only for starter roles', () => {
    const { unmount } = renderWithProviders(<RoleEditorDrawer role={role} canManage onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Reset to original' })).toBeInTheDocument();
    unmount();

    renderWithProviders(<RoleEditorDrawer role={{ ...role, isStarterRole: false }} canManage onClose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Reset to original' })).not.toBeInTheDocument();
  });
});
