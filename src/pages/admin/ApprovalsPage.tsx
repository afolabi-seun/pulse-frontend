import { ClipboardCheck } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { TablePageSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import ErrorState from '../../components/ui/ErrorState';
import RoleRequests from './RoleRequests';
import { usePendingRoleRequests } from '../../api/roles';

export default function ApprovalsPage() {
  const { data: requests, isLoading, error, refetch } = usePendingRoleRequests();

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Approvals"
        description="Sensitive role assignments, decided by a second person. You cannot approve your own request."
      />

      {isLoading && <TablePageSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}

      {!!requests?.length && <RoleRequests requests={requests} />}

      {requests?.length === 0 && (
        <EmptyState icon={ClipboardCheck} title="Nothing pending" description="Every request has been decided." />
      )}
    </div>
  );
}
