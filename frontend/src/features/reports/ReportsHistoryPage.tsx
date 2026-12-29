import { ArrowRight, ChevronDown, Download, Printer, RefreshCw, Search } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
import {
  formatApprovalStatus,
  formatBrandGuardStatus,
  formatInrCurrency,
  formatWorkflowStatus,
} from '@/lib';
import { marketmindApi } from '@/services/api';
import type { ApiFinalMarketingReport, WorkflowRunSummary } from '@/types';

function buildReportMarkdown(report: ApiFinalMarketingReport): string {
  const recs = report.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n');
  return [
    `# ${report.business_name} — Campaign Intelligence Report`,
    '',
    `- **Location:** ${report.location}`,
    `- **Duration:** ${report.campaign_duration_days} days`,
    `- **Proposed Budget:** ${formatInrCurrency(report.total_budget)}`,
    `- **Data Basis:** ${report.data_label}`,
    `- **Brand Guard:** ${formatBrandGuardStatus(report.brand_guard_status)}`,
    `- **Approval Status:** ${formatApprovalStatus(report.approval_status)}`,
    '',
    '## Executive Summary',
    report.executive_summary,
    '',
    '## Recommendations',
    recs || 'No recommendations recorded.',
    '',
    '## Disclosure',
    report.disclaimer,
    '',
  ].join('\n');
}

