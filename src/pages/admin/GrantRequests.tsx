import { useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, XCircle } from 'lucide-react';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useApproveGrantRequest, useRejectGrantRequest } from '../../api/roles';
import { formatDateTime } from '../../lib/dates';
import type { PendingGrantRequestDto, PermissionScope } from '../../types/api';

function scopeBadgeVariant(scope: PermissionScope): 'purple' | 'blue' | 'yellow' | 'gray' {
  switch (scope) {
    case 'Organisation': return 'purple';
    case 'Department': return 'blue';
    case 'Team': return 'yellow';
    default: return 'gray';
  }
}

function RejectDialog({ request, onClose }: { request: PendingGrantRequestDto; onClose: () => void }) {
  const [reason, setReason] = useState('');
  const reject = useRejectGrantRequest();

  const handleReject = () => {
    reject.mutate({ roleId: request.roleId, requestId: request.id, reason: reason.trim() || null }, {
      onSuccess: () => { toast.success('Request rejected.'); onClose(); },
      onError: (e) => toast.error(e.message || 'Failed to reject request.'),
    });
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Reject permission request</DialogTitle>
          <DialogDescription>
            Rejecting <strong>{request.permissionKey}</strong> ({request.scope}) for the{' '}
            <strong>{request.roleName}</strong> role, asked for by {request.requestedByName}.
          </DialogDescription>
        </DialogHeader>
        <Textarea
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Reason (optional, shown to the requester)"
          rows={3}
        />
        <DialogFooter>
          <Button variant="ghost" size="sm" onClick={onClose}>Cancel</Button>
          <Button variant="danger" size="sm" onClick={handleReject} loading={reject.isPending}>Reject</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Sensitive permissions waiting to be given to a role. */
export default function GrantRequests({ requests }: { requests: PendingGrantRequestDto[] }) {
  const approve = useApproveGrantRequest();
  const [rejecting, setRejecting] = useState<PendingGrantRequestDto | null>(null);

  const handleApprove = (request: PendingGrantRequestDto) => {
    approve.mutate({ roleId: request.roleId, requestId: request.id }, {
      onSuccess: () => toast.success(`Gave ${request.roleName} the ${request.permissionKey} permission.`),
      onError: (e) => toast.error(e.message || 'Failed to approve request.'),
    });
  };

  return (
    <>
      <h2 className="mb-2 mt-6 text-sm font-semibold text-foreground">Permission changes</h2>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Role</TableHead>
                <TableHead>Permission</TableHead>
                <TableHead>Scope</TableHead>
                <TableHead>Requested by</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="text-right">Decide</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium capitalize text-foreground">{request.roleName.replace(/_/g, ' ')}</TableCell>
                  <TableCell>
                    <p className="text-foreground">{request.permissionDescription}</p>
                    <p className="text-xs text-muted-foreground">{request.permissionKey}</p>
                  </TableCell>
                  <TableCell><Badge label={request.scope} variant={scopeBadgeVariant(request.scope)} /></TableCell>
                  <TableCell className="text-muted-foreground">{request.requestedByName}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDateTime(request.expiresAt)}</TableCell>
                  <TableCell className="text-right">
                    <div className="flex justify-end gap-1.5">
                      <Button size="icon" variant="ghost" title="Approve" onClick={() => handleApprove(request)} loading={approve.isPending}>
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      </Button>
                      <Button size="icon" variant="ghost" title="Reject" onClick={() => setRejecting(request)}>
                        <XCircle className="h-4 w-4 text-destructive" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      </Card>
      {rejecting && <RejectDialog request={rejecting} onClose={() => setRejecting(null)} />}
    </>
  );
}
