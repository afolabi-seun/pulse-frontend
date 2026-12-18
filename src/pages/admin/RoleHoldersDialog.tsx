import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import ErrorState from '../../components/ui/ErrorState';
import Spinner from '../../components/ui/Spinner';
import { useRoleHolders } from '../../api/roles';
import type { RoleDto } from '../../types/api';

export default function RoleHoldersDialog({ role, label, onClose }: { role: RoleDto; label: string; onClose: () => void }) {
  const { data: holders, isLoading, error, refetch } = useRoleHolders(role.id);

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="capitalize">{label}</DialogTitle>
          <DialogDescription>People who currently hold this role.</DialogDescription>
        </DialogHeader>
        {isLoading && <Spinner />}
        {error && <ErrorState error={error} onRetry={refetch} />}
        {holders && holders.length === 0 && (
          <p className="text-sm text-muted-foreground">Nobody holds this role.</p>
        )}
        {holders && holders.length > 0 && (
          <ul className="max-h-80 divide-y divide-border overflow-y-auto">
            {holders.map((h) => (
              <li key={h.id} className="py-2">
                <p className="text-sm font-medium text-foreground">{h.name}</p>
                <p className="text-xs text-muted-foreground">{h.email}</p>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
