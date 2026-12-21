import { useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { toast } from 'sonner';
import PageHeader from '../../components/layout/PageHeader';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { DashboardSkeleton } from '@/components/ui/skeleton';
import ErrorState from '../../components/ui/ErrorState';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { useDepartmentList } from '../../api/departments';
import { useSearch } from '../../api/search';
import {
  useDirective, useAcceptDirective, useRequestDirectiveClarification, useAnswerDirectiveClarification,
  useMarkDirectiveInProgress, useMarkDirectiveDone, useReopenDirective, useEditDirective,
  useReassignDirective, useDirectiveAssignees, useCancelDirective, useLinkTaskToThisDirective, useUnlinkTaskFromThisDirective,
} from '../../api/directives';
import type { DirectivePriority, DirectiveStatus } from '../../types/api';
import { formatDate, formatDateTime } from '../../lib/dates';
import { SearchableSelect } from '@/components/ui/searchable-select';

function statusLabel(s: DirectiveStatus): string {
  switch (s) {
    case 'NeedsClarification': return 'Needs clarification';
    case 'InProgress': return 'In progress';
    default: return s;
  }
}

function statusBadgeVariant(s: DirectiveStatus): 'green' | 'yellow' | 'blue' | 'gray' {
  switch (s) {
    case 'Done': return 'green';
    case 'NeedsClarification': return 'yellow';
    case 'InProgress': return 'blue';
    default: return 'gray';
  }
}

type Panel = null | 'clarify' | 'answer' | 'edit' | 'reassign' | 'link-task';

export default function DirectiveDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { confirm, dialog } = useConfirm();
  const { data, isLoading, error, refetch } = useDirective(id);
  const { data: assignees } = useDirectiveAssignees(!!data?.actions.canReassign);
  const { data: departments } = useDepartmentList(!!data);

  const [panel, setPanel] = useState<Panel>(null);
  const [note, setNote] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [editSuccessCriteria, setEditSuccessCriteria] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editPriority, setEditPriority] = useState<DirectivePriority>('Medium');
  const [reassignMode, setReassignMode] = useState<'peer' | 'department'>('peer');
  const [reassignTarget, setReassignTarget] = useState('');
  const [taskQuery, setTaskQuery] = useState('');
  const [selectedTaskId, setSelectedTaskId] = useState('');
  const [linkReason, setLinkReason] = useState('');

  const accept = useAcceptDirective(id!);
  const requestClarification = useRequestDirectiveClarification(id!);
  const answerClarification = useAnswerDirectiveClarification(id!);
  const markInProgress = useMarkDirectiveInProgress(id!);
  const markDone = useMarkDirectiveDone(id!);
  const reopen = useReopenDirective(id!);
  const edit = useEditDirective(id!);
  const reassign = useReassignDirective(id!);
  const cancel = useCancelDirective(id!);
  const linkTask = useLinkTaskToThisDirective(id!);
  const unlinkTask = useUnlinkTaskFromThisDirective(id!);
  const { data: searchResults } = useSearch(taskQuery);

  if (isLoading) return <div className="max-w-4xl"><DashboardSkeleton /></div>;
  if (error || !data) return <div className="max-w-4xl"><ErrorState error={error} onRetry={refetch} /></div>;

  const { directive: d, history, progress, linkedTasks, actions } = data;

  function openEdit() {
    setEditTitle(d.title);
    setEditDescription(d.description ?? '');
    setEditSuccessCriteria(d.successCriteria ?? '');
    setEditDueDate(d.dueDate);
    setEditPriority(d.priority);
    setPanel('edit');
  }

  async function submitEdit() {
    try {
      await edit.mutateAsync({
        title: editTitle.trim(), description: editDescription.trim() || null,
        successCriteria: editSuccessCriteria.trim() || null, dueDate: editDueDate, priority: editPriority,
      });
      toast.success('Directive updated.');
      setPanel(null);
    } catch (e) { toast.error((e as Error).message ?? 'Failed to update.'); }
  }

  async function submitReassign() {
    if (!reassignTarget) { toast.error('Choose who to reassign this to.'); return; }
    try {
      await reassign.mutateAsync(
        reassignMode === 'peer' ? { newAssigneeEngineerId: reassignTarget } : { newDepartmentId: reassignTarget },
      );
      toast.success('Directive reassigned.');
      setPanel(null);
      setReassignTarget('');
    } catch (e) { toast.error((e as Error).message ?? 'Failed to reassign.'); }
  }

  async function submitClarificationRequest() {
    if (!note.trim()) { toast.error('A note is required.'); return; }
    try {
      await requestClarification.mutateAsync(note.trim());
      toast.success('Clarification requested.');
      setPanel(null); setNote('');
    } catch (e) { toast.error((e as Error).message ?? 'Failed to request clarification.'); }
  }

  async function submitClarificationAnswer() {
    if (!note.trim()) { toast.error('An answer is required.'); return; }
    try {
      await answerClarification.mutateAsync(note.trim());
      toast.success('Answer sent.');
      setPanel(null); setNote('');
    } catch (e) { toast.error((e as Error).message ?? 'Failed to answer.'); }
  }

  async function submitLinkTask() {
    if (!selectedTaskId) { toast.error('Choose a task.'); return; }
    try {
      await linkTask.mutateAsync({ taskId: selectedTaskId, reason: linkReason.trim() || null });
      toast.success('Task linked.');
      setPanel(null); setTaskQuery(''); setSelectedTaskId(''); setLinkReason('');
    } catch (e) { toast.error((e as Error).message ?? 'Failed to link task.'); }
  }

  async function handleUnlinkTask(taskId: string) {
    if (!(await confirm({ title: 'Unlink this task?', description: 'It stays untouched otherwise.', confirmLabel: 'Unlink' }))) return;
    try {
      await unlinkTask.mutateAsync(taskId);
      toast.success('Task unlinked.');
    } catch (e) { toast.error((e as Error).message ?? 'Failed to unlink task.'); }
  }

  async function handleCancel() {
    if (!(await confirm({ title: 'Cancel this directive?', description: 'The assignee will be notified.', confirmLabel: 'Cancel directive', variant: 'destructive' }))) return;
    try {
      await cancel.mutateAsync();
      toast.success('Directive cancelled.');
    } catch (e) { toast.error((e as Error).message ?? 'Failed to cancel.'); }
  }

  const target = d.assignedToDepartmentName ?? d.assignedToName ?? '—';

  return (
    <div className="max-w-4xl space-y-4">
      <PageHeader
        title={d.title}
        breadcrumbs={[{ label: 'Directives', href: '/directives', smart: true }]}
      />

      <div className="flex flex-wrap items-center gap-2">
        <Badge label={statusLabel(d.status)} variant={statusBadgeVariant(d.status)} />
        <Badge label={d.priority} variant={d.priority === 'High' ? 'red' : d.priority === 'Medium' ? 'yellow' : 'gray'} />
        {d.isOverdue && <Badge label="Overdue" variant="red" />}
      </div>

      <Card>
        <CardContent className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
          <div><p className="text-xs text-muted-foreground">Assigned by</p><p className="text-sm text-foreground">{d.assignedByName}</p></div>
          <div><p className="text-xs text-muted-foreground">Assigned to</p><p className="text-sm text-foreground">{target}</p></div>
          <div><p className="text-xs text-muted-foreground">Due date</p><p className="text-sm text-foreground">{formatDate(d.dueDate)}</p></div>
          <div><p className="text-xs text-muted-foreground">Created</p><p className="text-sm text-foreground">{formatDateTime(d.createdAt)}</p></div>
        </CardContent>
      </Card>

      {d.description && (
        <Card><CardContent className="p-4"><p className="mb-1 text-xs font-medium text-muted-foreground">Description</p><p className="whitespace-pre-wrap text-sm text-foreground">{d.description}</p></CardContent></Card>
      )}
      {d.successCriteria && (
        <Card><CardContent className="p-4"><p className="mb-1 text-xs font-medium text-muted-foreground">Success criteria</p><p className="whitespace-pre-wrap text-sm text-foreground">{d.successCriteria}</p></CardContent></Card>
      )}

      {d.status === 'NeedsClarification' && d.clarificationNote && (
        <Card className="border-amber-200 dark:border-amber-900/40">
          <CardContent className="p-4">
            <p className="mb-1 text-xs font-medium text-amber-700 dark:text-amber-400">Clarification requested</p>
            <p className="text-sm text-foreground">{d.clarificationNote}</p>
          </CardContent>
        </Card>
      )}

      {/* ── Actions ── */}
      <div className="flex flex-wrap gap-2">
        {actions.canAccept && <Button size="sm" loading={accept.isPending} onClick={async () => { try { await accept.mutateAsync(); toast.success('Accepted.'); } catch (e) { toast.error((e as Error).message ?? 'Failed to accept.'); } }}>Accept</Button>}
        {actions.canRequestClarification && <Button size="sm" variant="secondary" onClick={() => { setNote(''); setPanel('clarify'); }}>Request clarification</Button>}
        {actions.canAnswerClarification && <Button size="sm" onClick={() => { setNote(''); setPanel('answer'); }}>Answer clarification</Button>}
        {actions.canMarkInProgress && <Button size="sm" loading={markInProgress.isPending} onClick={async () => { try { await markInProgress.mutateAsync(); toast.success('Marked in progress.'); } catch (e) { toast.error((e as Error).message ?? 'Failed to start.'); } }}>Start</Button>}
        {actions.canMarkDone && <Button size="sm" loading={markDone.isPending} onClick={async () => { try { await markDone.mutateAsync(); toast.success('Marked done.'); } catch (e) { toast.error((e as Error).message ?? 'Failed to mark done.'); } }}>Mark done</Button>}
        {actions.canReopen && <Button size="sm" variant="secondary" loading={reopen.isPending} onClick={async () => { try { await reopen.mutateAsync(); toast.success('Reopened.'); } catch (e) { toast.error((e as Error).message ?? 'Failed to reopen.'); } }}>Reopen</Button>}
        {actions.canEdit && <Button size="sm" variant="secondary" onClick={openEdit}>Edit</Button>}
        {actions.canReassign && <Button size="sm" variant="secondary" onClick={() => setPanel('reassign')}>Reassign</Button>}
        {actions.canCancel && <Button size="sm" variant="danger" loading={cancel.isPending} onClick={handleCancel}>Cancel</Button>}
      </div>

      {panel === 'clarify' && (
        <Card><CardContent className="space-y-2 p-4">
          <Label htmlFor="clarify-note">What's your question?</Label>
          <Textarea id="clarify-note" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setPanel(null)}>Cancel</Button>
            <Button size="sm" loading={requestClarification.isPending} onClick={submitClarificationRequest}>Send</Button>
          </div>
        </CardContent></Card>
      )}

      {panel === 'answer' && (
        <Card><CardContent className="space-y-2 p-4">
          <Label htmlFor="answer-note">Your answer</Label>
          <Textarea id="answer-note" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setPanel(null)}>Cancel</Button>
            <Button size="sm" loading={answerClarification.isPending} onClick={submitClarificationAnswer}>Send</Button>
          </div>
        </CardContent></Card>
      )}

      {panel === 'edit' && (
        <Card><CardContent className="space-y-3 p-4">
          <div><Label htmlFor="edit-title">Title</Label><Input id="edit-title" value={editTitle} onChange={(e) => setEditTitle(e.target.value)} /></div>
          <div><Label htmlFor="edit-description">Description</Label><Textarea id="edit-description" value={editDescription} onChange={(e) => setEditDescription(e.target.value)} /></div>
          <div><Label htmlFor="edit-success">Success criteria</Label><Textarea id="edit-success" value={editSuccessCriteria} onChange={(e) => setEditSuccessCriteria(e.target.value)} /></div>
          <div className="grid grid-cols-2 gap-3">
            <div><Label htmlFor="edit-due">Due date</Label><Input id="edit-due" type="date" value={editDueDate} onChange={(e) => setEditDueDate(e.target.value)} /></div>
            <div>
              <Label htmlFor="edit-priority">Priority</Label>
              <SearchableSelect
                id="edit-priority"
                className="w-full"
                value={editPriority}
                onChange={(v) => setEditPriority(v as DirectivePriority)}
                options={[
                  { value: 'Low', label: 'Low' },
                  { value: 'Medium', label: 'Medium' },
                  { value: 'High', label: 'High' },
                ]}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setPanel(null)}>Cancel</Button>
            <Button size="sm" loading={edit.isPending} onClick={submitEdit}>Save</Button>
          </div>
        </CardContent></Card>
      )}

      {panel === 'reassign' && (
        <Card><CardContent className="space-y-3 p-4">
          <div className="flex gap-1 rounded-md border p-1">
            <button type="button" onClick={() => { setReassignMode('peer'); setReassignTarget(''); }} className={`flex-1 rounded px-3 py-1.5 text-sm font-medium ${reassignMode === 'peer' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'}`}>To a peer</button>
            <button type="button" onClick={() => { setReassignMode('department'); setReassignTarget(''); }} className={`flex-1 rounded px-3 py-1.5 text-sm font-medium ${reassignMode === 'department' ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:bg-accent'}`}>To a department</button>
          </div>
          <SearchableSelect
            className="w-full [&_input]:h-9 [&_input]:text-sm"
            value={reassignTarget}
            onChange={setReassignTarget}
            placeholder={reassignMode === 'peer' ? 'Search people…' : 'Search departments…'}
            emptyLabel="No matches"
            options={reassignMode === 'peer'
              ? (assignees ?? []).map((e) => ({ value: e.id, label: e.name }))
              : (departments ?? []).filter((dep) => dep.isActive).map((dep) => ({ value: dep.id, label: `${dep.name}${!dep.headId ? ' (no head)' : ''}` }))}
          />
          <div className="flex justify-end gap-2">
            <Button size="sm" variant="secondary" onClick={() => setPanel(null)}>Cancel</Button>
            <Button size="sm" loading={reassign.isPending} onClick={submitReassign}>Reassign</Button>
          </div>
        </CardContent></Card>
      )}

      {/* ── Progress (BD-06) ── */}
      <Card>
        <CardContent className="p-4">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">Progress</p>
            <p className="text-xs text-muted-foreground">
              {progress.doneTaskCount} of {progress.linkedTaskCount} linked task{progress.linkedTaskCount === 1 ? '' : 's'} done
              {progress.overdueTaskCount > 0 && <span className="ml-2 text-destructive">· {progress.overdueTaskCount} overdue</span>}
            </p>
          </div>
          <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
            <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${progress.progressPercent}%` }} />
          </div>
        </CardContent>
      </Card>

      {/* ── Linked tasks (BD-01/02/06/07) ── */}
      {(linkedTasks.length > 0 || actions.canManageLinkedTasks) && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold text-foreground">Linked tasks</p>
            {actions.canManageLinkedTasks && (
              <Button size="sm" variant="secondary" onClick={() => { setTaskQuery(''); setSelectedTaskId(''); setLinkReason(''); setPanel('link-task'); }}>
                Link a task
              </Button>
            )}
          </div>

          {panel === 'link-task' && (
            <Card><CardContent className="space-y-3 p-4">
              <div>
                <Label htmlFor="task-search">Find a task</Label>
                <Input
                  id="task-search" value={taskQuery}
                  onChange={(e) => { setTaskQuery(e.target.value); setSelectedTaskId(''); }}
                  placeholder="Search by title…"
                />
                {taskQuery.trim().length >= 2 && (searchResults?.tasks.length ?? 0) > 0 && (
                  <div className="mt-1 max-h-40 space-y-0.5 overflow-y-auto rounded-md border p-1">
                    {searchResults!.tasks.map((t) => (
                      <button
                        type="button" key={t.id}
                        onClick={() => { setSelectedTaskId(t.id); setTaskQuery(t.title); }}
                        className={`block w-full rounded px-2 py-1 text-left text-sm hover:bg-accent ${selectedTaskId === t.id ? 'bg-accent' : ''}`}
                      >
                        {t.taskKey && <span className="mr-1.5 font-mono text-xs text-muted-foreground">{t.taskKey}</span>}
                        {t.title}
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <div>
                <Label htmlFor="link-reason">Reason (required only if the task is due after this directive)</Label>
                <Input id="link-reason" value={linkReason} onChange={(e) => setLinkReason(e.target.value)} />
              </div>
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => setPanel(null)}>Cancel</Button>
                <Button size="sm" loading={linkTask.isPending} onClick={submitLinkTask}>Link</Button>
              </div>
            </CardContent></Card>
          )}

          {linkedTasks.length > 0 && (
            <Card>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader><TableRow><TableHead>Task</TableHead><TableHead>Assignee</TableHead><TableHead>Status</TableHead><TableHead>Due</TableHead>{actions.canManageLinkedTasks && <TableHead />}</TableRow></TableHeader>
                  <TableBody>
                    {linkedTasks.map((t) => (
                      <TableRow key={t.taskId}>
                        <TableCell><Link to={`/tasks/${t.taskId}`} className="text-primary hover:underline">{t.title}</Link></TableCell>
                        <TableCell className="text-muted-foreground">{t.assigneeName ?? 'Unassigned'}</TableCell>
                        <TableCell className="text-muted-foreground">{t.status}</TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(t.dueDate)}</TableCell>
                        {actions.canManageLinkedTasks && (
                          <TableCell>
                            <Button size="sm" variant="ghost" onClick={() => handleUnlinkTask(t.taskId)}>Unlink</Button>
                          </TableCell>
                        )}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </Card>
          )}
        </div>
      )}

      {/* ── History (DR-03) ── */}
      {history.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <p className="mb-2 text-sm font-semibold text-foreground">History</p>
            <ul className="space-y-1.5">
              {history.map((h) => (
                <li key={h.id} className="text-xs text-muted-foreground">
                  <span className="font-medium text-foreground">{h.actorName ?? 'Someone'}</span> changed {h.field.replace(/_/g, ' ')}
                  {h.newValue && <> to <span className="text-foreground">{h.newValue}</span></>}
                  <span className="ml-1.5">· {formatDateTime(h.changedAt)}</span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      {dialog}
    </div>
  );
}
