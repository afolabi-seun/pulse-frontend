import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { toast } from 'sonner';
import { useDepartmentList, useCreateDepartment, useUpdateDepartment } from '../../api/departments';
import { useEngineerList } from '../../api/engineers';
import { departmentHeadOptions } from '../../lib/departmentHeads';
import { applyServerErrors } from '../../lib/formErrors';

import PageHeader from '../../components/layout/PageHeader';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { Building2 } from 'lucide-react';
import { CardListSkeleton } from '@/components/ui/skeleton';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { EmptyState } from '@/components/ui/empty-state';
import ErrorState from '../../components/ui/ErrorState';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { SearchableSelect } from '@/components/ui/searchable-select';
import type { DepartmentDto, EngineerDto } from '../../types/api';

interface DepartmentForm { name: string; headId: string; }

function DepartmentCard({ department, allEngineers }: { department: DepartmentDto; allEngineers: EngineerDto[] }) {
  const [editing, setEditing] = useState(false);
  const updateDepartment = useUpdateDepartment(department.id);
  const { confirm, dialog } = useConfirm();

  const { register, control, handleSubmit, setError, reset, formState: { errors } } = useForm<DepartmentForm>({
    defaultValues: { name: department.name, headId: department.headId ?? '' },
  });

  const onSubmit = handleSubmit((values) => {
    const body: Record<string, unknown> = { name: values.name };
    if (values.headId) body.headId = values.headId;
    else               body.clearHead = true;
    updateDepartment.mutate(body, {
      onSuccess: () => { toast.success('Department updated.'); setEditing(false); },
      onError:   (e) => applyServerErrors(e, setError),
    });
  });

  const handleToggleActive = async () => {
    if (department.isActive) {
      if (!await confirm({
        title: `Deactivate "${department.name}"?`,
        description: 'Blocked while the department has any open directives.',
        confirmLabel: 'Deactivate',
      })) return;
      updateDepartment.mutate({ deactivate: true }, {
        onSuccess: () => toast.success('Department deactivated.'),
        onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not deactivate this department.'),
      });
    } else {
      updateDepartment.mutate({ deactivate: false }, { onSuccess: () => toast.success('Department reactivated.') });
    }
  };

  if (editing) {
    return (
      <Card className="overflow-hidden p-0">
        <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10">
            <Building2 className="h-4 w-4 text-primary" />
          </div>
          <p className="text-sm font-semibold text-foreground">Edit {department.name}</p>
        </div>
        <form onSubmit={onSubmit}>
          <div className="space-y-4 px-5 py-5">
            <div className="space-y-1.5">
              <Label>Name <span className="text-destructive">*</span></Label>
              <Input {...register('name', { required: 'Name is required' })} />
              {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
            </div>
            <div className="space-y-1.5">
              <Label>Head</Label>
              <Controller
                name="headId"
                control={control}
                render={({ field }) => (
                  <SearchableSelect
                    value={field.value}
                    onChange={field.onChange}
                    placeholder="Search department heads…"
                    emptyLabel="No matching department heads"
                    options={departmentHeadOptions(allEngineers)}
                  />
                )}
              />
            </div>
            {errors.root && <p className="text-xs text-destructive">{errors.root.message}</p>}
          </div>
          <div className="flex gap-2 border-t border-border bg-muted/30 px-4 py-2.5">
            <Button size="sm" type="submit" loading={updateDepartment.isPending}>Save</Button>
            <Button size="sm" variant="ghost" type="button" onClick={() => { setEditing(false); reset(); }}>Cancel</Button>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <>
      {dialog}
      <Card className="flex flex-col overflow-hidden p-0 transition-shadow hover:shadow-md">
        <div className="flex flex-1 flex-col p-5">
          <div className="mb-4 flex items-start justify-between">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
              <Building2 className="h-5 w-5 text-primary" />
            </div>
            {!department.isActive && <Badge label="inactive" variant="gray" />}
          </div>
          <span className="font-semibold text-foreground">{department.name}</span>
          <p className="mt-auto pt-4 text-sm text-muted-foreground">
            {department.headName ? `Head: ${department.headName}` : 'No head named'}
          </p>
        </div>
        <div className="flex items-center justify-end gap-1 border-t border-border px-4 py-2.5">
          <button
            type="button"
            className="rounded px-2 py-1 text-xs text-muted-foreground hover:bg-muted hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            onClick={() => setEditing(true)}
          >
            Edit
          </button>
          <button
            type="button"
            className="rounded px-2 py-1 text-xs text-destructive hover:bg-destructive/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-ring transition-colors"
            onClick={handleToggleActive}
            disabled={updateDepartment.isPending}
          >
            {department.isActive ? 'Deactivate' : 'Reactivate'}
          </button>
        </div>
      </Card>
    </>
  );
}

export default function DepartmentsPage() {
  const [showCreate, setShowCreate] = useState(false);
  const { data: departments, isLoading, error, refetch } = useDepartmentList();
  const { data: engineers } = useEngineerList();
  const createDepartment = useCreateDepartment();
  const eng = engineers ?? [];

  const { register, control, handleSubmit, setError, reset, formState: { errors } } = useForm<DepartmentForm>();

  const onSubmit = handleSubmit((values) => {
    createDepartment.mutate(
      { name: values.name, headId: values.headId || undefined },
      {
        onSuccess: () => { toast.success('Department created.'); reset(); setShowCreate(false); },
        onError:   (e) => applyServerErrors(e, setError),
      },
    );
  });

  if (isLoading) return <CardListSkeleton count={4} />;
  if (error)     return <ErrorState error={error} onRetry={refetch} />;

  const active   = (departments ?? []).filter((d) => d.isActive).sort((a, b) => a.name.localeCompare(b.name));
  const inactive = (departments ?? []).filter((d) => !d.isActive).sort((a, b) => a.name.localeCompare(b.name));

  return (
    <div className="max-w-4xl">
      <PageHeader
        title="Departments"
        description="Create, edit and deactivate departments, and set each one's head."
        actions={<Button size="sm" onClick={() => setShowCreate((v) => !v)}>New department</Button>}
      />

      {showCreate && (
        <Card className="mb-5 overflow-hidden">
          <div className="flex items-center gap-2.5 border-b border-border px-4 py-3">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10">
              <Building2 className="h-4 w-4 text-primary" />
            </div>
            <p className="text-sm font-semibold text-foreground">New department</p>
          </div>
          <form onSubmit={onSubmit}>
            <div className="space-y-4 px-5 py-5">
              <div className="space-y-1.5">
                <Label>Name <span className="text-destructive">*</span></Label>
                <Input {...register('name', { required: 'Name is required' })} placeholder="e.g. Consulting" />
                {errors.name && <p className="text-xs text-destructive">{errors.name.message}</p>}
              </div>
              <div className="space-y-1.5">
                <Label>Head</Label>
                <Controller
                  name="headId"
                  control={control}
                  render={({ field }) => (
                    <SearchableSelect
                      value={field.value}
                      onChange={field.onChange}
                      placeholder="Search department heads…"
                      emptyLabel="No matching department heads"
                      options={departmentHeadOptions(eng)}
                    />
                  )}
                />
              </div>
              {errors.root && <p className="text-xs text-destructive">{errors.root.message}</p>}
            </div>
            <div className="flex gap-2 border-t border-border bg-muted/30 px-4 py-2.5">
              <Button size="sm" type="submit" loading={createDepartment.isPending}>Create</Button>
              <Button size="sm" variant="ghost" type="button" onClick={() => { setShowCreate(false); reset(); }}>Cancel</Button>
            </div>
          </form>
        </Card>
      )}

      {active.length === 0 && inactive.length === 0 && (
        <EmptyState icon={Building2} title="No departments yet" description="Create a department to start assigning directives to it." />
      )}

      {active.length > 0 && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((d) => <DepartmentCard key={d.id} department={d} allEngineers={eng} />)}
        </div>
      )}

      {inactive.length > 0 && (
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-2">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            <h2 className="text-sm font-medium text-muted-foreground">Inactive</h2>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {inactive.map((d) => <DepartmentCard key={d.id} department={d} allEngineers={eng} />)}
          </div>
        </div>
      )}
    </div>
  );
}
