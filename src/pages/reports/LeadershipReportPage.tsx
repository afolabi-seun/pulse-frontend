import { useState, useEffect } from 'react';
import { AlertTriangle, BarChart2, Flag, ShieldAlert, TrendingDown, TrendingUp, Users } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useLeadershipReport } from '../../api/reports';
import type { DirectiveReportStatus } from '../../types/api';
import client from '../../api/client';
import PageHeader from '../../components/layout/PageHeader';
import Badge from '../../components/ui/Badge';
import Button from '../../components/ui/Button';
import { DashboardSkeleton } from '@/components/ui/skeleton';
import ErrorState from '../../components/ui/ErrorState';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Pagination } from '../../components/ui/Pagination';
import { EngineerUtilizationTable } from '../../components/reports/EngineerUtilizationTable';
import { cn } from '@/lib/utils';
import { formatDate, weekLabel, isCurrentWeek } from '../../lib/dates';

async function downloadPdf(weekOf?: string) {
  const response = await client.get('/reports/leadership/pdf', {
    params: weekOf ? { weekOf } : undefined,
    responseType: 'blob',
    transformResponse: [(data) => data],
  });
  const blob = new Blob([response.data as BlobPart], { type: 'application/pdf' });
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement('a');
  a.href     = url;
  a.download = weekOf ? `leadership-report-${weekOf}.pdf` : 'leadership-report.pdf';
  a.click();
  URL.revokeObjectURL(url);
}

function directiveStatusBadge(s: DirectiveReportStatus): { label: string; variant: 'green' | 'yellow' | 'red' | 'blue' } {
  switch (s) {
    case 'Done': return { label: 'Done', variant: 'green' };
    case 'Overdue': return { label: 'Overdue', variant: 'red' };
    case 'AtRisk': return { label: 'At risk', variant: 'yellow' };
    default: return { label: 'On track', variant: 'blue' };
  }
}

