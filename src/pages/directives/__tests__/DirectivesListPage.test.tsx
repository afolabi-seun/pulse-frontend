import { screen } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import DirectivesListPage from '../DirectivesListPage';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { DirectiveDto } from '../../../types/api';

const mockUseAuth = vi.hoisted(() => vi.fn());
vi.mock('../../../hooks/useAuth', () => ({ useAuth: () => mockUseAuth() }));

const mockUseDirectiveList = vi.hoisted(() => vi.fn());
vi.mock('../../../api/directives', () => ({
  useDirectiveList: () => mockUseDirectiveList(),
  useCreateDirective: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAssignDirectiveToDepartments: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('../../../api/departments', () => ({ useDepartmentList: () => ({ data: [] }) }));
vi.mock('../../../api/engineers', () => ({ useEngineerList: () => ({ data: [] }) }));

function directive(overrides: Partial<DirectiveDto> = {}): DirectiveDto {
  return {
    id: 'd1', title: 'Expand into new market', description: null, successCriteria: null,
    assignedByEngineerId: 'leader1', assignedByName: 'Leader One',
    assignedToEngineerId: 'opexec1', assignedToName: 'Op Exec One',
    assignedToDepartmentId: null, assignedToDepartmentName: null, departmentAssignmentBatchId: null,
    dueDate: '2026-12-30', isOverdue: false, priority: 'High', status: 'Assigned',
    clarificationNote: null, doneAt: null, createdAt: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

describe('DirectivesListPage', () => {
  it('lists directives with their target, due date and status', () => {
    mockUseAuth.mockReturnValue({ allow: () => false });
    mockUseDirectiveList.mockReturnValue({ data: [directive()], isLoading: false, error: null, refetch: vi.fn() });

    renderWithProviders(<DirectivesListPage />);

    expect(screen.getByText('Expand into new market')).toBeInTheDocument();
    expect(screen.getByText('Op Exec One')).toBeInTheDocument();
    // "Assigned" also appears as a <select> option in the Status filter — target the row's own badge.
    expect(screen.getByRole('row', { name: /Expand into new market/ })).toHaveTextContent('Assigned');
  });

  it('shows the New directive button only when the actor holds directives-access', () => {
    mockUseAuth.mockReturnValue({ allow: (cap: string) => cap === 'directives-access' });
    mockUseDirectiveList.mockReturnValue({ data: [], isLoading: false, error: null, refetch: vi.fn() });

    renderWithProviders(<DirectivesListPage />);

    expect(screen.getByRole('button', { name: 'New directive' })).toBeInTheDocument();
  });

  it('hides the New directive button for a department head with no directives-access', () => {
    mockUseAuth.mockReturnValue({ allow: () => false });
    mockUseDirectiveList.mockReturnValue({ data: [], isLoading: false, error: null, refetch: vi.fn() });

    renderWithProviders(<DirectivesListPage />);

    expect(screen.queryByRole('button', { name: 'New directive' })).not.toBeInTheDocument();
  });

  it('shows an empty state when there are no directives', () => {
    mockUseAuth.mockReturnValue({ allow: () => false });
    mockUseDirectiveList.mockReturnValue({ data: [], isLoading: false, error: null, refetch: vi.fn() });

    renderWithProviders(<DirectivesListPage />);

    expect(screen.getByText('No directives')).toBeInTheDocument();
  });
});
