import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Search, Shield, Plus, Copy, PauseCircle, PlayCircle, Users } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TablePageSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import { useConfirm } from '@/components/ui/confirm-dialog';
import ErrorState from '../../components/ui/ErrorState';
import {
  useRoleList, useCreateRole, useCloneRole, useDeactivateRole, useReactivateRole, type CreateRoleRequest,
} from '../../api/roles';
import { useMeta } from '../../api/meta';
import { useAuth } from '../../hooks/useAuth';
import RoleEditorDrawer from './RoleEditorDrawer';
import RoleHoldersDialog from './RoleHoldersDialog';
import type { PermissionScope, RoleDto, RoleMetaDto } from '../../types/api';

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

function matchesSearch(role: RoleDto, label: string, query: string): boolean {
  if (!query) return true;
  const q = query.toLowerCase();
  return label.toLowerCase().includes(q)
    || role.description?.toLowerCase().includes(q)
    || role.permissions.some((p) => p.permissionKey.toLowerCase().includes(q) || p.description.toLowerCase().includes(q));
}

function CreateRoleForm({ onClose }: { onClose: () => void }) {
  const createRole = useCreateRole();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) { toast.error('Name is required.'); return; }
    const body: CreateRoleRequest = { name: name.trim(), description: description.trim() || null };
    createRole.mutate(body, {
      onSuccess: () => { toast.success('Role created.'); onClose(); },
      onError: () => toast.error('Failed to create role — a role with that name may already exist.'),
    });
  };

  return (
    <Card className="mb-4 overflow-hidden">
      <form onSubmit={handleSubmit}>
        <div className="border-b border-border px-4 py-3">
          <p className="text-sm font-semibold text-foreground">Create role</p>
        </div>
        <div className="space-y-3 px-4 py-4">
          <div className="space-y-1.5">
            <Label>Name <span className="text-destructive">*</span></Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus />
          </div>
          <div className="space-y-1.5">
            <Label>Description</Label>
            <Input value={description} onChange={(e) => setDescription(e.target.value)} />
          </div>
        </div>
        <div className="flex gap-2 border-t border-border bg-muted/30 px-4 py-3">
          <Button type="submit" size="sm" loading={createRole.isPending}>Create</Button>
          <Button type="button" size="sm" variant="ghost" onClick={onClose}>Cancel</Button>
        </div>
      </form>
    </Card>
  );
}

