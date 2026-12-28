import { ChevronDown, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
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
  Skeleton,
  type DataTableColumn,
} from '@/components/ui';
import { formatInrCurrency } from '@/lib';
import { marketmindApi } from '@/services/api';
import type { ApiFinalMarketingReport, WorkflowRunSummary } from '@/types';

export function ReportsHistoryPage() {
  const { notify } = useToast();
  const { activeRun, runs, loadRun, refreshRuns } = useWorkflow();
  const [reportState, setReportState] = useState<{
    runId: string;
    data: ApiFinalMarketingReport;
  } | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [loadingRunId, setLoadingRunId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');

  useEffect(() => {
    if (!activeRun) return;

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
        if (!controller.signal.aborted) setIsLoadingReport(false);
      }
    }

    void fetchReport();
    return () => controller.abort();
  }, [activeRun]);

  const report = activeRun && reportState?.runId === activeRun.run_id ? reportState.data : null;

  const filteredRuns = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return runs.filter((r) => {
      const matchesStatus = statusFilter === 'ALL' || r.workflow_status === statusFilter;
      const matchesQuery =
        !q ||
        r.run_id.toLowerCase().includes(q) ||
        r.business_name.toLowerCase().includes(q) ||
        r.campaign_goal.toLowerCase().includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [runs, searchQuery, statusFilter]);

  const handleLoadRun = async (runId: string) => {
    setLoadingRunId(runId);
    const loaded = await loadRun(runId);
    setLoadingRunId(null);
    if (loaded) {
      notify({
        title: `Loaded ${runId}`,
        description: `Status: ${loaded.workflow_status} · Campaign: ${loaded.campaign_status}`,
        variant: 'info',
      });
    }
  };

  const handleRefresh = async () => {
    await refreshRuns();
    notify({
      title: 'History refreshed',
      description: 'Synced persisted runs from SQLite.',
      variant: 'info',
    });
  };

  const runColumns: readonly DataTableColumn<WorkflowRunSummary>[] = [
    {
      key: 'run_id',
      header: 'Run ID',
      numeric: true,
      render: (r) => <span className="font-mono font-medium text-text-primary">{r.run_id}</span>,
    },
    { key: 'business', header: 'Business', render: (r) => r.business_name },
    {
      key: 'goal',
      header: 'Campaign Goal',
      render: (r) => (
        <span className="line-clamp-1 max-w-xs text-text-secondary">{r.campaign_goal}</span>
      ),
    },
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
              ? 'teal'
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
              ? 'teal'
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
        title="Reports & History"
        description="Executive campaign intelligence report alongside searchable, filterable run history."
        actions={
          <Button
            variant="secondary"
            size="sm"
            leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            onClick={() => void handleRefresh()}
          >
            Refresh History
          </Button>
        }
      />

      {isLoadingReport ? (
        <Skeleton className="h-48" />
      ) : report ? (
        <Card className="border-t-4 border-t-[#B65338]">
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
                      ? 'lime'
                      : report.brand_guard_status === 'REJECT'
                        ? 'danger'
                        : 'warning'
                  }
                >
                  Brand Guard: {report.brand_guard_status}
                </Badge>
                <Badge variant={report.approval_status === 'APPROVED' ? 'lime' : 'warning'}>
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
              Select a persisted run below or launch a workflow from the Dashboard.
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-text-primary">
            Workflow Run History ({filteredRuns.length} / {runs.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <input
                id="reports-search"
                name="reports-search"
                type="search"
                aria-label="Search workflow runs"
                placeholder="Search run ID, business, goal..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full sm:w-60 rounded-[4px] border border-deep-blue bg-surface pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
              />
            </div>
            <div className="relative inline-flex items-center">
              <select
                id="reports-status-filter"
                name="reports-status-filter"
                aria-label="Filter runs by workflow status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="h-9 appearance-none rounded-[4px] border border-deep-blue bg-surface pl-3 pr-9 text-xs text-text-primary focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 cursor-pointer"
              >
                <option value="ALL">All Statuses</option>
                <option value="COMPLETED">Completed</option>
                <option value="AWAITING_HUMAN_APPROVAL">Awaiting Approval</option>
                <option value="FAILED">Failed</option>
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-secondary"
                aria-hidden="true"
              />
            </div>
          </div>
        </div>

        <DataTable
          caption="Workflow run history"
          columns={runColumns}
          data={filteredRuns}
          getRowKey={(r) => r.run_id}
          emptyTitle="No matching workflow runs"
          emptyDescription="Adjust your search/filter or launch a new workflow from the Dashboard."
        />
      </section>
    </div>
  );
}
