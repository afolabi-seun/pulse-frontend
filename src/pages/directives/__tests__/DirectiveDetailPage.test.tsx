import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import DirectiveDetailPage from '../DirectiveDetailPage';
import { renderWithProviders } from '../../../test/renderWithProviders';
import type { DirectiveDetailDto } from '../../../types/api';

vi.mock('../../../api/engineers', () => ({ useEngineerList: () => ({ data: [] }) }));
vi.mock('../../../api/departments', () => ({ useDepartmentList: () => ({ data: [] }) }));
vi.mock('../../../api/search', () => ({ useSearch: () => ({ data: undefined }) }));

const mockUseDirective = vi.hoisted(() => vi.fn());
const mockAccept = vi.hoisted(() => vi.fn().mockResolvedValue(undefined));
vi.mock('../../../api/directives', () => ({
  useDirective: () => mockUseDirective(),
  useAcceptDirective: () => ({ mutateAsync: mockAccept, isPending: false }),
  useRequestDirectiveClarification: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useAnswerDirectiveClarification: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMarkDirectiveInProgress: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMarkDirectiveDone: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReopenDirective: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useEditDirective: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useReassignDirective: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useCancelDirective: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useLinkTaskToThisDirective: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useUnlinkTaskFromThisDirective: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));

function detail(overrides: Partial<DirectiveDetailDto> = {}): DirectiveDetailDto {
  return {
    directive: {
      id: 'd1', title: 'Ship v2', description: 'Context', successCriteria: null,
      assignedByEngineerId: 'leader1', assignedByName: 'Leader One',
      assignedToEngineerId: 'opexec1', assignedToName: 'Op Exec One',
      assignedToDepartmentId: null, assignedToDepartmentName: null, departmentAssignmentBatchId: null,
      dueDate: '2026-12-30', isOverdue: false, priority: 'High', status: 'Assigned',
      clarificationNote: null, doneAt: null, createdAt: '2026-12-01T00:00:00Z',
    },
    history: [],
    progress: { linkedTaskCount: 0, doneTaskCount: 0, overdueTaskCount: 0, progressPercent: 0 },
    linkedTasks: [],
    actions: {
      canAccept: false, canRequestClarification: false, canAnswerClarification: false,
      canMarkInProgress: false, canMarkDone: false, canReopen: false,
      canEdit: false, canReassign: false, canCancel: false, canManageLinkedTasks: false,
    },
    ...overrides,
  };
}

function renderDetail() {
  return renderWithProviders(
    <Routes><Route path="/directives/:id" element={<DirectiveDetailPage />} /></Routes>,
    { initialEntries: ['/directives/d1'] },
  );
}

describe('DirectiveDetailPage', () => {
  it('shows the directive details and status', () => {
    mockUseDirective.mockReturnValue({ data: detail(), isLoading: false, error: null, refetch: vi.fn() });

    renderDetail();

    expect(screen.getByText('Ship v2')).toBeInTheDocument();
    expect(screen.getByText('Context')).toBeInTheDocument();
    expect(screen.getByText('Op Exec One')).toBeInTheDocument();
  });

  it('only shows action buttons the server says this caller may take', () => {
    mockUseDirective.mockReturnValue({
      data: detail({ actions: { ...detail().actions, canAccept: true, canRequestClarification: true } }),
      isLoading: false, error: null, refetch: vi.fn(),
    });

    renderDetail();

    expect(screen.getByRole('button', { name: 'Accept' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Request clarification' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Edit' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('accepts the directive when Accept is clicked', async () => {
    mockUseDirective.mockReturnValue({
      data: detail({ actions: { ...detail().actions, canAccept: true } }),
      isLoading: false, error: null, refetch: vi.fn(),
    });

    renderDetail();
    await userEvent.click(screen.getByRole('button', { name: 'Accept' }));

    expect(mockAccept).toHaveBeenCalled();
  });

  it('shows linked-task progress and the done/overdue counts', () => {
    mockUseDirective.mockReturnValue({
      data: detail({
        progress: { linkedTaskCount: 4, doneTaskCount: 2, overdueTaskCount: 1, progressPercent: 50 },
        linkedTasks: [{ taskId: 't1', title: 'Build onboarding screen', assigneeId: null, assigneeName: 'Dev One', status: 'active', dueDate: '2026-12-20' }],
      }),
      isLoading: false, error: null, refetch: vi.fn(),
    });

    renderDetail();

    expect(screen.getByText('2 of 4 linked tasks done')).toBeInTheDocument();
    expect(screen.getByText(/1 overdue/)).toBeInTheDocument();
    expect(screen.getByText('Build onboarding screen')).toBeInTheDocument();
  });
});