export default function RolesPage() {
  const [query, setQuery] = useState('');
  const [showCreate, setShowCreate] = useState(false);
  const [editingRoleId, setEditingRoleId] = useState<string | null>(null);
  const [holdersRoleId, setHoldersRoleId] = useState<string | null>(null);
  const [cloningRole, setCloningRole] = useState<RoleDto | null>(null);
  const [cloneName, setCloneName] = useState('');
  const { allow } = useAuth();
  const { data: meta } = useMeta();
  const { data: roles, isLoading, error, refetch } = useRoleList();
  const cloneRole = useCloneRole();
  const deactivateRole = useDeactivateRole();
  const reactivateRole = useReactivateRole();
  const { confirm, dialog } = useConfirm();

  const canManage = allow('roles-manage-access');

  const visibleRoles = useMemo(() => {
    if (!roles) return [];
    return roles
      .map((role) => ({ role, label: roleLabel(role.name, meta?.roles) }))
      .filter(({ role, label }) => matchesSearch(role, label, query));
  }, [roles, meta, query]);

  const editingRole = roles?.find((r) => r.id === editingRoleId) ?? null;

  const holdersRole = roles?.find((r) => r.id === holdersRoleId) ?? null;

  const handleDeactivate = async (role: RoleDto, label: string) => {
    if (!await confirm({
      title: `Deactivate "${label}"?`,
      description: `This removes its access from all ${role.holderCount} ${role.holderCount === 1 ? 'person who holds' : 'people who hold'} it.`,
      confirmLabel: 'Deactivate',
    })) return;
    deactivateRole.mutate(role.id, {
      onSuccess: () => toast.success('Role deactivated.'),
      onError: () => toast.error('Failed to deactivate role.'),
    });
  };

  const handleReactivate = (role: RoleDto) => {
    reactivateRole.mutate(role.id, {
      onSuccess: () => toast.success('Role reactivated.'),
      onError: () => toast.error('Failed to reactivate role.'),
    });
  };

  const handleClone = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cloningRole) return;
    if (!cloneName.trim()) { toast.error('Name is required.'); return; }
    cloneRole.mutate({ roleId: cloningRole.id, newName: cloneName.trim() }, {
      onSuccess: () => { toast.success('Role cloned.'); setCloningRole(null); setCloneName(''); },
      onError: () => toast.error('Failed to clone role — a role with that name may already exist.'),
    });
  };

  return (
    <div className="max-w-4xl">
      {dialog}
      <PageHeader
        title="Roles"
        description="Every role in your organisation and what it is permitted to do."
        actions={canManage && (
          <Button size="sm" onClick={() => setShowCreate((v) => !v)}>
            <Plus className="h-4 w-4" /> Create role
          </Button>
        )}
      />

      {showCreate && <CreateRoleForm onClose={() => setShowCreate(false)} />}

      {cloningRole && (
        <Card className="mb-4 overflow-hidden">
          <form onSubmit={handleClone}>
            <div className="border-b border-border px-4 py-3">
              <p className="text-sm font-semibold text-foreground">Clone "{roleLabel(cloningRole.name, meta?.roles)}"</p>
            </div>
            <div className="space-y-1.5 px-4 py-4">
              <Label>New role name <span className="text-destructive">*</span></Label>
              <Input value={cloneName} onChange={(e) => setCloneName(e.target.value)} autoFocus />
            </div>
            <div className="flex gap-2 border-t border-border bg-muted/30 px-4 py-3">
              <Button type="submit" size="sm" loading={cloneRole.isPending}>Clone</Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => { setCloningRole(null); setCloneName(''); }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      <div className="relative mb-4 max-w-sm">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search roles or permissions…"
          className="pl-8"
        />
      </div>

      {isLoading && <TablePageSkeleton />}
      {error && <ErrorState error={error} onRetry={refetch} />}

      {roles && visibleRoles.length === 0 && (
        <EmptyState
          icon={Shield}
          title="No roles match"
          description="Try a different search."
        />
      )}

      <div className="space-y-4">
        {visibleRoles.map(({ role, label }) => (
          <Card key={role.id} className="overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
              <button
                type="button"
                onClick={() => setEditingRoleId(role.id)}
                className="min-w-0 flex-1 text-left"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium capitalize text-foreground hover:underline">{label}</span>
                  {!role.isActive && <Badge label="Inactive" variant="red" />}
                  {role.isStarterRole && <Badge label="Starter role" variant="gray" />}
                </div>
                {role.description && (
                  <p className="mt-0.5 text-sm text-muted-foreground">{role.description}</p>
                )}
              </button>
              <div className="flex shrink-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setHoldersRoleId(role.id)}
                  className="flex items-center gap-1 rounded px-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
                  title="Show who holds this role"
                  aria-label={`Show the ${role.holderCount} ${role.holderCount === 1 ? 'person' : 'people'} holding ${label}`}
                >
                  <Users className="h-3.5 w-3.5" />
                  {role.holderCount}
                </button>
                <span className="text-xs text-muted-foreground">
                  {role.permissions.length} permission{role.permissions.length === 1 ? '' : 's'}
                </span>
                {canManage && (
                  <div className="flex items-center gap-1">
                    <Button size="icon" variant="ghost" title="Clone" onClick={() => { setCloningRole(role); setCloneName(''); }}>
                      <Copy className="h-4 w-4" />
                    </Button>
                    {role.isActive ? (
                      <Button size="icon" variant="ghost" title="Deactivate" onClick={() => handleDeactivate(role, label)}>
                        <PauseCircle className="h-4 w-4" />
                      </Button>
                    ) : (
                      <Button size="icon" variant="ghost" title="Reactivate" onClick={() => handleReactivate(role)}>
                        <PlayCircle className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {role.permissions.length === 0 ? (
              <p className="px-4 py-4 text-sm text-muted-foreground">No permissions granted.</p>
            ) : (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Area</TableHead>
                      <TableHead>Permission</TableHead>
                      <TableHead>Scope</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {role.permissions.map((p) => (
                      <TableRow key={p.permissionKey}>
                        <TableCell className="text-muted-foreground">{p.area}</TableCell>
                        <TableCell className="text-foreground">{p.description}</TableCell>
                        <TableCell><Badge label={p.scope} variant={scopeBadgeVariant(p.scope)} /></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </Card>
        ))}
      </div>

      {holdersRole && (
        <RoleHoldersDialog
          role={holdersRole}
          label={roleLabel(holdersRole.name, meta?.roles)}
          onClose={() => setHoldersRoleId(null)}
        />
      )}

      {editingRole && (
        <RoleEditorDrawer role={editingRole} canManage={canManage} onClose={() => setEditingRoleId(null)} />
      )}
    </div>
  );
}
