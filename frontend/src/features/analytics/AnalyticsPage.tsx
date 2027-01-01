import { lazy, Suspense, useEffect, useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, ChevronDown, Info, Plus, RotateCcw, Sparkles, TrendingUp } from 'lucide-react';
import { useToast } from '@/app/useToast';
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
  DataTable,
  Input,
  Skeleton,
  type DataTableColumn,
} from '@/components/ui';
import {
  formatApprovalStatus,
  formatInrCurrency,
  formatWorkflowStatus,
  getActiveCampaignId,
} from '@/lib';
import { marketmindApi } from '@/services/api';
import type {
  ApiKpiSummaryItem,
  BriefAnalyticsEvaluationResponse,
  WorkflowAnalyticsResponse,
  WorkflowRunDetailResponse,
} from '@/types';
import { ReachDiagnosticPanel } from './ReachDiagnosticPanel';

const BudgetAndChannelCharts = lazy(() =>
  import('@/features/dashboard/components/BudgetAndChannelCharts').then((m) => ({
    default: m.BudgetAndChannelCharts,
  })),
);

const kpiColumns: readonly DataTableColumn<ApiKpiSummaryItem>[] = [
  {
    key: 'kpi',
    header: 'Metric',
    render: (r) => <span className="font-medium text-text-primary">{r.kpi_name}</span>,
  },
  {
    key: 'value',
    header: 'Value',
    numeric: true,
    render: (r) => <span className="font-semibold text-text-primary">{r.value_display}</span>,
  },
  {
    key: 'num_den',
    header: 'Basis',
    numeric: true,
    render: (r) =>
      r.numerator !== null && r.denominator !== null
        ? `${r.numerator.toLocaleString('en-IN')} / ${r.denominator.toLocaleString('en-IN')}`
        : r.numerator !== null
          ? `${r.numerator.toLocaleString('en-IN')}`
          : '—',
  },
  {
    key: 'formula',
    header: 'Formula',
    render: (r) => <span className="font-mono text-xs text-text-secondary">{r.formula}</span>,
  },
  { key: 'target', header: 'Target', render: (r) => r.target_display },
  {
    key: 'status',
    header: 'Data Type',
    render: (r) => (
      <Badge variant={r.data_status === 'REAL' ? 'emerald' : 'warning'}>{r.data_status}</Badge>
    ),
  },
];

interface ActualsFormDraft {
  runId: string;
  channel: string;
  variant: string;
  impressions: string;
  peopleReached: string;
  clicks: string;
  visitors: string;
  registrations: string;
  spend: string;
  revenue: string;
  date: string;
}

function computePrefillValues(
  run: WorkflowRunDetailResponse | null | undefined,
  targetChannel?: string,
  targetVariant?: string,
  includeSimulatedMetrics = false,
): ActualsFormDraft {
  const runId = run?.run_id ?? '';
  const rows = run?.execution_output?.simulated_rows ?? [];
  const fallbackChannel = run?.strategy_output?.channel_split?.[0]?.channel ?? 'Paid Social';
  const chosenChannel = targetChannel ?? rows[0]?.channel ?? fallbackChannel;
  const chosenVariant = targetVariant ?? rows[0]?.ad_variant ?? '01-A';

  const matchingRows = rows.filter(
    (r) => r.channel === chosenChannel && r.ad_variant === chosenVariant,
  );
  const nextDay = `Day ${(run?.actual_rows?.length ?? 0) + 1}`;

  if (!includeSimulatedMetrics || matchingRows.length === 0) {
    return {
      runId,
      channel: chosenChannel,
      variant: chosenVariant,
      impressions: '',
      peopleReached: '',
      clicks: '',
      visitors: '',
      registrations: '',
      spend: '',
      revenue: '',
      date: nextDay,
    };
  }

  const imp = matchingRows.reduce((s, r) => s + Number(r.impressions ?? 0), 0);
  const clk = matchingRows.reduce((s, r) => s + Number(r.clicks ?? 0), 0);
  const vis = matchingRows.reduce((s, r) => s + Number(r.landing_page_visitors ?? 0), 0);
  const reg = matchingRows.reduce((s, r) => s + Number(r.registrations ?? 0), 0);
  const spd = matchingRows.reduce((s, r) => s + Number(r.spend ?? 0), 0);
  const targetAudienceSize = Math.max(1, ((run?.target_registrations ?? 100) || 100) * 100);
  const estReached = imp > 0 ? Math.min(Math.round(imp / 1.4), targetAudienceSize) : 0;

  return {
    runId,
    channel: chosenChannel,
    variant: chosenVariant,
    impressions: String(imp),
    peopleReached: estReached > 0 ? String(estReached) : '',
    clicks: String(clk),
    visitors: String(vis),
    registrations: String(reg),
    spend: String(Math.round(spd)),
    revenue: '',
    date: nextDay,
  };
}