export function ReportsHistoryPage() {
  const { notify } = useToast();
  const { activeRun, runs, loadRun, refreshRuns } = useWorkflow();
  const [reportState, setReportState] = useState<{
    runId: string;
    data: ApiFinalMarketingReport;
  } | null>(null);
  const [isLoadingReport, setIsLoadingReport] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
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
        title: `Loaded ${loaded.business_name}`,
        description: `Status: ${formatWorkflowStatus(loaded.workflow_status)}`,
        variant: 'info',
      });
    }
  };

  const handleRefresh = async () => {
    await refreshRuns();
    notify({
      title: 'History refreshed',
      description: 'Synced saved campaign runs.',
      variant: 'info',
    });
  };

  const handleDownloadMarkdown = () => {
    if (!report) return;
    const slug = report.business_name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const blob = new Blob([buildReportMarkdown(report)], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slug || 'marketmind'}-campaign-report.md`;
    a.click();
    URL.revokeObjectURL(url);
    notify({
      title: 'Report exported',
      description: 'Downloaded Markdown campaign summary.',
      variant: 'success',
    });
  };

  const handleDownloadPdf = async () => {
    if (!activeRun || !report) return;
    setIsDownloadingPdf(true);
    try {
      const blob = await marketmindApi.downloadWorkflowReportPdf(activeRun.run_id);
      const slug = report.business_name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '');
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${slug || 'marketmind'}-campaign-report.pdf`;
      a.click();
      URL.revokeObjectURL(url);
      notify({
        title: 'PDF downloaded',
        description: 'Saved Campaign Intelligence Report as PDF.',
        variant: 'success',
      });
    } catch (err) {
      notify({
        title: 'PDF export failed',
        description: err instanceof Error ? err.message : 'Unable to download PDF report.',
        variant: 'error',
      });
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const runColumns: readonly DataTableColumn<WorkflowRunSummary>[] = [
    {
      key: 'business',
      header: 'Campaign',
      render: (r) => (
        <div className="min-w-0">
          <p className="font-medium text-text-primary">{r.business_name}</p>
          <p className="line-clamp-1 max-w-sm text-xs text-text-secondary">{r.campaign_goal}</p>
        </div>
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
              ? 'emerald'
              : r.approval_status === 'REJECTED'
                ? 'danger'
                : 'warning'
          }
        >
          {formatApprovalStatus(r.approval_status)}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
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
          {formatWorkflowStatus(r.workflow_status)}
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
          {activeRun?.run_id === r.run_id ? 'Active' : 'Open'}
        </Button>
      ),
    },
  ];

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        title="Reports"
        description="Executive campaign intelligence summaries and searchable history across all saved marketing runs."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {report && (
              <>
                <Button
                  variant="primary"
                  size="sm"
                  isLoading={isDownloadingPdf}
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                  onClick={() => void handleDownloadPdf()}
                >
                  Download PDF
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Download className="h-3.5 w-3.5" />}
                  onClick={handleDownloadMarkdown}
                >
                  Export Summary
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<Printer className="h-3.5 w-3.5" />}
                  onClick={() => window.print()}
                >
                  Print
                </Button>
              </>
            )}
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void handleRefresh()}
            >
              Refresh
            </Button>
          </div>
        }
      />

      {isLoadingReport ? (
        <Skeleton className="h-56" />
      ) : report ? (
        <Card className="border-t-4 border-t-[#B65338]">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <CardTitle className="text-xl">
                  {report.business_name} — Executive Summary
                </CardTitle>
                <CardDescription className="mt-0.5">
                  {report.location} · {report.campaign_duration_days}-day campaign plan
                </CardDescription>
              </div>
              <Badge variant="violet" size="md">
                {report.data_label}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="flex flex-col gap-5">
            {/* Report Key Metrics Strip */}
            <div className="grid gap-3 rounded-[5px] border border-deep-blue bg-canvas/55 p-4 sm:grid-cols-3">
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">
                  Proposed Budget
                </span>
                <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                  {formatInrCurrency(report.total_budget)}
                </p>
              </div>
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">
                  Brand Guard
                </span>
                <div className="mt-1.5">
                  <Badge
                    variant={
                      report.brand_guard_status === 'PASS'
                        ? 'emerald'
                        : report.brand_guard_status === 'REJECT'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {formatBrandGuardStatus(report.brand_guard_status)}
                  </Badge>
                </div>
              </div>
              <div>
                <span className="text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">
                  Approval Status
                </span>
                <div className="mt-1.5">
                  <Badge
                    variant={
                      report.approval_status === 'APPROVED'
                        ? 'emerald'
                        : report.approval_status === 'REJECTED'
                          ? 'danger'
                          : 'warning'
                    }
                  >
                    {formatApprovalStatus(report.approval_status)}
                  </Badge>
                </div>
              </div>
            </div>

            <p className="text-sm leading-relaxed text-text-primary">{report.executive_summary}</p>

            {report.recommendations.length > 0 && (
              <div className="flex flex-col gap-2.5">
                <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                  Key Recommendations
                </h4>
                <ol className="grid gap-2 sm:grid-cols-2">
                  {report.recommendations.map((rec, idx) => (
                    <li
                      key={rec}
                      className="flex items-start gap-2.5 rounded-[4px] border border-deep-blue bg-canvas/45 px-3.5 py-2.5 text-sm text-text-primary"
                    >
                      <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-surface-elevated font-mono text-[11px] font-semibold text-cobalt">
                        {idx + 1}
                      </span>
                      <span>{rec}</span>
                    </li>
                  ))}
                </ol>
              </div>
            )}

            <p className="rounded-[4px] border border-deep-blue bg-surface-elevated/60 px-3.5 py-2.5 text-xs text-text-secondary">
              {report.disclaimer}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No report available yet</CardTitle>
            <CardDescription>
              Select a saved campaign below or create a new campaign brief in Workspace.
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
      )}

      <section className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-display text-lg font-semibold text-text-primary">
            Campaign History ({filteredRuns.length} / {runs.length})
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
              <input
                id="reports-search"
                name="reports-search"
                type="search"
                aria-label="Search campaigns"
                placeholder="Search business or goal..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="h-9 w-full sm:w-60 rounded-[4px] border border-deep-blue bg-surface pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
              />
            </div>
            <div className="relative inline-flex items-center">
              <select
                id="reports-status-filter"
                name="reports-status-filter"
                aria-label="Filter runs by status"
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
          caption="Campaign run history"
          columns={runColumns}
          data={filteredRuns}
          getRowKey={(r) => r.run_id}
          emptyTitle="No matching campaigns"
          emptyDescription="Adjust your search or create a new campaign brief in Workspace."
        />
      </section>
    </div>
  );
}
