import { useState } from 'react';
import { toast } from 'sonner';
import { CheckCircle2, XCircle } from 'lucide-react';
import Button from '../../components/ui/Button';
import { Card } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
import { useApproveRoleRequest, useRejectRoleRequest } from '../../api/roles';
import { useMeta } from '../../api/meta';
import { formatDate, formatDateTime } from '../../lib/dates';
import type { PendingRoleAssignmentRequestDto } from '../../types/api';

function RejectDialog({ request, roleName, onClose }: {
  request: PendingRoleAssignmentRequestDto;
  roleName: string;
  onClose: () => void;
}) {
  const [reason, setReason] = useState('');
  const reject = useRejectRoleRequest();

  const handleReject = () => {
    reject.mutate({ requestId: request.id, reason: reason.trim() || null }, {
      onSuccess: () => { toast.success('Request rejected.'); onClose(); },
      onError: (e) => toast.error(e.message || 'Failed to reject request.'),
    });
  };

  return (
    <Dialog open onOpenChange={(v) => { if (!v) onClose(); }}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Reject role request</DialogTitle>
          <DialogDescription>
            Rejecting the <strong>{roleName}</strong> role for <strong>{request.targetName}</strong>, requested by{' '}
            {request.requestedByName}.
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

/** The Approvals screen's list of sensitive roles waiting to be given to someone. */
export default function RoleRequests({ requests }: { requests: PendingRoleAssignmentRequestDto[] }) {
  const { data: meta } = useMeta();
  const approve = useApproveRoleRequest();
  const [rejecting, setRejecting] = useState<PendingRoleAssignmentRequestDto | null>(null);
  const label = (r: PendingRoleAssignmentRequestDto) =>
    meta?.roles.find((m) => m.value === r.roleName)?.label ?? r.roleName.replace(/_/g, ' ');

  const handleApprove = (request: PendingRoleAssignmentRequestDto) => {
    approve.mutate(request.id, {
      onSuccess: () => toast.success(`Gave ${label(request)} to ${request.targetName}.`),
      onError: (e) => toast.error(e.message || 'Failed to approve request.'),
    });
  };

  return (
    <section className="mb-6">
      <h2 className="mb-2 text-sm font-semibold text-foreground">Role requests</h2>
      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Person</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Until</TableHead>
                <TableHead>Requested by</TableHead>
                <TableHead>Expires</TableHead>
                <TableHead className="text-right">Decide</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {requests.map((request) => (
                <TableRow key={request.id}>
                  <TableCell className="font-medium text-foreground">{request.targetName}</TableCell>
                  <TableCell className="text-foreground">{label(request)}</TableCell>
                  <TableCell className="text-muted-foreground">{request.endDate ? formatDate(request.endDate) : 'No end date'}</TableCell>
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

      {rejecting && <RejectDialog request={rejecting} roleName={label(rejecting)} onClose={() => setRejecting(null)} />}
    </section>
  );
}
