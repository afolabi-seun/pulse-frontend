import { useMemo, useState } from 'react';
import { Search, Shield, Users } from 'lucide-react';
import PageHeader from '../../components/layout/PageHeader';
import Badge from '../../components/ui/Badge';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { TablePageSkeleton } from '@/components/ui/skeleton';
import { EmptyState } from '@/components/ui/empty-state';
import ErrorState from '../../components/ui/ErrorState';
import { useRoleList } from '../../api/roles';
import { useMeta } from '../../api/meta';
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

export default function RolesPage() {
  const [query, setQuery] = useState('');
  const [holdersRoleId, setHoldersRoleId] = useState<string | null>(null);
  const { data: meta } = useMeta();
  const { data: roles, isLoading, error, refetch } = useRoleList();
  const visibleRoles = useMemo(() => {
    if (!roles) return [];
    return roles
      .map((role) => ({ role, label: roleLabel(role.name, meta?.roles) }))
      .filter(({ role, label }) => matchesSearch(role, label, query));
  }, [roles, meta, query]);

  const holdersRole = roles?.find((r) => r.id === holdersRoleId) ?? null;

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Roles"
        description="Every role in your organisation and what it is permitted to do."
      />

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
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium capitalize text-foreground">{label}</span>
                  {!role.isActive && <Badge label="Inactive" variant="red" />}
                  {role.isStarterRole && <Badge label="Starter role" variant="gray" />}
                </div>
                {role.description && (
                  <p className="mt-0.5 text-sm text-muted-foreground">{role.description}</p>
                )}
              </div>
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

    </div>
  );
}
