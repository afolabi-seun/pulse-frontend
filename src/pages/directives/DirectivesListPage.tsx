import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Flag } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Button from '../../components/ui/Button';
import Badge from '../../components/ui/Badge';
import { FilterBar } from '../../components/ui/FilterBar';
import { TablePageSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import ErrorState from '../../components/ui/ErrorState';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useUrlFilters } from '../../hooks/useUrlFilters';
import { useAuth } from '../../hooks/useAuth';
import { useDirectiveList } from '../../api/directives';
import { useDepartmentList } from '../../api/departments';
import type { DirectiveDto, DirectiveStatus } from '../../types/api';
import { formatDate } from '../../lib/dates';
import CreateDirectiveModal from './CreateDirectiveModal';
import { SearchableSelect } from '@/components/ui/searchable-select';

const STATUSES: DirectiveStatus[] = ['Assigned', 'Accepted', 'NeedsClarification', 'InProgress', 'Done', 'Cancelled'];

function statusLabel(s: DirectiveStatus): string {
  switch (s) {
    case 'NeedsClarification': return 'Needs clarification';
    case 'InProgress': return 'In progress';
    default: return s;
  }
}

function statusBadgeVariant(s: DirectiveStatus): 'green' | 'yellow' | 'blue' | 'gray' | 'red' {
  switch (s) {
    case 'Done': return 'green';
    case 'NeedsClarification': return 'yellow';
    case 'InProgress': return 'blue';
    case 'Cancelled': return 'gray';
    default: return 'gray';
  }
}

function priorityBadgeVariant(p: DirectiveDto['priority']): 'red' | 'yellow' | 'gray' {
  if (p === 'High') return 'red';
  if (p === 'Medium') return 'yellow';
  return 'gray';
}

function targetLabel(d: DirectiveDto): string {
  return d.assignedToDepartmentName ?? d.assignedToName ?? '—';
}

export default function DirectivesListPage() {
  const navigate = useNavigate();
  const { allow } = useAuth();
  const canCreate = allow('directives-access');
  const [createOpen, setCreateOpen] = useState(false);

  const [filters, setFilter, , clearFilters] = useUrlFilters({ status: '', departmentId: '', overdue: '' });
  const { data: departments } = useDepartmentList();
  const { data: directives, isLoading, error, refetch } = useDirectiveList({
    status: (filters.status || undefined) as DirectiveStatus | undefined,
    departmentId: filters.departmentId || undefined,
    overdue: filters.overdue === 'true' ? true : undefined,
  });

  const hasFilters = !!(filters.status || filters.departmentId || filters.overdue);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Directives"
        description="High-level outcomes, broken down into tasks by department heads."
        actions={canCreate && (
          <Button onClick={() => setCreateOpen(true)}>New directive</Button>
        )}
      />

      <FilterBar hasFilters={hasFilters} onClear={clearFilters}>
        <FilterBar.Item label="Status">
          <SearchableSelect
            className="w-44"
            value={filters.status}
            onChange={(v) => setFilter('status', v)}
            options={[
              { value: '', label: 'All' },
              ...STATUSES.map((s) => ({ value: s, label: statusLabel(s) })),
            ]}
          />
        </FilterBar.Item>
        {(departments ?? []).length > 0 && (
          <>
            <FilterBar.Divider />
            <FilterBar.Item label="Department">
              <SearchableSelect
                className="w-44 [&_input]:h-8 [&_input]:text-xs"
                value={filters.departmentId}
                onChange={(v) => setFilter('departmentId', v)}
                placeholder="All"
                emptyLabel="No matching departments"
                options={[{ value: '', label: 'All' }, ...(departments ?? []).map((d) => ({ value: d.id, label: d.name }))]}
              />
            </FilterBar.Item>
          </>
        )}
        <FilterBar.Divider />
        <FilterBar.Item label="Overdue">
          <SearchableSelect
            className="w-44"
            value={filters.overdue}
            onChange={(v) => setFilter('overdue', v)}
            options={[
              { value: '', label: 'All' },
              { value: 'true', label: 'Overdue only' },
            ]}
          />
        </FilterBar.Item>
      </FilterBar>

      {isLoading && <TablePageSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}

      {directives && directives.length === 0 && (
        <EmptyState
          icon={Flag}
          title="No directives"
          description={hasFilters ? 'No directives match these filters.' : "Nothing has been assigned yet."}
        />
      )}

      {directives && directives.length > 0 && (
        <Card>
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Assigned to</TableHead>
                  <TableHead>Due</TableHead>
                  <TableHead>Priority</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {directives.map((d) => (
                  <TableRow key={d.id} className="cursor-pointer" onClick={() => navigate(`/directives/${d.id}`)}>
                    <TableCell className="text-foreground">{d.title}</TableCell>
                    <TableCell className="text-muted-foreground">{targetLabel(d)}</TableCell>
                    <TableCell className={d.isOverdue ? 'text-destructive' : 'text-muted-foreground'}>
                      {formatDate(d.dueDate)}{d.isOverdue && ' (overdue)'}
                    </TableCell>
                    <TableCell><Badge label={d.priority} variant={priorityBadgeVariant(d.priority)} /></TableCell>
                    <TableCell><Badge label={statusLabel(d.status)} variant={statusBadgeVariant(d.status)} /></TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {canCreate && <CreateDirectiveModal open={createOpen} onOpenChange={setCreateOpen} />}
    </div>
  );
}
