import { useEffect, useState } from 'react';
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

const kpiColumns: readonly DataTableColumn<ApiKpiSummaryItem>[] = [
  {
    key: 'kpi',
    header: 'KPI',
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
    header: 'Numerator / Denominator',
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
    header: 'Data Status',
    render: (r) => (
      <Badge variant={r.data_status === 'REAL' ? 'emerald' : 'info'}>{r.data_status}</Badge>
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
          setError(err instanceof Error ? err.message : 'Failed to load analytics.');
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
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            Forecast vs. Verified Actuals
          </span>
        }
        title="Analytics & Data Provenance"
        description="Queries GET /api/v1/workflows/{run_id}/analytics with strict separation between Forecast / Estimated Results (SIMULATED) and Verified Actuals (REAL)."
        actions={
          <div className="flex items-center gap-2">
            <Button
              variant={dataStatus === 'SIMULATED' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setDataStatus('SIMULATED')}
            >
              Forecast (SIMULATED)
            </Button>
            <Button
              variant={dataStatus === 'REAL' ? 'primary' : 'outline'}
              size="sm"
              onClick={() => setDataStatus('REAL')}
            >
              Verified Actuals (REAL)
            </Button>
          </div>
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No active workflow run selected</CardTitle>
            <CardDescription>
              Execute or load a workflow run to inspect separated SIMULATED vs. REAL analytics.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : isLoading ? (
        <Skeleton className="h-56" />
      ) : error ? (
        <Card>
          <CardHeader>
            <CardTitle>Analytics request error</CardTitle>
            <CardDescription>{error}</CardDescription>
          </CardHeader>
        </Card>
      ) : displayedAnalytics ? (
        <>
          <div className="grid gap-4 sm:grid-cols-4">
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Data Label</span>
              <div className="mt-2">
                <Badge
                  variant={displayedAnalytics.data_status === 'REAL' ? 'emerald' : 'info'}
                  size="md"
                >
                  {displayedAnalytics.data_label}
                </Badge>
              </div>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Reporting Period</span>
              <p className="mt-2 text-sm font-semibold text-text-primary">
                {displayedAnalytics.reporting_period}
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Forecast Rows (SIMULATED)</span>
              <p className="mt-2 font-mono text-xl font-semibold text-text-primary">
                {displayedAnalytics.forecast_rows_count}
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Actual Rows (REAL)</span>
              <p className="mt-2 font-mono text-xl font-semibold text-emerald">
                {displayedAnalytics.actual_rows_count}
              </p>
            </Card>
          </div>

          <DataTable
            caption="Separated KPI metrics"
            columns={kpiColumns}
            data={displayedAnalytics.kpis}
            getRowKey={(r) => `${displayedAnalytics.data_status}-${r.kpi_name}`}
            emptyTitle={
              displayedAnalytics.data_status === 'REAL'
                ? 'No Verified Actuals recorded yet'
                : 'No Forecast KPIs available yet'
            }
            emptyDescription={displayedAnalytics.ab_test_assessment}
          />

          <Card variant="navy">
            <CardHeader>
              <CardTitle>A/B Testing &amp; Optimization Guardrails</CardTitle>
              <CardDescription>{displayedAnalytics.ab_test_assessment}</CardDescription>
            </CardHeader>
            {displayedAnalytics.optimization_recommendations.length > 0 && (
              <CardContent>
                <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                  {displayedAnalytics.optimization_recommendations.map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              </CardContent>
            )}
          </Card>
        </>
      ) : null}
    </div>
  );
}
