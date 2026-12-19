import { useState } from 'react';
import { toast } from 'sonner';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import Button from '../../components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '../../hooks/useAuth';
import { useEngineerList } from '../../api/engineers';
import { useDepartmentList } from '../../api/departments';
import { useCreateDirective, useAssignDirectiveToDepartments } from '../../api/directives';
import type { DirectivePriority } from '../../types/api';

interface CreateDirectiveModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

const PRIORITIES: DirectivePriority[] = ['Low', 'Medium', 'High'];

export default function CreateDirectiveModal({ open, onOpenChange }: CreateDirectiveModalProps) {
  const { currentUser } = useAuth();
  // DR-02: only the Operating Executive assigns to departments — Leadership members only ever
  // assign to a peer. The server is the real gate (directives.assign_department); this just keeps
  // Leadership from filling in a tab that would only come back FORBIDDEN.
  const canAssignToDepartments = currentUser?.role === 'operating_executive';
  const { data: engineers } = useEngineerList(open);
  const { data: departments } = useDepartmentList(open);
  const leadershipPeers = (engineers ?? []).filter((e) => e.role === 'leadership' || e.role === 'operating_executive');

  const [mode, setMode] = useState<'peer' | 'department'>('peer');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [successCriteria, setSuccessCriteria] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<DirectivePriority>('Medium');
  const [assigneeId, setAssigneeId] = useState('');
  const [departmentIds, setDepartmentIds] = useState<string[]>([]);

  const createPeer = useCreateDirective();
  const assignToDepartments = useAssignDirectiveToDepartments();
  const saving = createPeer.isPending || assignToDepartments.isPending;

  function reset() {
    setTitle(''); setDescription(''); setSuccessCriteria(''); setDueDate(''); setPriority('Medium');
    setAssigneeId(''); setDepartmentIds([]); setMode('peer');
  }

  function toggleDepartment(id: string) {
    setDepartmentIds((prev) => (prev.includes(id) ? prev.filter((d) => d !== id) : [...prev, id]));
  }

  async function handleSubmit() {
    if (!title.trim() || !dueDate) {
      toast.error('Title and due date are required.');
      return;
    }
    const base = { title: title.trim(), description: description.trim() || null, successCriteria: successCriteria.trim() || null, dueDate, priority };
    try {
      if (mode === 'peer') {
        if (!assigneeId) { toast.error('Choose who to assign this directive to.'); return; }
        await createPeer.mutateAsync({ ...base, assigneeEngineerId: assigneeId });
      } else {
        if (departmentIds.length === 0) { toast.error('Choose at least one department.'); return; }
        await assignToDepartments.mutateAsync({ ...base, departmentIds });
      }
      toast.success('Directive assigned.');
      reset();
      onOpenChange(false);
    } catch (e) {
      toast.error((e as Error).message ?? 'Failed to create the directive.');
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) reset(); onOpenChange(o); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>New directive</DialogTitle>
          <DialogDescription>
            A high-level outcome, assigned to a peer or routed to one or more departments.
          </DialogDescription>
        </DialogHeader>

        {canAssignToDepartments && (
          <div className="flex gap-1 rounded-md border p-1">
            <button
              type="button"
              onClick={() => setMode('peer')}
              className={`flex-1 rounded px-3 py-1.5 text-sm font-medium transition-colors ${mode === 'peer' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'}`}
            >
              Assign to a peer
            </button>
            <button
              type="button"
              onClick={() => setMode('department')}
              className={`flex-1 rounded px-3 py-1.5 text-sm font-medium transition-colors ${mode === 'department' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'}`}
            >
              Assign to departments
            </button>
          </div>
        )}

        <div className="space-y-3">
          <div>
            <Label htmlFor="directive-title">Title</Label>
            <Input id="directive-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Short statement of the outcome" />
          </div>
          <div>
            <Label htmlFor="directive-description">Description</Label>
            <Textarea id="directive-description" value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Context and scope (optional)" />
          </div>
          <div>
            <Label htmlFor="directive-success">Success criteria</Label>
            <Textarea id="directive-success" value={successCriteria} onChange={(e) => setSuccessCriteria(e.target.value)} placeholder="How you'll judge it done (optional)" />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label htmlFor="directive-due">Due date</Label>
              <Input id="directive-due" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
            </div>
            <div>
              <Label htmlFor="directive-priority">Priority</Label>
              <select
                id="directive-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value as DirectivePriority)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
          </div>

          {mode === 'peer' ? (
            <div>
              <Label htmlFor="directive-assignee">Assign to</Label>
              <select
                id="directive-assignee"
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm"
              >
                <option value="">Choose a peer…</option>
                {leadershipPeers.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
              </select>
            </div>
          ) : (
            <div>
              <Label>Departments</Label>
              <div className="max-h-40 space-y-1 overflow-y-auto rounded-md border p-2">
                {(departments ?? []).filter((d) => d.isActive).map((d) => (
                  <label key={d.id} className="flex items-center gap-2 rounded px-1.5 py-1 text-sm hover:bg-accent">
                    <input type="checkbox" checked={departmentIds.includes(d.id)} onChange={() => toggleDepartment(d.id)} />
                    <span>{d.name}</span>
                    {!d.headId && <span className="text-xs text-muted-foreground">(no head — can't receive directives)</span>}
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} loading={saving}>Assign directive</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
