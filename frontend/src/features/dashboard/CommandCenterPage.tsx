import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AlertCircle, ArrowRight, FlaskConical, Plus } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Skeleton,
} from '@/components/ui';
import { formatApprovalStatus, formatInrCurrency, getActiveCampaignId } from '@/lib';
import { marketmindApi } from '@/services/api';
import type { CampaignBriefResponse } from '@/types';

const DashboardCharts = lazy(() =>
  import('./components/DashboardCharts').then((m) => ({
    default: m.DashboardCharts,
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
  const { activeRun, runs, isBootstrapping, apiError, loadRun } = useWorkflow();
  const [activeBrief, setActiveBrief] = useState<CampaignBriefResponse | null>(null);

  const activeCampaignId = activeRun?.campaign_id ?? getActiveCampaignId();

  useEffect(() => {
    if (!activeCampaignId) {
      return;
    }
    const controller = new AbortController();
    void marketmindApi
      .getCampaignBrief(activeCampaignId, controller.signal)
      .then((res) => {
        if (!controller.signal.aborted) {
          setActiveBrief(res);
        }
      })
      .catch(() => {
        // Non-blocking: activeRun still renders if present.
      });
    return () => controller.abort();
  }, [activeCampaignId]);

  const scopedBrief =
    activeCampaignId && activeBrief?.campaign_id === activeCampaignId ? activeBrief : null;
  const metricsRun = activeRun;
  const activeHasSim = (metricsRun?.execution_output?.simulated_rows?.length ?? 0) > 0;

  const totalCampaigns = runs.length;
  const pendingApprovalRuns = runs.filter(
    (r) =>
      r.workflow_status === 'AWAITING_HUMAN_APPROVAL' &&
      (r.approval_status === 'PENDING' || r.approval_status === 'REVISION_REQUESTED'),
  );
  const pendingApprovalCount = pendingApprovalRuns.length;

  const simRows = metricsRun?.execution_output?.simulated_rows ?? [];
  const simulatedSpend = simRows.reduce((sum, row) => sum + (row.spend ?? 0), 0);

  const kpis = metricsRun?.analytics_output?.kpis ?? [];
  const conversionsKpi = kpis.find((k) => k.kpi_name === 'Registrations');
  const cplKpi = kpis.find((k) => k.kpi_name.includes('CPL') || k.kpi_name.includes('Cost'));

  const conversionsDisplay = activeHasSim && conversionsKpi ? conversionsKpi.value_display : '—';
  const cplDisplay = activeHasSim && cplKpi ? cplKpi.value_display : '—';
  const spendDisplay = activeHasSim ? formatInrCurrency(simulatedSpend) : '—';

  const activeBusinessLabel =
    metricsRun?.business_name ?? scopedBrief?.business_name ?? 'No active campaign selected';

  const recentRuns = runs.slice(0, 5);
  const abResult = metricsRun?.analytics_output?.ab_test_result;
  const abAssessment = metricsRun?.analytics_output?.ab_test_assessment;

  return (
    <div className="flex w-full min-w-0 flex-col gap-7">
      <PageHeader
        title="Dashboard"
        description="Campaign overview, simulated performance trends, pending approvals, and A/B test status."
        actions={
          <Link to="/new-campaign">
            <Button variant="primary" size="sm" leftIcon={<Plus className="h-3.5 w-3.5" />}>
              New Campaign
            </Button>
          </Link>
        }
      />

      {apiError && (
        <div
          role="alert"
          className="flex items-center gap-2.5 rounded-[6px] border border-danger/40 bg-danger/10 px-4 py-3 text-xs text-danger"
        >
          <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{apiError}</span>
        </div>
      )}

      {isBootstrapping ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
          <Skeleton className="h-28" />
        </div>
      ) : totalCampaigns === 0 && !activeRun && !scopedBrief ? (
        <Card className="border-t-4 border-t-cobalt">
          <CardHeader>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="max-w-lg">
                <CardTitle className="text-xl">No campaigns yet</CardTitle>
                <CardDescription className="mt-1.5 text-sm">
                  Create your first campaign brief in New Campaign to run the 6-agent strategy
                  pipeline, Brand Guard, and simulated forecast.
                </CardDescription>
              </div>
              <Link to="/new-campaign" className="shrink-0">
                <Button variant="primary" leftIcon={<Plus className="h-4 w-4" />}>
                  Create Campaign Brief
                </Button>
              </Link>
            </div>
          </CardHeader>
        </Card>
      ) : (
        <>
          {/* Top KPI Row: 5 required metrics */}
          <section aria-label="Key metrics" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
            <div className="rounded-[6px] border border-deep-blue border-t-[3px] border-t-cobalt bg-surface p-5 shadow-xs">
              <span className="text-xs font-medium text-text-secondary">
                Total Campaigns (All Saved)
              </span>
              <p className="mt-2 font-mono text-3xl font-semibold text-text-primary tabular-nums">
                {totalCampaigns.toLocaleString('en-IN')}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">Aggregate count in SQLite</p>
            </div>

            <div className="rounded-[6px] border border-deep-blue border-t-[3px] border-t-amber bg-surface p-5 shadow-xs">
              <span className="text-xs font-medium text-text-secondary">
                Pending Approvals (All)
              </span>
              <p className="mt-2 font-mono text-3xl font-semibold text-amber tabular-nums">
                {pendingApprovalCount.toLocaleString('en-IN')}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">Aggregate awaiting decision</p>
            </div>

            <div className="rounded-[6px] border border-deep-blue border-t-[3px] border-t-lilac bg-surface p-5 shadow-xs">
              <span className="text-xs font-medium text-text-secondary">
                Active Spend (Simulated)
              </span>
              <p className="mt-2 font-mono text-3xl font-semibold text-text-primary tabular-nums">
                {spendDisplay}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">{activeBusinessLabel}</p>
            </div>

            <div className="rounded-[6px] border border-deep-blue border-t-[3px] border-t-emerald bg-surface p-5 shadow-xs">
              <span className="text-xs font-medium text-text-secondary">Active Conversions</span>
              <p className="mt-2 font-mono text-3xl font-semibold text-emerald tabular-nums">
                {conversionsDisplay}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">
                {activeHasSim && conversionsKpi ? 'Simulated forecast' : 'No simulation data yet'}
              </p>
            </div>

            <div className="rounded-[6px] border border-deep-blue border-t-[3px] border-t-cobalt bg-surface p-5 shadow-xs">
              <span className="text-xs font-medium text-text-secondary">Active Average CPL</span>
              <p className="mt-2 font-mono text-3xl font-semibold text-cobalt tabular-nums">
                {cplDisplay}
              </p>
              <p className="mt-1.5 text-xs text-text-muted">
                {activeHasSim && cplKpi
                  ? `Target: ${cplKpi.target_display}`
                  : 'No simulation data yet'}
              </p>
            </div>
          </section>

          {/* Middle Row: Daily Conversions Line Chart & Channel Comparison Bar Chart */}
          <Suspense
            fallback={
              <div className="grid gap-5 lg:grid-cols-2">
                <Skeleton className="h-72" />
                <Skeleton className="h-72" />
              </div>
            }
          >
            <DashboardCharts run={metricsRun} />
          </Suspense>

          {/* Bottom Row: Needs Your Action, Recent Campaigns, A/B Test Status */}
          <div className="grid gap-5 lg:grid-cols-3">
            {/* Needs your action */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Needs Your Action</CardTitle>
                  <div className="flex items-center gap-2">
                    <Badge variant={pendingApprovalCount > 0 ? 'warning' : 'emerald'}>
                      {pendingApprovalCount}
                    </Badge>
                    {pendingApprovalCount > 4 && (
                      <Link
                        to="/reports"
                        className="text-xs font-medium text-cobalt hover:underline"
                      >
                        View all →
                      </Link>
                    )}
                  </div>
                </div>
                <CardDescription>Campaigns paused at Human Approval</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2.5">
                {pendingApprovalRuns.length === 0 ? (
                  <p className="text-xs text-text-secondary">
                    No campaigns currently awaiting approval.
                  </p>
                ) : (
                  pendingApprovalRuns.slice(0, 4).map((run) => (
                    <div
                      key={run.run_id}
                      className="flex items-center justify-between gap-2 rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-semibold text-text-primary">
                          {run.business_name}
                        </p>
                        <p className="truncate text-text-muted">
                          {formatInrCurrency(run.total_budget)} · {run.campaign_duration_days}d
                        </p>
                      </div>
                      <Link
                        to="/workflow"
                        onClick={() => void loadRun(run.run_id)}
                        className="shrink-0"
                      >
                        <Button
                          variant="primary"
                          size="sm"
                          rightIcon={<ArrowRight className="h-3 w-3" />}
                        >
                          Review
                        </Button>
                      </Link>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            {/* A/B Test Status */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <FlaskConical className="h-4 w-4 text-cobalt" aria-hidden="true" />
                    <CardTitle>A/B Test Status</CardTitle>
                  </div>
                  <Badge variant={abResult?.winner ? 'emerald' : 'warning'}>
                    {abResult?.winner ? `Winner: ${abResult.winner}` : 'Min 30 / variant'}
                  </Badge>
                </div>
                <CardDescription>
                  {metricsRun ? metricsRun.business_name : 'Select a campaign'}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-3 text-xs">
                {abAssessment ? (
                  <>
                    <p className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3 text-text-primary">
                      {abAssessment}
                    </p>
                    {abResult && (
                      <div className="grid grid-cols-2 gap-2 font-mono">
                        <div className="rounded-[4px] border border-deep-blue p-2.5">
                          <span className="text-text-muted">{abResult.variant_a}</span>
                          <p className="mt-0.5 font-semibold text-text-primary">
                            {abResult.conversions_a}/{abResult.visitors_a} (
                            {(abResult.rate_a * 100).toFixed(2)}%)
                          </p>
                        </div>
                        <div className="rounded-[4px] border border-deep-blue p-2.5">
                          <span className="text-text-muted">{abResult.variant_b}</span>
                          <p className="mt-0.5 font-semibold text-text-primary">
                            {abResult.conversions_b}/{abResult.visitors_b} (
                            {(abResult.rate_b * 100).toFixed(2)}%)
                          </p>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <p className="text-text-secondary">
                    A/B test evaluation will appear after campaign approval and simulated execution.
                  </p>
                )}
              </CardContent>
            </Card>

            {/* Recent Campaigns */}
            <Card>
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <CardTitle>Recent Campaigns</CardTitle>
                  <Link to="/reports" className="text-xs font-medium text-cobalt hover:underline">
                    View all →
                  </Link>
                </div>
                <CardDescription>Latest saved workflow runs</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-2">
                {recentRuns.map((run) => {
                  const isCurrent = activeRun?.run_id === run.run_id;
                  return (
                    <div
                      key={run.run_id}
                      className="flex items-center justify-between gap-2 rounded-[5px] border border-deep-blue bg-surface-elevated/50 px-3 py-2.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-medium text-text-primary">
                          {run.business_name}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-1.5">
                          <Badge variant={approvalBadgeVariant(run.approval_status)}>
                            {formatApprovalStatus(run.approval_status)}
                          </Badge>
                          <span className="text-text-muted">{formatShortDate(run.created_at)}</span>
                        </div>
                      </div>
                      <Button
                        size="sm"
                        variant={isCurrent ? 'secondary' : 'outline'}
                        onClick={() => void loadRun(run.run_id)}
                      >
                        {isCurrent ? 'Active' : 'Open'}
                      </Button>
                    </div>
                  );
                })}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
