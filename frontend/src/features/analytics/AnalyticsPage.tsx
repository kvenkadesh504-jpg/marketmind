import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Info, TrendingUp } from 'lucide-react';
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
  Skeleton,
  type DataTableColumn,
} from '@/components/ui';
import { marketmindApi } from '@/services/api';
import type { ApiKpiSummaryItem, WorkflowAnalyticsResponse } from '@/types';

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

export function AnalyticsPage() {
  const { activeRun } = useWorkflow();
  const [dataStatus, setDataStatus] = useState<'SIMULATED' | 'REAL'>('SIMULATED');
  const [analytics, setAnalytics] = useState<WorkflowAnalyticsResponse | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const displayedAnalytics = activeRun && analytics?.run_id === activeRun.run_id ? analytics : null;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Performance"
        description="Monitor campaign KPIs, budget-to-conversion projections, and optimization guidance with strict forecast vs. actual separation."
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
                <span className="text-xs text-text-secondary">Forecast Channels</span>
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

          {displayedAnalytics.data_status === 'REAL' &&
            displayedAnalytics.actual_rows_count === 0 && (
              <div className="flex items-start gap-2.5 rounded-[6px] border border-deep-blue bg-surface-elevated/70 px-4 py-3 text-xs text-text-secondary">
                <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                <span>
                  No verified live ad-platform results are connected yet. MarketMind AI operates in{' '}
                  <strong>simulation-only mode</strong> so estimated forecasts are never mixed with
                  real performance data.
                </span>
              </div>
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
                  <CardTitle className="text-base">Optimization &amp; A/B Guardrails</CardTitle>
                </div>
                <Link
                  to="/optimization"
                  className="text-xs font-medium text-cobalt hover:underline"
                >
                  Open Optimization Center →
                </Link>
              </div>
              <CardDescription>{displayedAnalytics.ab_test_assessment}</CardDescription>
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
    </div>
  );
}
