import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Plus } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/components/ui';
import { formatApprovalStatus, formatInrCurrency, formatWorkflowStatus } from '@/lib';

const BudgetAndChannelCharts = lazy(() =>
  import('./components/BudgetAndChannelCharts').then((m) => ({
    default: m.BudgetAndChannelCharts,
  })),
);

function formatShortDate(iso: string): string {
  const parsed = new Date(iso);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function approvalBadgeVariant(status: string): 'emerald' | 'warning' | 'danger' | 'neutral' {
  if (status === 'APPROVED') return 'emerald';
  if (status === 'REJECTED') return 'danger';
  if (status === 'PENDING' || status === 'REVISION_REQUESTED') return 'warning';
  return 'neutral';
}

export function CommandCenterPage() {
  const { activeRun, runs, isBootstrapping, loadRun } = useWorkflow();

  const totalCampaigns = runs.length;
  const pendingApprovalCount = runs.filter(
    (r) => r.approval_status === 'PENDING' || r.workflow_status === 'AWAITING_HUMAN_APPROVAL',
  ).length;

  const kpis = activeRun?.analytics_output?.kpis ?? [];
  const conversionsKpi = kpis.find((k) => k.kpi_name === 'Registrations');
  const cplKpi = kpis.find((k) => k.kpi_name.includes('CPL') || k.kpi_name.includes('Cost'));
  const hasChartData = Boolean(
    activeRun &&
    ((activeRun.strategy_output?.channel_split?.length ?? 0) > 0 ||
      (activeRun.execution_output?.simulated_rows?.length ?? 0) > 0),
  );
  const totalSimulatedLeads = (activeRun?.execution_output?.simulated_rows ?? []).reduce(
    (sum, row) => sum + (row.leads ?? 0),
    0,
  );
  const forecastMetricValue = conversionsKpi
    ? conversionsKpi.value_display
    : totalSimulatedLeads > 0
      ? totalSimulatedLeads.toLocaleString('en-IN')
      : '—';
  const recentRuns = runs.slice(0, 5);

  return (
    <div className="flex w-full min-w-0 flex-col gap-6">
      <PageHeader
        title="Overview"
        description="Your marketing performance, campaigns and insights at a glance."
        actions={
          <Link to="/workspace">
            <Button variant="primary" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
              New Campaign
            </Button>
          </Link>
        }
      />

      {isBootstrapping ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
          <Skeleton className="h-24" />
        </div>
      ) : totalCampaigns === 0 && !activeRun ? (
        <Card className="border-t-4 border-t-[#B65338]">
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-lg">
                <CardTitle className="text-xl">No campaigns yet</CardTitle>
                <CardDescription className="mt-1.5 text-sm">
                  Create your first campaign brief in Workspace to generate strategy, content, and
                  forecast estimates.
                </CardDescription>
              </div>
              <Link to="/workspace" className="shrink-0">
                <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                  Create Campaign Brief
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>
      ) : (
        <>
          {/* 1. Key Metrics */}
          <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-[6px] border border-deep-blue bg-surface p-5">
              <span className="text-xs font-medium text-text-secondary">Total Campaigns</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-text-primary tabular-nums">
                {totalCampaigns.toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-xs text-text-muted">Saved in workspace</p>
            </div>

            <div className="rounded-[6px] border border-deep-blue bg-surface p-5">
              <span className="text-xs font-medium text-text-secondary">Pending Approval</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-text-primary tabular-nums">
                {pendingApprovalCount.toLocaleString('en-IN')}
              </p>
              <p className="mt-1 text-xs text-text-muted">Awaiting review</p>
            </div>

            <div className="rounded-[6px] border border-deep-blue bg-surface p-5">
              <span className="text-xs font-medium text-text-secondary">
                {conversionsKpi ? 'Forecast Conversions' : 'Forecast Leads'}
              </span>
              <p className="mt-2 font-mono text-2xl font-semibold text-text-primary tabular-nums">
                {forecastMetricValue}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                {activeRun ? 'Forecast estimate' : 'Select a campaign'}
              </p>
            </div>

            <div className="rounded-[6px] border border-deep-blue bg-surface p-5">
              <span className="text-xs font-medium text-text-secondary">Proposed Budget</span>
              <p className="mt-2 font-mono text-2xl font-semibold text-text-primary tabular-nums">
                {activeRun ? formatInrCurrency(activeRun.total_budget) : '—'}
              </p>
              <p className="mt-1 text-xs text-text-muted">
                {activeRun ? `${activeRun.campaign_duration_days} days planned` : 'No active brief'}
              </p>
            </div>
          </section>

          {/* 2. Active Campaign Summary & Status */}
          {activeRun && (
            <Card>
              <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-lg font-semibold text-text-primary">
                      {activeRun.business_name}
                    </h2>
                    <Badge variant={approvalBadgeVariant(activeRun.approval_status)}>
                      {formatApprovalStatus(activeRun.approval_status)}
                    </Badge>
                    <Badge variant="neutral">
                      {formatWorkflowStatus(activeRun.workflow_status)}
                    </Badge>
                  </div>
                  <p className="mt-1 text-sm text-text-secondary">{activeRun.campaign_goal}</p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-text-muted">
                    <span>
                      Target:{' '}
                      <strong className="font-mono text-text-primary">
                        {activeRun.target_registrations.toLocaleString('en-IN')}
                      </strong>
                    </span>
                    {cplKpi && (
                      <span>
                        Forecast CPL:{' '}
                        <strong className="font-mono text-text-primary">
                          {cplKpi.value_display}
                        </strong>
                      </span>
                    )}
                    <span>{activeRun.location}</span>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <Link to="/workflow">
                    <Button
                      variant="primary"
                      size="sm"
                      rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                    >
                      {activeRun.approval_status === 'PENDING'
                        ? 'Review & Approve'
                        : 'Open Workflow'}
                    </Button>
                  </Link>
                  <Link to="/reports">
                    <Button variant="secondary" size="sm">
                      View Report
                    </Button>
                  </Link>
                </div>
              </div>
            </Card>
          )}

          {/* 3. Campaign Performance Chart */}
          {hasChartData && (
            <section className="flex flex-col gap-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h2 className="font-display text-lg font-semibold text-text-primary">
                    Campaign Performance
                  </h2>
                  <p className="text-xs text-text-secondary">
                    Forecast estimates clearly separated from verified live results.
                  </p>
                </div>
                <Link to="/analytics" className="text-xs font-medium text-cobalt hover:underline">
                  Full analytics →
                </Link>
              </div>
              <Suspense fallback={<Skeleton className="h-60" />}>
                <BudgetAndChannelCharts />
              </Suspense>
            </section>
          )}

          {/* 4. Recent Campaigns */}
          <section className="flex flex-col gap-3">
            <div className="flex items-baseline justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-text-primary">
                Recent Campaigns
              </h2>
              <Link to="/reports" className="text-xs font-medium text-cobalt hover:underline">
                View all →
              </Link>
            </div>

            <div className="overflow-x-auto rounded-[6px] border border-deep-blue bg-surface">
              <table className="w-full border-collapse text-left text-sm">
                <thead className="border-b border-deep-blue bg-surface-elevated/70">
                  <tr>
                    <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                      Campaign
                    </th>
                    <th className="px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                      Status
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                      Budget
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                      Last Updated
                    </th>
                    <th className="px-4 py-2.5 text-right text-[11px] font-semibold uppercase tracking-[0.06em] text-text-secondary">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-deep-blue/75">
                  {recentRuns.map((run) => {
                    const isCurrent = activeRun?.run_id === run.run_id;
                    return (
                      <tr
                        key={run.run_id}
                        className={isCurrent ? 'bg-surface-elevated/50' : 'hover:bg-canvas/60'}
                      >
                        <td className="px-4 py-3">
                          <p className="font-medium text-text-primary">{run.business_name}</p>
                          <p className="line-clamp-1 max-w-md text-xs text-text-secondary">
                            {run.campaign_goal}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={approvalBadgeVariant(run.approval_status)}>
                            {formatApprovalStatus(run.approval_status)}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right font-mono text-xs text-text-primary tabular-nums">
                          {formatInrCurrency(run.total_budget)}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-text-muted whitespace-nowrap">
                          {formatShortDate(run.created_at)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant={isCurrent ? 'secondary' : 'outline'}
                            onClick={() => void loadRun(run.run_id)}
                          >
                            {isCurrent ? 'Active' : 'Open'}
                          </Button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </>
      )}
    </div>
  );
}
