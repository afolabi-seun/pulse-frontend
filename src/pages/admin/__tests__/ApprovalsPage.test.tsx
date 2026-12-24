import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ApprovalsPage from '../ApprovalsPage';
import { renderWithProviders } from '../../../test/renderWithProviders';

const approveRole = vi.hoisted(() => vi.fn());
const roleRequests = vi.hoisted(() => vi.fn());
const grantRequests = vi.hoisted(() => vi.fn());
const approveGrant = vi.hoisted(() => vi.fn());
vi.mock('../../../api/roles', () => ({
  usePendingGrantRequests: () => grantRequests(),
  useApproveGrantRequest: () => ({ mutate: approveGrant, isPending: false }),
  useRejectGrantRequest: () => ({ mutate: vi.fn(), isPending: false }),
  usePendingRoleRequests: () => roleRequests(),
  useApproveRoleRequest: () => ({ mutate: approveRole, isPending: false }),
  useRejectRoleRequest: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('../../../api/meta', () => ({
  useMeta: () => ({ data: { roles: [{ value: 'head_of_rd', label: 'Head of R&D' }] } }),
}));

const NONE = { data: [], isLoading: false, error: null, refetch: vi.fn() };

describe('ApprovalsPage role requests', () => {
  beforeEach(() => grantRequests.mockReturnValue(NONE));

  it('lists a waiting role and approves it', async () => {
    roleRequests.mockReturnValue({
      data: [{
        id: 'q1', targetEngineerId: 'e1', targetName: 'Ada Obi', roleName: 'head_of_rd', endDate: null,
        requestedById: 'e2', requestedByName: 'Nina Torres', expiresAt: '2026-12-25T00:00:00Z',
      }],
      isLoading: false, error: null, refetch: vi.fn(),
    });

    renderWithProviders(<ApprovalsPage />);

    expect(screen.getByText('Ada Obi')).toBeInTheDocument();
    expect(screen.getByText('Head of R&D')).toBeInTheDocument();
    expect(screen.queryByText('Nothing pending')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Approve'));
    expect(approveRole).toHaveBeenCalledWith('q1', expect.anything());
  });

  it('says nothing is pending when the list is empty', () => {
    roleRequests.mockReturnValue({ data: [], isLoading: false, error: null, refetch: vi.fn() });

    renderWithProviders(<ApprovalsPage />);

    expect(screen.getByText('Nothing pending')).toBeInTheDocument();
  });

  it('lists a waiting permission change and approves it', async () => {
    roleRequests.mockReturnValue(NONE);
    grantRequests.mockReturnValue({
      data: [{
        id: 'g1', roleId: 'r1', roleName: 'team_lead', permissionKey: 'thresholds.manage',
        permissionDescription: 'Change overwork and escalation thresholds', area: 'Feedback and alerts', scope: 'Organisation',
        requestedById: 'e2', requestedByName: 'Nina Torres', expiresAt: '2026-12-31T00:00:00Z',
      }],
      isLoading: false, error: null, refetch: vi.fn(),
    });

    renderWithProviders(<ApprovalsPage />);

    expect(screen.getByText('Change overwork and escalation thresholds')).toBeInTheDocument();
    expect(screen.getByText('team lead')).toBeInTheDocument();
    expect(screen.getByText('Nina Torres')).toBeInTheDocument();
    expect(screen.queryByText('Nothing pending')).not.toBeInTheDocument();
    await userEvent.click(screen.getByTitle('Approve'));
    expect(approveGrant).toHaveBeenCalledWith({ roleId: 'r1', requestId: 'g1' }, expect.anything());
  });

  it('only says nothing is pending when both lists are empty', () => {
    roleRequests.mockReturnValue(NONE);
    grantRequests.mockReturnValue({ ...NONE, data: [{
      id: 'g1', roleId: 'r1', roleName: 'team_lead', permissionKey: 'x', permissionDescription: 'X', area: 'A', scope: 'Team',
      requestedById: 'e2', requestedByName: 'Nina', expiresAt: '2026-12-31T00:00:00Z',
    }] });

    renderWithProviders(<ApprovalsPage />);

    expect(screen.queryByText('Nothing pending')).not.toBeInTheDocument();
  });
});
