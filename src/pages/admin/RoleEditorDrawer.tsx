import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { toast } from 'sonner';
import { X, ShieldCheck, Users, Settings2 } from 'lucide-react';
import { SearchableSelect } from '@/components/ui/searchable-select';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { usePermissionCatalog, usePendingGrantRequests, useUpdateRole, useUpdateRolePermissions, useResetRole } from '../../api/roles';
import { useMeta } from '../../api/meta';
import type { PermissionScope, RoleDto, RoleMetaDto } from '../../types/api';

const NOT_GRANTED = '__none__';

function roleLabel(role: string, roles: RoleMetaDto[] | undefined): string {
  return roles?.find((r) => r.value === role)?.label ?? role.replace(/_/g, ' ');
}

function scopeBadgeVariant(scope: PermissionScope): 'purple' | 'blue' | 'yellow' | 'gray' {
  switch (scope) {
    case 'Organisation': return 'purple';
    case 'Department': return 'blue';
    case 'Team': return 'yellow';
    default: return 'gray';
  }
}

function initialGrants(role: RoleDto): Map<string, PermissionScope> {
  return new Map(role.permissions.map((p) => [p.permissionKey, p.scope]));
}

export default function RoleEditorDrawer({
  role, canManage, onClose,
}: {
  role: RoleDto;
  canManage: boolean;
  onClose: () => void;
}) {
  const { data: meta } = useMeta();
  const { data: catalog, isLoading: catalogLoading } = usePermissionCatalog();
  const { data: pending } = usePendingGrantRequests(canManage);
  const updateRole = useUpdateRole(role.id);
  const updatePermissions = useUpdateRolePermissions(role.id);
  const resetRole = useResetRole();
  const { confirm, dialog } = useConfirm();

  const [name, setName] = useState(role.name);
  const [description, setDescription] = useState(role.description ?? '');
  const [grants, setGrants] = useState<Map<string, PermissionScope>>(() => initialGrants(role));

  // Re-sync local state whenever the persisted role changes underneath us — a successful Save,
  // a Reset, or another admin's edit landing via refetch. Keyed on content, not just role.id, since
  // the role object is a fresh reference every query refetch even when nothing changed.
  const permissionsKey = role.permissions.map((p) => `${p.permissionKey}:${p.scope}`).sort().join(',');
  useEffect(() => {
    setName(role.name);
    setDescription(role.description ?? '');
    setGrants(initialGrants(role));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [role.id, permissionsKey]);

  const pendingByPermission = useMemo(() => {
    const map = new Map<string, { scope: PermissionScope; requestedByName: string }>();
    for (const p of pending ?? []) {
      if (p.roleId === role.id) map.set(p.permissionKey, { scope: p.scope, requestedByName: p.requestedByName });
    }
    return map;
  }, [pending, role.id]);

  const original = useMemo(() => initialGrants(role), [role]);
  const changes = useMemo(() => {
    const result: { permissionKey: string; from: PermissionScope | null; to: PermissionScope | null }[] = [];
    const keys = new Set([...original.keys(), ...grants.keys()]);
    for (const key of keys) {
      const from = original.get(key) ?? null;
      const to = grants.get(key) ?? null;
      if (from !== to) result.push({ permissionKey: key, from, to });
    }
    return result;
  }, [original, grants]);

  const hasPendingChanges = changes.length > 0;

  const handleScopeChange = (permissionKey: string, value: string) => {
    setGrants((prev) => {
      const next = new Map(prev);
      if (value === NOT_GRANTED) next.delete(permissionKey);
      else next.set(permissionKey, value as PermissionScope);
      return next;
    });
  };

  const handleDiscard = () => setGrants(initialGrants(role));

  const handleSave = () => {
    const payload = changes.map((c) => ({ permissionKey: c.permissionKey, scope: c.to }));
    updatePermissions.mutate(payload, {
      onSuccess: (result) => {
        const applied = result.outcomes.filter((o) => o.outcome === 'Applied' || o.outcome === 'Revoked').length;
        const pendingCount = result.outcomes.filter((o) => o.outcome === 'PendingApproval').length;
        const parts = [];
        if (applied > 0) parts.push(`${applied} applied`);
        if (pendingCount > 0) parts.push(`${pendingCount} sent for approval`);
        toast.success(parts.length > 0 ? `Saved — ${parts.join(', ')}.` : 'No changes to save.');
      },
      onError: () => toast.error('Failed to save changes.'),
    });
  };

  const handleSaveDetails = () => {
    if (!name.trim()) { toast.error('Name is required.'); return; }
    updateRole.mutate({ name: name.trim(), description: description.trim() || null }, {
      onSuccess: () => toast.success('Role details updated.'),
      onError: () => toast.error('Failed to update role details.'),
    });
  };

  const handleReset = async () => {
    if (!await confirm({
      title: `Reset "${roleLabel(role.name, meta?.roles)}" to its original definition?`,
      description: 'This replaces every current permission grant with the role\'s starter definition. Protected permissions it adds wait for a second person\'s approval. Audited.',
      confirmLabel: 'Reset',
    })) return;
    resetRole.mutate(role.id, {
      onSuccess: (updated) => {
        const waiting = updated.permissionsAwaitingApproval;
        if (waiting?.length) toast.info(`Role reset. Waiting for a second person's approval: ${waiting.join(', ')}.`);
        else toast.success('Role reset to its original definition.');
      },
      onError: () => toast.error('Failed to reset role.'),
    });
  };

  const detailsDirty = name.trim() !== role.name || (description.trim() || null) !== role.description;


  return createPortal(
    <>
      {dialog}
      <div className="fixed inset-0 z-40 bg-black/40" onClick={onClose} />

      <div className="fixed inset-y-0 right-0 z-50 flex w-full max-w-2xl flex-col bg-background shadow-xl">
        {/* Header */}
        <div className="flex items-start gap-4 border-b border-border px-5 py-5">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <p className="truncate font-semibold capitalize text-foreground">{roleLabel(role.name, meta?.roles)}</p>
              {!role.isActive && <Badge label="Inactive" variant="red" />}
              {role.isStarterRole && <Badge label="Starter role" variant="gray" />}
            </div>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              {role.holderCount} {role.holderCount === 1 ? 'person holds' : 'people hold'} this role
            </p>
          </div>
          <button type="button" onClick={onClose} className="shrink-0 rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground">
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto">
          {/* Pulse: menus and screens follow a person's primary role (Directives, every role), so say so. */}
          {canManage && (
            <p className="border-b border-border bg-muted/30 px-4 py-2 text-xs text-muted-foreground">
              A change applies at once to the {role.holderCount} {role.holderCount === 1 ? 'person' : 'people'} who hold this role.
              Menus and screens follow a person's main role, so someone who holds this only as a second role may not see them change.
              Sensitive permissions wait for a second person's approval.
            </p>
          )}

          {/* Details */}
          {canManage && (
            <div className="border-b border-border px-4 py-3">
              <div className="mb-3 flex items-center gap-2.5">
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-muted">
                  <Settings2 className="h-4 w-4 text-muted-foreground" />
                </div>
                <p className="text-sm font-semibold text-foreground">Details</p>
              </div>
              <div className="space-y-3">
                <div className="space-y-1.5">
                  <Label>Name</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label>Description</Label>
                  <Input value={description} onChange={(e) => setDescription(e.target.value)} />
                </div>
                <div className="flex items-center gap-2">
                  {detailsDirty && (
                    <Button size="sm" variant="secondary" onClick={handleSaveDetails} loading={updateRole.isPending}>
                      Save details
                    </Button>
                  )}
                  {role.isStarterRole && (
                    <Button size="sm" variant="ghost" onClick={handleReset} loading={resetRole.isPending}>
                      Reset to original
                    </Button>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Permissions */}
          <div className="px-4 py-3">
            <div className="mb-3 flex items-center gap-2.5">
              <div className="flex h-7 w-7 items-center justify-center rounded-md bg-violet-50 dark:bg-violet-950/40">
                <ShieldCheck className="h-4 w-4 text-violet-600 dark:text-violet-400" />
              </div>
              <p className="text-sm font-semibold text-foreground">Permissions</p>
            </div>

            {catalogLoading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : (
              <div className="space-y-5">
                {Object.entries(
                  (catalog ?? []).reduce<Record<string, typeof catalog>>((acc, p) => {
                    (acc[p.area] ??= []).push(p);
                    return acc;
                  }, {}),
                ).map(([area, entries]) => (
                  <div key={area}>
                    <p className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{area}</p>
                    <div className="space-y-1.5">
                      {entries!.map((p) => {
                        const currentScope = grants.get(p.key) ?? null;
                        const pendingHere = pendingByPermission.get(p.key);
                        return (
                          <div key={p.key} className="flex items-center justify-between gap-3 rounded-md px-2 py-1.5 hover:bg-muted/40">
                            <div className="min-w-0">
                              <p className="truncate text-sm text-foreground">{p.description}</p>
                              <p className="truncate text-xs text-muted-foreground">{p.key}</p>
                            </div>
                            {pendingHere ? (
                              <div className="flex shrink-0 items-center gap-1.5">
                                <Badge label={`Pending: ${pendingHere.scope}`} variant="yellow" />
                              </div>
                            ) : canManage ? (
                              <SearchableSelect
                              className="w-full max-w-[14rem]"
                              ariaLabel={`Access for ${p.key}`}
                              value={currentScope ?? NOT_GRANTED}
                              onChange={(v) => handleScopeChange(p.key, v)}
                              options={[
                                { value: NOT_GRANTED, label: '— Not granted —' },
                                ...p.scopes.map((s) => ({ value: s.scope, label: `${s.scope}${s.tier !== 'Standard' ? ` (${s.tier})` : ''}` })),
                              ]}
                            />
                            ) : currentScope ? (
                              <Badge label={currentScope} variant={scopeBadgeVariant(currentScope)} />
                            ) : (
                              <span className="shrink-0 text-xs text-muted-foreground">Not granted</span>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Footer — staged-change summary + Save, matching RB-28's "shows changes against the saved
            version and how many people they affect" */}
        {canManage && hasPendingChanges && (
          <div className="border-t border-border bg-muted/30 px-4 py-3">
            <p className="mb-2 text-xs text-muted-foreground">
              {changes.length} change{changes.length === 1 ? '' : 's'} — will affect {role.holderCount} {role.holderCount === 1 ? 'person' : 'people'} who hold this role
            </p>
            <ul className="mb-3 space-y-0.5 text-xs text-foreground">
              {changes.map((c) => (
                <li key={c.permissionKey}>
                  <span className="font-medium">{c.permissionKey}</span>: {c.from ?? 'not granted'} → {c.to ?? 'not granted'}
                </li>
              ))}
            </ul>
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSave} loading={updatePermissions.isPending}>Save changes</Button>
              <Button size="sm" variant="ghost" onClick={handleDiscard} disabled={updatePermissions.isPending}>Discard</Button>
            </div>
          </div>
        )}
      </div>
    </>,
    document.body,
  );
}
