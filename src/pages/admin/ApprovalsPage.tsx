import { ClipboardCheck } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import { TablePageSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import ErrorState from '../../components/ui/ErrorState';
import RoleRequests from './RoleRequests';
import GrantRequests from './GrantRequests';
import { usePendingGrantRequests, usePendingRoleRequests } from '../../api/roles';

export default function ApprovalsPage() {
  const roleRequests = usePendingRoleRequests();
  const grantRequests = usePendingGrantRequests();

  const isLoading = roleRequests.isLoading || grantRequests.isLoading;
  const error = roleRequests.error ?? grantRequests.error;
  const nothingPending = roleRequests.data?.length === 0 && grantRequests.data?.length === 0;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Approvals"
        description="Sensitive role assignments and permission changes, decided by a second person. You cannot approve your own request."
      />

      {isLoading && <TablePageSkeleton />}
      {error && (
        <ErrorState error={error} onRetry={() => { roleRequests.refetch(); grantRequests.refetch(); }} />
      )}

      {!!roleRequests.data?.length && <RoleRequests requests={roleRequests.data} />}
      {!!grantRequests.data?.length && <GrantRequests requests={grantRequests.data} />}

      {nothingPending && (
        <EmptyState icon={ClipboardCheck} title="Nothing pending" description="Every request has been decided." />
      )}
    </div>
  );
}