export default function LeadershipReportPage() {
  const [weekOf, setWeekOf]           = useState('');
  const [downloading, setDownloading] = useState(false);
  const [capacityPage, setCapacityPage] = useState(1);
  const [escalationPage, setEscalationPage] = useState(1);
  const [blockerPage, setBlockerPage] = useState(1);
  const [directivePage, setDirectivePage] = useState(1);
  const { data: report, isLoading, error, refetch } = useLeadershipReport(weekOf || undefined);

  const CAPACITY_PAGE_SIZE = 10;
  const ESCALATION_PAGE_SIZE = 10;
  const BLOCKER_PAGE_SIZE = 10;
  const DIRECTIVE_PAGE_SIZE = 10;
  useEffect(() => {
    setCapacityPage(1);
    setEscalationPage(1);
    setBlockerPage(1);
    setDirectivePage(1);
  }, [report?.weekOf]);

  return (
    <div className="max-w-5xl">
      <PageHeader
        title="Leadership report"
        actions={
          <div className="flex items-center gap-2">
            <Input
              type="date" value={weekOf} onChange={(e) => setWeekOf(e.target.value)}
              className="h-9 w-36"
            />
            <Button
              variant="secondary" size="sm" loading={downloading}
              onClick={async () => {
                setDownloading(true);
                try { await downloadPdf(weekOf || undefined); }
                finally { setDownloading(false); }
              }}
            >
              Download PDF
            </Button>
          </div>
        }
      />

      {isLoading && <DashboardSkeleton />}
      {error     && <ErrorState error={error} onRetry={refetch} />}

      {report && (() => {
        const hasEscalations = report.escalations.length > 0;
        const hasBlockers    = report.blockers.length > 0;
        const delta          = report.totalDeliveredPoints - report.previousWeekPoints;
        const pct            = report.previousWeekPoints > 0
          ? Math.round((delta / report.previousWeekPoints) * 100)
          : null;
        const up             = delta >= 0;
        const weekInProgress = isCurrentWeek(report.weekOf);

        return (
          <div className="space-y-4 print:space-y-8">

            {/* ── Summary stat cards ── */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="p-4">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-primary/10">
                    <BarChart2 className="h-5 w-5 text-primary" />
                  </div>
                  <p className="text-3xl font-bold text-foreground">{report.totalDeliveredPoints}</p>
                  <p className="mt-1 text-sm font-medium text-muted-foreground">
                    Points delivered{report.isCallerDepartmentScoped && ' (org-wide)'}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground/70">{weekLabel(report.weekOf)}</p>
                </CardContent>
              </Card>

              <Card className="transition-shadow hover:shadow-md">
                <CardContent className="p-4">
                  <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl bg-muted">
                    <BarChart2 className="h-5 w-5 text-muted-foreground" />
                  </div>
                  <p className="text-3xl font-bold text-muted-foreground">{report.previousWeekPoints}</p>
                  <p className="mt-1 text-sm font-medium text-muted-foreground">
                    Points delivered{report.isCallerDepartmentScoped && ' (org-wide)'}
                  </p>
                  <p className="mt-0.5 text-xs text-muted-foreground/70">Previous week</p>
                </CardContent>
              </Card>

              {pct !== null && (
                <Card className={cn('transition-shadow hover:shadow-md', up ? 'border-emerald-200 dark:border-emerald-900/40' : 'border-red-200 dark:border-red-900/40')}>
                  <CardContent className="p-4">
                    <div className={cn('mb-4 flex h-10 w-10 items-center justify-center rounded-xl', up ? 'bg-emerald-50 dark:bg-emerald-950/40' : 'bg-red-50 dark:bg-red-950/40')}>
                      {up
                        ? <TrendingUp  className="h-5 w-5 text-emerald-600 dark:text-emerald-400" />
                        : <TrendingDown className="h-5 w-5 text-red-500" />
                      }
                    </div>
                    <p className={cn('text-3xl font-bold', up ? 'text-emerald-600' : 'text-destructive')}>
                      {up ? '+' : ''}{pct}%
                    </p>
                    <p className="mt-1 text-sm font-medium text-muted-foreground">
                      Week-on-week{report.isCallerDepartmentScoped && ' (org-wide)'}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground/70">
                      {weekInProgress ? 'vs last week — this week is still in progress' : 'vs last week'}
                    </p>
                  </CardContent>
                </Card>
              )}
            </div>

            {/* ── Directives ── */}
            {report.directives.length > 0 && (() => {
              const totalDirectivePages = Math.ceil(report.directives.length / DIRECTIVE_PAGE_SIZE);
              const pagedDirectives = report.directives.slice(
                (directivePage - 1) * DIRECTIVE_PAGE_SIZE,
                directivePage * DIRECTIVE_PAGE_SIZE,
              );
              return (
                <section>
                  <div className="mb-3 flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-violet-50 dark:bg-violet-950/40">
                      <Flag className="h-4 w-4 text-violet-600 dark:text-violet-400" />
                    </div>
                    <h2 className="text-sm font-semibold text-foreground">Directives</h2>
                  </div>
                  <Card>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow>
                            <TableHead>Title</TableHead>
                            <TableHead>Department</TableHead>
                            <TableHead>Assigned to</TableHead>
                            <TableHead>Due</TableHead>
                            <TableHead>Status</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {pagedDirectives.map((d) => {
                            const badge = directiveStatusBadge(d.reportStatus);
                            return (
                              <TableRow key={d.directiveId}>
                                <TableCell>
                                  <Link to={`/directives/${d.directiveId}`} className="text-primary hover:underline">{d.title}</Link>
                                </TableCell>
                                <TableCell className="text-muted-foreground">{d.departmentName ?? '—'}</TableCell>
                                <TableCell className="text-muted-foreground">{d.assignedToName ?? '—'}</TableCell>
                                <TableCell className="text-muted-foreground">{formatDate(d.dueDate)}</TableCell>
                                <TableCell><Badge label={badge.label} variant={badge.variant} /></TableCell>
                              </TableRow>
                            );
                          })}
                        </TableBody>
                      </Table>
                    </div>
                  </Card>
                  <Pagination
                    hasPrev={directivePage > 1}
                    hasMore={directivePage < totalDirectivePages}
                    onPrev={() => setDirectivePage((p) => p - 1)}
                    onNext={() => setDirectivePage((p) => p + 1)}
                    page={directivePage}
                  />
                </section>
              );
            })()}

            {/* ── Alerts: at-risk tasks + active blockers ── */}
            {(hasEscalations || hasBlockers) && (
              <div className={cn('grid grid-cols-1 gap-4', hasEscalations && hasBlockers && 'lg:grid-cols-2')}>

                {hasEscalations && (() => {
                  const totalEscalationPages = Math.ceil(report.escalations.length / ESCALATION_PAGE_SIZE);
                  const pagedEscalations = report.escalations.slice(
                    (escalationPage - 1) * ESCALATION_PAGE_SIZE,
                    escalationPage * ESCALATION_PAGE_SIZE,
                  );
                  return (
                  <section>
                    <div className="mb-3 flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-amber-50 dark:bg-amber-950/40">
                        <AlertTriangle className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                      </div>
                      <h2 className="text-sm font-semibold text-foreground">At-risk tasks</h2>
                    </div>
                    <Card className="overflow-hidden p-0">
                      <div className="divide-y divide-border">
                        {pagedEscalations.map((esc) => (
                          <div key={esc.taskId} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 px-4 py-3">
                            <div className="min-w-0 flex-1">
                              <p className="truncate text-sm text-foreground">
                                {esc.taskKey && <span className="mr-1.5 font-mono text-xs text-muted-foreground">{esc.taskKey}</span>}
                                {esc.title}
                              </p>
                              <p className="mt-0.5 text-xs text-muted-foreground">
                                {esc.projectName ?? '—'} · {esc.assigneeName ?? '—'} · Due {formatDate(esc.dueDate)}
                              </p>
                            </div>
                            <Badge
                              label={esc.level === 'Overdue' ? 'overdue' : esc.level === 'TMinus1' ? 'T-1' : 'T-3'}
                              variant={esc.level === 'Overdue' ? 'red' : esc.level === 'TMinus1' ? 'red' : 'yellow'}
                            />
                          </div>
                        ))}
                      </div>
                    </Card>
                    <Pagination
                      hasPrev={escalationPage > 1}
                      hasMore={escalationPage < totalEscalationPages}
                      onPrev={() => setEscalationPage((p) => p - 1)}
                      onNext={() => setEscalationPage((p) => p + 1)}
                      page={escalationPage}
                    />
                  </section>
                  );
                })()}

                {hasBlockers && (() => {
                  const totalBlockerPages = Math.ceil(report.blockers.length / BLOCKER_PAGE_SIZE);
                  const pagedBlockers = report.blockers.slice(
                    (blockerPage - 1) * BLOCKER_PAGE_SIZE,
                    blockerPage * BLOCKER_PAGE_SIZE,
                  );
                  return (
                  <section>
                    <div className="mb-3 flex items-center gap-2.5">
                      <div className="flex h-7 w-7 items-center justify-center rounded-md bg-red-50 dark:bg-red-950/40">
                        <ShieldAlert className="h-4 w-4 text-red-500" />
                      </div>
                      <h2 className="text-sm font-semibold text-foreground">Active blockers</h2>
                    </div>
                    <Card className="overflow-hidden p-0">
                      <div className="divide-y divide-border">
                        {pagedBlockers.map((b) => (
                          <div key={b.taskId} className="px-4 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
                              <p className="min-w-0 truncate text-sm text-foreground">
                                {b.taskKey && <span className="mr-1.5 font-mono text-xs text-muted-foreground">{b.taskKey}</span>}
                                {b.title}
                              </p>
                              <span className="shrink-0 text-xs font-medium text-muted-foreground">{b.daysBlocked}d</span>
                            </div>
                            <p className="mt-0.5 text-xs text-muted-foreground">{b.projectName ?? '—'} · {b.assigneeName ?? '—'}</p>
                            <p className="mt-1 text-xs text-red-600 dark:text-red-400">{b.reason}</p>
                          </div>
                        ))}
                      </div>
                    </Card>
                    <Pagination
                      hasPrev={blockerPage > 1}
                      hasMore={blockerPage < totalBlockerPages}
                      onPrev={() => setBlockerPage((p) => p - 1)}
                      onNext={() => setBlockerPage((p) => p + 1)}
                      page={blockerPage}
                    />
                  </section>
                  );
                })()}
              </div>
            )}

            {/* ── Team capacity ── */}
            {(() => {
              const totalCapacityPages = Math.ceil(report.engineers.length / CAPACITY_PAGE_SIZE);
              const pagedEngineers = report.engineers.slice(
                (capacityPage - 1) * CAPACITY_PAGE_SIZE,
                capacityPage * CAPACITY_PAGE_SIZE,
              );
              return (
                <section>
                  <div className="mb-3 flex items-center gap-2.5">
                    <div className="flex h-7 w-7 items-center justify-center rounded-md bg-primary/10">
                      <Users className="h-4 w-4 text-primary" />
                    </div>
                    <h2 className="text-sm font-semibold text-foreground">Team capacity</h2>
                  </div>
                  <Card>
                    <EngineerUtilizationTable engineers={pagedEngineers} periodLabel={weekLabel(report.weekOf)} />
                  </Card>
                  <Pagination
                    hasPrev={capacityPage > 1}
                    hasMore={capacityPage < totalCapacityPages}
                    onPrev={() => setCapacityPage((p) => p - 1)}
                    onNext={() => setCapacityPage((p) => p + 1)}
                    page={capacityPage}
                  />
                </section>
              );
            })()}
          </div>
        );
      })()}
    </div>
  );
}
