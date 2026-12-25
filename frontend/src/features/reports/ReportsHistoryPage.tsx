import { RefreshCw } from 'lucide-react';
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
import { formatInrCurrency } from '@/lib';
import { marketmindApi } from '@/services/api';
import type { ApiFinalMarketingReport, WorkflowRunSummary } from '@/types';

export function ReportsHistoryPage() {
  const { activeRun, runs, loadRun, refreshRuns } = useWorkflow();
  const [reportState, setReportState] = useState<{
    runId: string;
    data: ApiFinalMarketingReport;
  } | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [loadingRunId, setLoadingRunId] = useState<string | null>(null);

  useEffect(() => {
    if (!activeRun) {
      return;
    }

    const runId = activeRun.run_id;
    const controller = new AbortController();
    async function fetchReport() {
      setIsLoadingReport(true);
      try {
        const res = await marketmindApi.getWorkflowReport(runId, controller.signal);
        setReportState({ runId, data: res });
      } catch {
        if (!controller.signal.aborted && activeRun?.final_report?.business_name) {
          setReportState({
            runId,
            data: activeRun.final_report as ApiFinalMarketingReport,
          });
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingReport(false);
        }
      }
    }

    void fetchReport();
    return () => controller.abort();
  }, [activeRun]);

  const report = activeRun && reportState?.runId === activeRun.run_id ? reportState.data : null;

  const handleLoadRun = async (runId: string) => {
    setLoadingRunId(runId);
    await loadRun(runId);
    setLoadingRunId(null);
  };

  const runColumns: readonly DataTableColumn<WorkflowRunSummary>[] = [
    {
      key: 'run_id',
      header: 'Run ID',
      numeric: true,
      render: (r) => <span className="font-medium text-text-primary">{r.run_id}</span>,
    },
    { key: 'business', header: 'Business', render: (r) => r.business_name },
    {
      key: 'budget',
      header: 'Budget',
      align: 'right',
      numeric: true,
      render: (r) => formatInrCurrency(r.total_budget),
    },
    {
      key: 'approval',
      header: 'Approval',
      render: (r) => (
        <Badge
          variant={
            r.approval_status === 'APPROVED'
              ? 'emerald'
              : r.approval_status === 'REJECTED'
                ? 'danger'
                : 'warning'
          }
        >
          {r.approval_status}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Workflow',
      render: (r) => (
        <Badge
          variant={
            r.workflow_status === 'COMPLETED'
              ? 'emerald'
              : r.workflow_status === 'FAILED'
                ? 'danger'
                : 'warning'
          }
        >
          {r.workflow_status}
        </Badge>
      ),
    },
    {
      key: 'action',
      header: 'Action',
      align: 'right',
      render: (r) => (
        <Button
          size="sm"
          variant={activeRun?.run_id === r.run_id ? 'secondary' : 'outline'}
          isLoading={loadingRunId === r.run_id}
          onClick={() => void handleLoadRun(r.run_id)}
        >
          {activeRun?.run_id === r.run_id ? 'Active' : 'Load Run'}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Campaign Intelligence Report & Run History"
        description="Executive report retrieved from GET /api/v1/workflows/{run_id}/report alongside persisted SQLite workflow runs."
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void refreshRuns()}
          >
            Refresh History
          </Button>
        }
      />

      {isLoadingReport ? (
        <Skeleton className="h-48" />
      ) : report ? (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>{report.business_name} — Campaign Intelligence Report</CardTitle>
                <CardDescription>
                  {report.location} · {report.campaign_duration_days} days ·{' '}
                  {formatInrCurrency(report.total_budget)}
                </CardDescription>
              </div>
              <div className="flex flex-wrap gap-2">
                <Badge variant="violet">{report.data_label}</Badge>
                <Badge
                  variant={
                    report.brand_guard_status === 'PASS'
                      ? 'emerald'
                      : report.brand_guard_status === 'REJECT'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  Brand Guard: {report.brand_guard_status}
                </Badge>
                <Badge variant={report.approval_status === 'APPROVED' ? 'emerald' : 'warning'}>
                  Approval: {report.approval_status}
                </Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-text-primary">{report.executive_summary}</p>
            <div className="rounded-lg border border-deep-blue bg-navy p-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                Optimization Recommendations
              </h4>
              <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-text-primary">
                {report.recommendations.map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ul>
            </div>
            <p className="text-xs text-text-secondary">{report.disclaimer}</p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No report loaded</CardTitle>
            <CardDescription>
              Select a persisted run below or run a new workflow in the Command Center.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-semibold text-text-primary">
          SQLite Persisted Workflow Runs ({runs.length})
        </h2>
        <DataTable
          caption="SQLite workflow run history"
          columns={runColumns}
          data={runs}
          getRowKey={(r) => r.run_id}
          emptyTitle="No workflow runs stored yet"
          emptyDescription="Run the six-agent workflow from the Command Center to persist runs in SQLite."
        />
      </section>
    </div>
  );
}