export function AnalyticsPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { activeRun, runs, isRunningWorkflow, iterateWorkflow, loadRun } = useWorkflow();
  const [dataStatus, setDataStatus] = useState<'SIMULATED' | 'REAL'>('SIMULATED');
  const [analytics, setAnalytics] = useState<WorkflowAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isSavingActuals, setIsSavingActuals] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [briefEvaluation, setBriefEvaluation] = useState<BriefAnalyticsEvaluationResponse | null>(
    null,
  );
  const [showDetails, setShowDetails] = useState(false);
  const [showActualsForm, setShowActualsForm] = useState(false);

  // Verified Actuals input state (auto-filled from activeRun simulated rows)
  const [actualsDraft, setActualsDraft] = useState<ActualsFormDraft | null>(null);
  const defaultActuals = useMemo(() => computePrefillValues(activeRun), [activeRun]);
  const effectiveActuals =
    actualsDraft && actualsDraft.runId === (activeRun?.run_id ?? '')
      ? actualsDraft
      : defaultActuals;

  const updateActualField = <K extends keyof Omit<ActualsFormDraft, 'runId'>>(
    field: K,
    value: ActualsFormDraft[K],
  ) => {
    setActualsDraft({
      ...effectiveActuals,
      runId: activeRun?.run_id ?? '',
      [field]: value,
    });
  };

  const actualChannel = effectiveActuals.channel;
  const actualVariant = effectiveActuals.variant;
  const actualImpressions = effectiveActuals.impressions;
  const actualPeopleReached = effectiveActuals.peopleReached;
  const actualClicks = effectiveActuals.clicks;
  const actualVisitors = effectiveActuals.visitors;
  const actualRegistrations = effectiveActuals.registrations;
  const actualSpend = effectiveActuals.spend;
  const actualRevenue = effectiveActuals.revenue;
  const actualDate = effectiveActuals.date;

  const simulatedChannelVariants = useMemo(() => {
    const rows = activeRun?.execution_output?.simulated_rows ?? [];
    const seen = new Set<string>();
    const pairs: Array<{ key: string; channel: string; ad_variant: string }> = [];
    for (const row of rows) {
      const key = `${row.channel}::${row.ad_variant}`;
      if (!seen.has(key)) {
        seen.add(key);
        pairs.push({ key, channel: row.channel, ad_variant: row.ad_variant });
      }
    }
    return pairs;
  }, [activeRun]);

  const applyPrefillFromRun = (
    targetChannel?: string,
    targetVariant?: string,
    includeSimulatedMetrics = false,
  ) => {
    if (!activeRun) return;
    setActualsDraft(
      computePrefillValues(activeRun, targetChannel, targetVariant, includeSimulatedMetrics),
    );
  };

  // Campaign comparison selectors
  const [compareLeftId, setCompareLeftId] = useState('');
  const [compareRightId, setCompareRightId] = useState('');

  useEffect(() => {
    if (!activeRun) {
      return;
    }

    const runId = activeRun.run_id;
    const controller = new AbortController();
    async function loadAnalytics() {
      setIsLoading(true);
      setError(null);
      try {
        const res = await marketmindApi.getWorkflowAnalytics(runId, dataStatus, controller.signal);
        setAnalytics(res);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Failed to load performance analytics.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadAnalytics();
    return () => controller.abort();
  }, [activeRun, dataStatus]);

  const targetBriefCampaignId = activeRun?.campaign_id ?? getActiveCampaignId();

  useEffect(() => {
    if (!targetBriefCampaignId) {
      return;
    }
    const controller = new AbortController();
    async function loadBriefEvaluation(campaignId: string) {
      try {
        const evalRes = await marketmindApi.getBriefAnalyticsEvaluation(
          campaignId,
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setBriefEvaluation(evalRes);
        }
      } catch {
        if (!controller.signal.aborted) {
          setBriefEvaluation(null);
        }
      }
    }
    void loadBriefEvaluation(targetBriefCampaignId);
    return () => controller.abort();
  }, [targetBriefCampaignId]);

  const displayedAnalytics = activeRun && analytics?.run_id === activeRun.run_id ? analytics : null;

  const handleRecordActuals = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeRun) return;
    setIsSavingActuals(true);
    try {
      const rev = actualRevenue.trim() ? Number(actualRevenue) : null;
      const reachedVal = actualPeopleReached.trim()
        ? Math.max(0, Number(actualPeopleReached))
        : null;
      const updated = await marketmindApi.recordActualPerformance(activeRun.run_id, {
        channel: actualChannel.trim() || 'Paid Social',
        ad_variant: actualVariant.trim() || '01-A',
        impressions: Math.max(0, Number(actualImpressions) || 0),
        people_reached: reachedVal !== null && Number.isFinite(reachedVal) ? reachedVal : null,
        clicks: Math.max(0, Number(actualClicks) || 0),
        landing_page_visitors: Math.max(0, Number(actualVisitors) || 0),
        leads: Math.max(0, Number(actualRegistrations) || 0),
        registrations: Math.max(0, Number(actualRegistrations) || 0),
        spend: Math.max(0, Number(actualSpend) || 0),
        attributed_revenue: rev !== null && rev >= 0 ? rev : null,
        reporting_date: actualDate.trim() || 'Day 1',
      });
      setAnalytics(updated);
      notify({
        title: 'Verified Actuals saved',
        description: 'Live performance row persisted separately from simulated forecasts.',
        variant: 'success',
      });
    } catch (err) {
      notify({
        title: 'Failed to save actuals',
        description: err instanceof Error ? err.message : 'Could not save verified actuals.',
        variant: 'error',
      });
    } finally {
      setIsSavingActuals(false);
    }
  };

  const handleIterate = async () => {
    if (!activeRun) return;
    const nextRun = await iterateWorkflow(activeRun.run_id);
    if (nextRun) {
      notify({
        title: 'New strategy iteration created',
        description: `${nextRun.business_name} · Review the refined strategy in Strategy Workflow.`,
        variant: 'success',
      });
      void navigate('/workflow');
    }
  };

  const leftRun = runs.find((r) => r.run_id === compareLeftId) ?? runs[0];
  const rightRun = runs.find((r) => r.run_id === compareRightId) ?? runs[1] ?? runs[0];

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Performance"
        description="Monitor campaign KPIs, record verified actuals, compare campaigns, and trigger closed-loop strategy optimization."
        meta={
          activeRun ? (
            <>
              <span className="font-medium text-text-primary">{activeRun.business_name}</span>
              <span>·</span>
              <span>{activeRun.campaign_duration_days} days</span>
            </>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {runs.length > 0 && (
              <select
                aria-label="Select campaign"
                value={activeRun?.run_id ?? ''}
                onChange={(e) => {
                  if (e.target.value) {
                    void loadRun(e.target.value);
                  }
                }}
                className="h-8 rounded-[4px] border border-deep-blue bg-surface-elevated px-2.5 text-xs text-text-primary focus:border-cobalt focus:outline-none cursor-pointer"
              >
                {runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>
                    {r.business_name} · {r.run_id.slice(0, 10)} ({r.approval_status})
                  </option>
                ))}
              </select>
            )}
            <div className="inline-flex rounded-[4px] border border-[var(--mm-border-strong)] bg-surface p-0.5">
              <button
                type="button"
                onClick={() => setDataStatus('SIMULATED')}
                className={`rounded-[3px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  dataStatus === 'SIMULATED'
                    ? 'bg-cobalt text-[var(--mm-primary-fg)]'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Forecast (Simulated)
              </button>
              <button
                type="button"
                onClick={() => setDataStatus('REAL')}
                className={`rounded-[3px] px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  dataStatus === 'REAL'
                    ? 'bg-cobalt text-[var(--mm-primary-fg)]'
                    : 'text-text-secondary hover:text-text-primary'
                }`}
              >
                Verified Actuals
              </button>
            </div>
            <Link to="/optimization">
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Optimization
              </Button>
            </Link>
          </div>
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No campaign selected</CardTitle>
            <CardDescription>
              Create a campaign brief in Workspace to view performance forecasts and optimization
              guidance.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <Link to="/workspace">
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Create Campaign Brief
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-56" />
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Unable to load performance metrics</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
        </Card>
      ) : displayedAnalytics ? (
        <>
          <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-surface">
            <div className="grid divide-y divide-deep-blue sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
              <div className="p-4">
                <span className="text-xs text-text-secondary">Data Source</span>
                <div className="mt-2">
                  <Badge
                    variant={displayedAnalytics.data_status === 'REAL' ? 'emerald' : 'violet'}
                    size="md"
                  >
                    {displayedAnalytics.data_label}
                  </Badge>
                </div>
              </div>
              <div className="p-4">
                <span className="text-xs text-text-secondary">Reporting Window</span>
                <p className="mt-2 text-sm font-semibold text-text-primary">
                  {displayedAnalytics.reporting_period}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs text-text-secondary">Simulated Daily Rows</span>
                <p className="mt-2 font-mono text-xl font-semibold text-text-primary">
                  {displayedAnalytics.forecast_rows_count}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs text-text-secondary">Verified Live Rows</span>
                <p className="mt-2 font-mono text-xl font-semibold text-emerald">
                  {displayedAnalytics.actual_rows_count}
                </p>
              </div>
            </div>
          </div>

          {displayedAnalytics.reach_overview && (
            <Card>
              <CardHeader>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>Campaign Reach Overview</CardTitle>
                    <CardDescription>
                      {displayedAnalytics.reach_overview.target_audience_label} ·{' '}
                      {displayedAnalytics.reach_overview.status_message}
                    </CardDescription>
                  </div>
                  <Badge
                    variant={
                      displayedAnalytics.reach_overview.data_status === 'REAL'
                        ? 'emerald'
                        : 'warning'
                    }
                    size="md"
                  >
                    {displayedAnalytics.reach_overview.data_label}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-[6px] border border-deep-blue bg-surface-elevated/60 p-4">
                    <span className="text-xs text-text-secondary">Target Audience</span>
                    <p className="mt-1.5 font-mono text-2xl font-semibold text-text-primary">
                      {displayedAnalytics.reach_overview.target_audience_size.toLocaleString(
                        'en-IN',
                      )}
                    </p>
                  </div>
                  <div className="rounded-[6px] border border-deep-blue bg-surface-elevated/60 p-4">
                    <span className="text-xs text-text-secondary">People Reached</span>
                    <p className="mt-1.5 font-mono text-2xl font-semibold text-text-primary">
                      {displayedAnalytics.reach_overview.reach_available &&
                      displayedAnalytics.reach_overview.people_reached !== null
                        ? displayedAnalytics.reach_overview.people_reached.toLocaleString('en-IN')
                        : 'Reach data unavailable'}
                    </p>
                  </div>
                  <div className="rounded-[6px] border border-deep-blue bg-surface-elevated/60 p-4">
                    <span className="text-xs text-text-secondary">Target Reach (%)</span>
                    <p className="mt-1.5 font-mono text-2xl font-semibold text-cobalt">
                      {displayedAnalytics.reach_overview.reach_available &&
                      displayedAnalytics.reach_overview.target_reach_pct !== null
                        ? `${displayedAnalytics.reach_overview.target_reach_pct.toFixed(1)}%`
                        : 'Reach data unavailable'}
                    </p>
                  </div>
                  <div className="rounded-[6px] border border-deep-blue bg-surface-elevated/60 p-4">
                    <span className="text-xs text-text-secondary">Remaining Target Audience</span>
                    <p className="mt-1.5 font-mono text-2xl font-semibold text-text-primary">
                      {displayedAnalytics.reach_overview.reach_available &&
                      displayedAnalytics.reach_overview.remaining_target_audience !== null
                        ? displayedAnalytics.reach_overview.remaining_target_audience.toLocaleString(
                            'en-IN',
                          )
                        : 'Reach data unavailable'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-text-secondary">
                      Target Delivery Progress
                    </span>
                    <span className="font-mono text-text-primary">
                      {displayedAnalytics.reach_overview.reach_available &&
                      displayedAnalytics.reach_overview.target_reach_pct !== null
                        ? `${displayedAnalytics.reach_overview.target_reach_pct.toFixed(1)}% delivered`
                        : 'Reach data unavailable'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-surface-elevated">
                    <div
                      className="h-full rounded-full bg-cobalt transition-all"
                      style={{
                        width: `${
                          displayedAnalytics.reach_overview.reach_available &&
                          displayedAnalytics.reach_overview.target_reach_pct !== null
                            ? Math.min(
                                100,
                                Math.max(2, displayedAnalytics.reach_overview.target_reach_pct),
                              )
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {displayedAnalytics.data_status === 'REAL' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-deep-blue bg-surface-elevated/70 px-4 py-3 text-xs text-text-secondary">
                <div className="flex items-start gap-2.5">
                  <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                  <span>
                    {displayedAnalytics.actual_rows_count === 0
                      ? 'No verified live results recorded yet. Real ad-platform metrics stay separate from simulated forecasts.'
                      : `${displayedAnalytics.actual_rows_count} verified live row(s) recorded from external ad platforms.`}
                  </span>
                </div>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => setShowActualsForm((prev) => !prev)}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                >
                  {showActualsForm ? 'Hide Entry Form' : 'Log Verified Actuals'}
                </Button>
              </div>

              {showActualsForm && (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-base">Record Verified Actuals</CardTitle>
                        <CardDescription>
                          Channel and variant auto-fill from {activeRun.business_name}. Enter real
                          observed ad platform metrics (never fabricated) to calculate verified KPIs
                          and ROAS.
                        </CardDescription>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {simulatedChannelVariants.length > 0 && (
                          <select
                            aria-label="Pre-fill from campaign channel and variant"
                            value={`${actualChannel}::${actualVariant}`}
                            onChange={(e) => {
                              const [ch, vr] = e.target.value.split('::');
                              applyPrefillFromRun(ch, vr, false);
                            }}
                            className="h-8 rounded-[4px] border border-deep-blue bg-surface px-2.5 text-xs text-text-primary"
                          >
                            {simulatedChannelVariants.map((pair) => (
                              <option key={pair.key} value={pair.key}>
                                {pair.channel} · {pair.ad_variant}
                              </option>
                            ))}
                          </select>
                        )}
                        <Button
                          type="button"
                          variant="secondary"
                          size="sm"
                          onClick={() => applyPrefillFromRun(actualChannel, actualVariant, true)}
                          leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                        >
                          Fill from Simulation (Demo)
                        </Button>
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <form
                      onSubmit={(e) => void handleRecordActuals(e)}
                      className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
                    >
                      <Input
                        label="Channel"
                        value={actualChannel}
                        onChange={(e) => updateActualField('channel', e.target.value)}
                        required
                      />
                      <Input
                        label="Ad Variant"
                        value={actualVariant}
                        onChange={(e) => updateActualField('variant', e.target.value)}
                        required
                      />
                      <Input
                        label="Impressions"
                        type="number"
                        min={0}
                        monospace
                        value={actualImpressions}
                        onChange={(e) => updateActualField('impressions', e.target.value)}
                        required
                      />
                      <Input
                        label="People Reached (optional)"
                        type="number"
                        min={0}
                        placeholder="Unique users reached"
                        monospace
                        value={actualPeopleReached}
                        onChange={(e) => updateActualField('peopleReached', e.target.value)}
                      />
                      <Input
                        label="Clicks"
                        type="number"
                        min={0}
                        monospace
                        value={actualClicks}
                        onChange={(e) => updateActualField('clicks', e.target.value)}
                        required
                      />
                      <Input
                        label="Landing Visitors"
                        type="number"
                        min={0}
                        monospace
                        value={actualVisitors}
                        onChange={(e) => updateActualField('visitors', e.target.value)}
                        required
                      />
                      <Input
                        label="Conversions"
                        type="number"
                        min={0}
                        monospace
                        value={actualRegistrations}
                        onChange={(e) => updateActualField('registrations', e.target.value)}
                        required
                      />
                      <Input
                        label="Spend (₹)"
                        type="number"
                        min={0}
                        step="any"
                        monospace
                        value={actualSpend}
                        onChange={(e) => updateActualField('spend', e.target.value)}
                        required
                      />
                      <Input
                        label="Attributed Revenue (₹, optional)"
                        type="number"
                        min={0}
                        step={100}
                        placeholder="Leave blank if unset"
                        monospace
                        value={actualRevenue}
                        onChange={(e) => updateActualField('revenue', e.target.value)}
                      />
                      <Input
                        label="Reporting Day / Date"
                        placeholder="e.g., Day 7 or 2026-12-30"
                        value={actualDate}
                        onChange={(e) => updateActualField('date', e.target.value)}
                      />
                      <div className="sm:col-span-2 lg:col-span-4 flex justify-end pt-1">
                        <Button
                          type="submit"
                          variant="primary"
                          size="sm"
                          isLoading={isSavingActuals}
                          leftIcon={<Plus className="h-3.5 w-3.5" />}
                        >
                          Save Verified Actuals
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              )}
            </>
          )}

          {displayedAnalytics.data_status === 'SIMULATED' && (
            <Suspense fallback={<Skeleton className="h-60" />}>
              <BudgetAndChannelCharts />
            </Suspense>
          )}

          <section className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-text-primary">
              KPI Breakdown ({displayedAnalytics.kpis.length})
            </h2>
            <DataTable
              caption="Separated KPI metrics"
              columns={kpiColumns}
              data={displayedAnalytics.kpis}
              getRowKey={(r) => `${displayedAnalytics.data_status}-${r.kpi_name}`}
              emptyTitle={
                displayedAnalytics.data_status === 'REAL'
                  ? 'No Verified Actuals recorded yet'
                  : 'No forecast metrics available yet'
              }
              emptyDescription={displayedAnalytics.ab_test_assessment}
            />
          </section>

          <Card variant="navy">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <TrendingUp className="h-4 w-4 text-cobalt" aria-hidden="true" />
                  <CardTitle className="text-base">
                    Optimization &amp; Closed-Loop Feedback
                  </CardTitle>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  {activeRun.feedback_to_strategy && (
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={isRunningWorkflow}
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={() => void handleIterate()}
                    >
                      Re-run Strategy with Feedback
                    </Button>
                  )}
                  <Link
                    to="/optimization"
                    className="text-xs font-medium text-cobalt hover:underline"
                  >
                    Open Optimization Center →
                  </Link>
                </div>
              </div>
              <CardDescription>{displayedAnalytics.ab_test_assessment}</CardDescription>
              {activeRun.execution_output?.assumed_conversion_rates &&
                Object.keys(activeRun.execution_output.assumed_conversion_rates).length > 0 && (
                  <p className="mt-1 text-xs text-text-secondary">
                    Assumed variant conversion rates:{' '}
                    {Object.entries(activeRun.execution_output.assumed_conversion_rates)
                      .map(([variant, rate]) => `${variant}: ${(rate * 100).toFixed(2)}%`)
                      .join(' · ')}
                  </p>
                )}
              {displayedAnalytics.data_status === 'SIMULATED' &&
                activeRun.analytics_output?.ab_test_result && (
                  <p className="mt-1 font-mono text-xs text-text-muted">
                    Two-proportion z-test ({activeRun.analytics_output.ab_test_result.evaluated_at}
                    ): {activeRun.analytics_output.ab_test_result.variant_a} (
                    {activeRun.analytics_output.ab_test_result.conversions_a}/
                    {activeRun.analytics_output.ab_test_result.visitors_a},{' '}
                    {(activeRun.analytics_output.ab_test_result.rate_a * 100).toFixed(2)}%) vs{' '}
                    {activeRun.analytics_output.ab_test_result.variant_b} (
                    {activeRun.analytics_output.ab_test_result.conversions_b}/
                    {activeRun.analytics_output.ab_test_result.visitors_b},{' '}
                    {(activeRun.analytics_output.ab_test_result.rate_b * 100).toFixed(2)}%) · lift{' '}
                    {(activeRun.analytics_output.ab_test_result.absolute_lift * 100).toFixed(2)}pp ·
                    p=
                    {activeRun.analytics_output.ab_test_result.p_value !== null
                      ? activeRun.analytics_output.ab_test_result.p_value.toFixed(4)
                      : 'n/a'}
                  </p>
                )}
            </CardHeader>
            {displayedAnalytics.optimization_recommendations.length > 0 && (
              <CardContent>
                <ol className="grid gap-2.5 sm:grid-cols-2">
                  {displayedAnalytics.optimization_recommendations.map((rec, idx) => (
                    <li
                      key={rec}
                      className="flex items-start gap-2.5 rounded-[4px] border border-deep-blue bg-surface px-3.5 py-2.5 text-sm text-text-primary"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-surface-elevated font-mono text-[11px] font-semibold text-cobalt">
                        {idx + 1}
                      </span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ol>
              </CardContent>
            )}
          </Card>
        </>
      ) : null}

      <div className="rounded-[6px] border border-deep-blue bg-surface">
        <button
          type="button"
          onClick={() => setShowDetails((prev) => !prev)}
          aria-expanded={showDetails}
          className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-text-primary hover:bg-surface-elevated/50 cursor-pointer"
        >
          <span>
            Detailed Reach Diagnostic, Campaign Comparison &amp; Brief Integration
            <span className="ml-2 text-xs font-normal text-text-secondary">
              {showDetails ? '(Click to hide)' : '(Optional)'}
            </span>
          </span>
          <ChevronDown
            className={`h-4 w-4 text-text-secondary transition-transform ${showDetails ? 'rotate-180' : ''}`}
            aria-hidden="true"
          />
        </button>

        {showDetails && (
          <div className="flex flex-col gap-5 border-t border-deep-blue p-4">
            {displayedAnalytics && runs.length >= 2 && leftRun && rightRun && (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <CardTitle className="text-base">Compare Campaigns</CardTitle>
                      <CardDescription>
                        Compare saved campaign plans side-by-side across budget, duration, and
                        governance status.
                      </CardDescription>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label="Select first campaign to compare"
                        value={leftRun.run_id}
                        onChange={(e) => setCompareLeftId(e.target.value)}
                        className="h-8 rounded-[4px] border border-deep-blue bg-surface px-2.5 text-xs text-text-primary"
                      >
                        {runs.map((r) => (
                          <option key={`left-${r.run_id}`} value={r.run_id}>
                            {r.business_name} · {r.run_id.slice(0, 10)} (
                            {formatInrCurrency(r.total_budget)})
                          </option>
                        ))}
                      </select>
                      <span className="text-xs text-text-muted">vs</span>
                      <select
                        aria-label="Select second campaign to compare"
                        value={rightRun.run_id}
                        onChange={(e) => setCompareRightId(e.target.value)}
                        className="h-8 rounded-[4px] border border-deep-blue bg-surface px-2.5 text-xs text-text-primary"
                      >
                        {runs.map((r) => (
                          <option key={`right-${r.run_id}`} value={r.run_id}>
                            {r.business_name} · {r.run_id.slice(0, 10)} (
                            {formatInrCurrency(r.total_budget)})
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="overflow-x-auto rounded-[5px] border border-deep-blue">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="border-b border-deep-blue bg-surface-elevated/70">
                        <tr>
                          <th className="px-4 py-2.5 font-semibold uppercase tracking-[0.06em] text-text-secondary">
                            Dimension
                          </th>
                          <th className="px-4 py-2.5 font-semibold text-text-primary">
                            {leftRun.business_name} ({leftRun.run_id.slice(0, 10)})
                          </th>
                          <th className="px-4 py-2.5 font-semibold text-text-primary">
                            {rightRun.business_name} ({rightRun.run_id.slice(0, 10)})
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-deep-blue/75">
                        <tr>
                          <td className="px-4 py-2.5 text-text-muted">Campaign Goal</td>
                          <td className="px-4 py-2.5 text-text-primary">{leftRun.campaign_goal}</td>
                          <td className="px-4 py-2.5 text-text-primary">
                            {rightRun.campaign_goal}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-text-muted">Proposed Budget</td>
                          <td className="px-4 py-2.5 font-mono text-text-primary">
                            {formatInrCurrency(leftRun.total_budget)}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-text-primary">
                            {formatInrCurrency(rightRun.total_budget)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-text-muted">Duration</td>
                          <td className="px-4 py-2.5 font-mono text-text-primary">
                            {leftRun.campaign_duration_days} days
                          </td>
                          <td className="px-4 py-2.5 font-mono text-text-primary">
                            {rightRun.campaign_duration_days} days
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-text-muted">Approval Status</td>
                          <td className="px-4 py-2.5">
                            <Badge variant="neutral">
                              {formatApprovalStatus(leftRun.approval_status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="neutral">
                              {formatApprovalStatus(rightRun.approval_status)}
                            </Badge>
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-text-muted">Workflow Status</td>
                          <td className="px-4 py-2.5">
                            <Badge variant="info">
                              {formatWorkflowStatus(leftRun.workflow_status)}
                            </Badge>
                          </td>
                          <td className="px-4 py-2.5">
                            <Badge variant="info">
                              {formatWorkflowStatus(rightRun.workflow_status)}
                            </Badge>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}

            <ReachDiagnosticPanel activeRun={activeRun} analytics={displayedAnalytics} />

            {briefEvaluation &&
              (!activeRun || briefEvaluation.business_name === activeRun.business_name) && (
                <Card>
                  <CardHeader>
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <CardTitle>
                          Campaign Brief &amp; Business Analysis Integration —{' '}
                          {briefEvaluation.business_name}
                        </CardTitle>
                        <CardDescription>{briefEvaluation.data_distinction_note}</CardDescription>
                      </div>
                      <Badge
                        variant={
                          briefEvaluation.has_actual_performance_data ? 'emerald' : 'warning'
                        }
                      >
                        {briefEvaluation.actual_performance_status}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="grid gap-4 text-xs md:grid-cols-2">
                    <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3.5 space-y-1.5">
                      <strong className="text-text-primary">
                        Campaign Targets (From Brief &amp; Analysis)
                      </strong>
                      <p className="text-text-secondary">
                        Total Budget:{' '}
                        {formatInrCurrency(briefEvaluation.campaign_targets.total_budget)} (
                        {formatInrCurrency(briefEvaluation.campaign_targets.daily_budget)}/day)
                      </p>
                      <p className="text-text-secondary">
                        Target Conversions: {briefEvaluation.campaign_targets.target_conversions} in{' '}
                        {briefEvaluation.campaign_targets.campaign_duration_days} days (
                        {briefEvaluation.campaign_targets.required_daily_conversions.toFixed(2)}
                        /day)
                      </p>
                      {briefEvaluation.campaign_targets.recommended_platforms.length > 0 && (
                        <p className="text-text-secondary">
                          Platforms:{' '}
                          {briefEvaluation.campaign_targets.recommended_platforms.join(', ')}
                        </p>
                      )}
                    </div>
                    <div className="rounded-[5px] border border-amber/35 bg-[var(--mm-amber-soft)] p-3.5 text-[var(--mm-amber-text)]">
                      <strong>Missing Actual Performance Data (Not Invented):</strong>
                      <ul className="mt-1 list-disc pl-4 space-y-0.5">
                        {briefEvaluation.missing_performance_metrics.map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              )}
          </div>
        )}
      </div>
    </div>
  );
}
