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
import type {
  ApiFinalMarketingReport,
  WorkflowRunDetailResponse,
  WorkflowRunSummary,
} from '@/types';

function buildReportMarkdown(
  report: ApiFinalMarketingReport,
  run?: WorkflowRunDetailResponse | null,
  createdAt?: string,
): string {
  const recs = report.recommendations.map((r, i) => `${i + 1}. ${r}`).join('\n');
  const kpiLines = report.kpis
    .map(
      (k) =>
        `- **${k.kpi_name}:** ${k.value_display} (Target: ${k.target_display}) [${k.data_status}]`,
    )
    .join('\n');
  const channels = (run?.strategy_output?.channel_split ?? [])
    .map((c) => {
      const amt = c.budget_inr ?? (report.total_budget * c.share_pct) / 100;
      return `- **${c.channel}:** ${c.share_pct}% (${formatInrCurrency(amt)}) — ${c.role}`;
    })
    .join('\n');
  return [
    `# MARKETMIND AI — Campaign Executive Report`,
    `**${report.business_name}** · ${report.location} · ${report.campaign_duration_days}-Day Campaign Plan`,
    run
      ? `- **Run ID:** ${run.run_id}${createdAt ? ` | **Date:** ${createdAt.slice(0, 10)}` : ''}`
      : '',
    '',
    `- **Proposed Budget:** ${formatInrCurrency(report.total_budget)}`,
    `- **Brand Guard:** ${formatBrandGuardStatus(report.brand_guard_status)}`,
    `- **Human Approval:** ${formatApprovalStatus(report.approval_status)}`,
    '',
    '## 1. Executive Summary (Forecast – Not Actual Results)',
    report.executive_summary,
    '',
    channels ? `## 5. Channel-wise Budget Allocation (PROPOSED)\n${channels}\n` : '',
    kpiLines ? `## 8. Forecast Performance KPIs (SIMULATED)\n${kpiLines}\n` : '',
    '## 9. AI Optimization Recommendations',
    recs || 'No recommendations recorded.',
    '',
    '## 10. Risks, Limitations & Next Steps',
    'Begin with a controlled campaign test, collect actual advertising metrics, and compare actual performance against the forecast before scaling.',
    '',
    report.disclaimer,
    '',
  ]
    .filter(Boolean)
    .join('\n');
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
  const [actionsOpen, setActionsOpen] = useState(false);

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
    const activeSummary = runs.find((r) => r.run_id === activeRun?.run_id);
    const blob = new Blob([buildReportMarkdown(report, activeRun, activeSummary?.created_at)], {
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
          <div className="relative">
            <Button
              variant="primary"
              size="sm"
              isLoading={isDownloadingPdf}
              rightIcon={
                <ChevronDown
                  className={`h-3.5 w-3.5 transition-transform ${actionsOpen ? 'rotate-180' : ''}`}
                />
              }
              onClick={() => setActionsOpen((prev) => !prev)}
            >
              Export &amp; Actions
            </Button>
            {actionsOpen && (
              <div className="absolute right-0 z-30 mt-1.5 w-48 rounded-[6px] border border-deep-blue bg-surface p-1 shadow-lg">
                {report && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setActionsOpen(false);
                        void handleDownloadPdf();
                      }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left text-xs font-medium text-text-primary hover:bg-surface-elevated cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
                      Download PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionsOpen(false);
                        handleDownloadMarkdown();
                      }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left text-xs font-medium text-text-primary hover:bg-surface-elevated cursor-pointer"
                    >
                      <Download className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                      Export Summary (.md)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setActionsOpen(false);
                        window.print();
                      }}
                      className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left text-xs font-medium text-text-primary hover:bg-surface-elevated cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                      Print Report
                    </button>
                    <div className="my-1 border-t border-deep-blue" />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setActionsOpen(false);
                    void handleRefresh();
                  }}
                  className="flex w-full items-center gap-2 rounded-[4px] px-3 py-2 text-left text-xs font-medium text-text-primary hover:bg-surface-elevated cursor-pointer"
                >
                  <RefreshCw className="h-3.5 w-3.5 text-text-secondary" aria-hidden="true" />
                  Refresh History
                </button>
              </div>
            )}
          </div>
        }
      />

      {isLoadingReport ? (
        <Skeleton className="h-56" />
      ) : report ? (
        (() => {
          const forecastConversionsKpi = report.kpis.find((k) => k.kpi_name === 'Registrations');
          const forecastCplKpi = report.kpis.find(
            (k) => k.kpi_name === 'Cost per Registration (CPL)',
          );
          const personas = activeRun?.customer_output?.personas ?? [];
          const strategy = activeRun?.strategy_output;
          const channels = strategy?.channel_split ?? [];
          const calendarPhases = strategy?.calendar_phases ?? [];
          const variants = activeRun?.content_output?.variants ?? [];
          const actualRows = (activeRun?.actual_rows ?? []).filter((r) => r.data_status === 'REAL');
          const realConversions = actualRows.reduce(
            (sum, r) => sum + Number(r.registrations ?? 0),
            0,
          );
          const realSpend = actualRows.reduce((sum, r) => sum + Number(r.spend ?? 0), 0);
          const realCpl = realConversions > 0 ? realSpend / realConversions : null;
          const activeSummary = runs.find((r) => r.run_id === activeRun?.run_id);
          const reportDate = activeSummary?.created_at
            ? activeSummary.created_at.slice(0, 10)
            : new Date().toISOString().slice(0, 10);
          const priorityAudience = activeRun?.customer_output?.priority_segment;

          return (
            <Card className="border-t-4 border-t-cobalt">
              <CardHeader className="border-b border-deep-blue/70 pb-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-cobalt">
                        MARKETMIND AI
                      </span>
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
                      <Badge variant="warning">Forecast – Not Actual Results</Badge>
                    </div>
                    <CardTitle className="mt-2 text-2xl">Campaign Executive Report</CardTitle>
                    <CardDescription className="mt-1 text-sm">
                      {report.business_name} · {report.location} · {report.campaign_duration_days}
                      -Day Campaign Plan
                    </CardDescription>
                  </div>
                  <div className="text-left sm:text-right text-xs text-text-muted space-y-0.5 font-mono">
                    {activeRun && <p>Run ID: {activeRun.run_id}</p>}
                    <p>Report Date: {reportDate}</p>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex flex-col gap-6 pt-6">
                {/* Campaign Overview (4 KPI cards) + Governance Status */}
                <section className="flex flex-col gap-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-[0.08em] text-text-secondary">
                      Campaign Overview
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="text-text-muted">Governance:</span>
                      <Badge
                        variant={
                          report.brand_guard_status === 'PASS'
                            ? 'emerald'
                            : report.brand_guard_status === 'REJECT'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        Brand Guard: {formatBrandGuardStatus(report.brand_guard_status)}
                      </Badge>
                      <Badge
                        variant={
                          report.approval_status === 'APPROVED'
                            ? 'emerald'
                            : report.approval_status === 'REJECTED'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        Human Approval: {formatApprovalStatus(report.approval_status)}
                      </Badge>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-[6px] border border-deep-blue bg-canvas/55 p-4">
                      <span className="text-xs text-text-secondary">Proposed Budget</span>
                      <p className="mt-1.5 font-mono text-2xl font-semibold text-text-primary">
                        {formatInrCurrency(report.total_budget)}
                      </p>
                    </div>
                    <div className="rounded-[6px] border border-deep-blue bg-canvas/55 p-4">
                      <span className="text-xs text-text-secondary">Campaign Duration</span>
                      <p className="mt-1.5 font-mono text-2xl font-semibold text-text-primary">
                        {report.campaign_duration_days} Days
                      </p>
                    </div>
                    <div className="rounded-[6px] border border-deep-blue bg-canvas/55 p-4">
                      <span className="text-xs text-text-secondary">Forecast Conversions</span>
                      <p className="mt-1.5 font-mono text-2xl font-semibold text-cobalt">
                        {forecastConversionsKpi ? forecastConversionsKpi.value_display : 'Pending'}
                      </p>
                    </div>
                    <div className="rounded-[6px] border border-deep-blue bg-canvas/55 p-4">
                      <span className="text-xs text-text-secondary">Forecast CPL</span>
                      <p className="mt-1.5 font-mono text-2xl font-semibold text-text-primary">
                        {forecastCplKpi ? forecastCplKpi.value_display : 'Pending'}
                      </p>
                    </div>
                  </div>
                </section>

                {/* 1. Executive Summary */}
                <section className="rounded-[6px] border border-deep-blue bg-surface-elevated/45 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                      1. Executive Summary
                    </h4>
                    <Badge variant="warning">FORECAST – NOT ACTUAL RESULTS</Badge>
                  </div>
                  <p className="whitespace-pre-line text-sm leading-relaxed text-text-primary">
                    {report.executive_summary}
                  </p>
                </section>

                {/* 2. Business & Campaign Overview */}
                <section className="space-y-2.5">
                  <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                    2. Business &amp; Campaign Overview
                  </h4>
                  <div className="grid gap-3 rounded-[6px] border border-deep-blue bg-canvas/45 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3">
                    <div>
                      <span className="text-text-muted">Business Name</span>
                      <p className="mt-0.5 font-medium text-text-primary">{report.business_name}</p>
                    </div>
                    <div>
                      <span className="text-text-muted">Location</span>
                      <p className="mt-0.5 font-medium text-text-primary">{report.location}</p>
                    </div>
                    <div>
                      <span className="text-text-muted">Campaign Duration</span>
                      <p className="mt-0.5 font-mono font-medium text-text-primary">
                        {report.campaign_duration_days} days
                      </p>
                    </div>
                    <div>
                      <span className="text-text-muted">Campaign Goal</span>
                      <p className="mt-0.5 font-medium text-text-primary">{report.campaign_goal}</p>
                    </div>
                    <div>
                      <span className="text-text-muted">Proposed Budget</span>
                      <p className="mt-0.5 font-mono font-medium text-text-primary">
                        {formatInrCurrency(report.total_budget)}
                      </p>
                    </div>
                    <div>
                      <span className="text-text-muted">Target Conversions</span>
                      <p className="mt-0.5 font-mono font-medium text-text-primary">
                        {activeRun?.target_registrations
                          ? `${activeRun.target_registrations.toLocaleString('en-IN')} in ${report.campaign_duration_days} days`
                          : `${report.campaign_duration_days} days`}
                      </p>
                    </div>
                  </div>
                </section>

                {/* 3. Target Audience Analysis */}
                <section className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                      3. Target Audience Analysis
                    </h4>
                    <Badge variant="neutral">HYPOTHESIS (AI-ASSISTED)</Badge>
                  </div>
                  {priorityAudience && (
                    <p className="text-xs text-text-secondary">
                      Primary Segment:{' '}
                      <strong className="text-text-primary">{priorityAudience}</strong>
                    </p>
                  )}
                  {personas.length > 0 ? (
                    <div className="grid gap-3 md:grid-cols-2">
                      {personas.map((p) => (
                        <div
                          key={p.persona}
                          className="rounded-[6px] border border-deep-blue bg-canvas/45 p-3.5 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-text-primary">{p.persona}</span>
                            {p.age_range && <span className="text-text-muted">{p.age_range}</span>}
                          </div>
                          <p className="text-text-secondary">{p.profile_and_need}</p>
                          <p className="text-text-muted">
                            Key Driver / Objection: {p.barrier_or_motivation}
                          </p>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted">
                      Audience persona details will appear once Customer Intelligence completes.
                    </p>
                  )}
                </section>

                {/* 4. Marketing Strategy & 5. Channel-wise Budget Allocation */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                      4 &amp; 5. Marketing Strategy &amp; Channel-wise Budget Allocation
                    </h4>
                    <Badge variant="warning">PROPOSED PLAN</Badge>
                  </div>
                  {strategy?.positioning_statement && (
                    <p className="rounded-[5px] border border-deep-blue bg-surface-elevated/45 px-3.5 py-2.5 text-xs text-text-primary">
                      <strong>Positioning:</strong> {strategy.positioning_statement}
                    </p>
                  )}
                  {channels.length > 0 && (
                    <div className="overflow-x-auto rounded-[5px] border border-deep-blue">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="border-b border-deep-blue bg-surface-elevated/70">
                          <tr>
                            <th className="px-3.5 py-2 font-semibold text-text-secondary">
                              Channel
                            </th>
                            <th className="px-3.5 py-2 text-right font-semibold text-text-secondary">
                              Share
                            </th>
                            <th className="px-3.5 py-2 text-right font-semibold text-text-secondary">
                              Allocated Budget
                            </th>
                            <th className="px-3.5 py-2 font-semibold text-text-secondary">
                              Channel Role
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-deep-blue/70">
                          {channels.map((ch) => {
                            const allocated =
                              ch.budget_inr ?? (report.total_budget * ch.share_pct) / 100;
                            return (
                              <tr key={ch.channel}>
                                <td className="px-3.5 py-2 font-medium text-text-primary">
                                  {ch.channel}
                                </td>
                                <td className="px-3.5 py-2 text-right font-mono text-text-primary">
                                  {ch.share_pct.toFixed(0)}%
                                </td>
                                <td className="px-3.5 py-2 text-right font-mono text-text-primary">
                                  {formatInrCurrency(allocated)}
                                </td>
                                <td className="px-3.5 py-2 text-text-secondary">{ch.role}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {calendarPhases.length > 0 && (
                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                      {calendarPhases.map((phase) => (
                        <div
                          key={phase.days}
                          className="rounded-[5px] border border-deep-blue bg-canvas/45 p-3 text-xs"
                        >
                          <span className="font-mono text-[11px] font-semibold text-cobalt">
                            {phase.days}
                          </span>
                          <p className="mt-0.5 font-medium text-text-primary">{phase.focus}</p>
                          <p className="mt-0.5 text-text-secondary">{phase.content}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                {/* 6. Creative Content & A/B Testing Summary */}
                {variants.length > 0 && (
                  <section className="space-y-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                      6. Creative Content &amp; A/B Testing Plan
                    </h4>
                    <div className="grid gap-2.5 md:grid-cols-2">
                      {variants.slice(0, 4).map((v) => (
                        <div
                          key={v.ad_id}
                          className="rounded-[5px] border border-deep-blue bg-canvas/45 p-3 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-cobalt">
                              {v.ad_variant} · {v.channel}
                            </span>
                            <Badge variant="neutral">Var: {v.changed_variable}</Badge>
                          </div>
                          <p className="font-medium text-text-primary">
                            &ldquo;{v.headline}&rdquo;
                          </p>
                          <p className="text-text-secondary">CTA: {v.cta}</p>
                        </div>
                      ))}
                    </div>
                  </section>
                )}

                {/* 7. Brand Guard & Approval Status + 8. Forecast Performance KPIs */}
                <section className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                      7 &amp; 8. Governance &amp; Forecast Performance KPIs
                    </h4>
                    <Badge variant="warning">SIMULATED FORECAST</Badge>
                  </div>
                  {report.kpis.length > 0 ? (
                    <div className="overflow-x-auto rounded-[5px] border border-deep-blue">
                      <table className="w-full border-collapse text-left text-xs">
                        <thead className="border-b border-deep-blue bg-surface-elevated/70">
                          <tr>
                            <th className="px-3.5 py-2 font-semibold text-text-secondary">
                              Metric
                            </th>
                            <th className="px-3.5 py-2 font-semibold text-text-secondary">
                              Forecast Value
                            </th>
                            <th className="px-3.5 py-2 font-semibold text-text-secondary">
                              Target
                            </th>
                            <th className="px-3.5 py-2 font-semibold text-text-secondary">
                              Data Type
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-deep-blue/70">
                          {report.kpis.map((kpi) => (
                            <tr key={kpi.kpi_name}>
                              <td className="px-3.5 py-2 font-medium text-text-primary">
                                {kpi.kpi_name}
                              </td>
                              <td className="px-3.5 py-2 font-mono text-text-primary">
                                {kpi.value_display}
                              </td>
                              <td className="px-3.5 py-2 text-text-secondary">
                                {kpi.target_display}
                              </td>
                              <td className="px-3.5 py-2">
                                <Badge variant={kpi.data_status === 'REAL' ? 'emerald' : 'warning'}>
                                  {kpi.data_status}
                                </Badge>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-xs text-text-muted">
                      Forecast KPIs will populate once Human Approval is granted and the 30-day
                      simulation runs.
                    </p>
                  )}

                  {actualRows.length > 0 && (
                    <div className="rounded-[5px] border border-emerald/40 bg-[var(--mm-emerald-soft)] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <strong className="text-emerald">
                          Forecast vs Verified Actuals ({actualRows.length} live row(s) recorded)
                        </strong>
                        <Badge variant="emerald">VERIFIED ACTUAL</Badge>
                      </div>
                      <p className="mt-1 text-text-primary">
                        Verified Conversions:{' '}
                        <strong>{realConversions.toLocaleString('en-IN')}</strong> (Forecast:{' '}
                        {forecastConversionsKpi?.value_display ?? '—'}) · Verified Spend:{' '}
                        <strong>{formatInrCurrency(realSpend)}</strong> · Verified CPL:{' '}
                        <strong>{realCpl !== null ? formatInrCurrency(realCpl) : '—'}</strong>{' '}
                        (Forecast: {forecastCplKpi?.value_display ?? '—'})
                      </p>
                    </div>
                  )}
                </section>

                {/* 9. AI Optimization Recommendations */}
                {report.recommendations.length > 0 && (
                  <section className="flex flex-col gap-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-[0.07em] text-text-secondary">
                      9. AI Optimization Recommendations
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
                  </section>
                )}

                {/* 10. Risks, Limitations & Next Steps + Disclaimer */}
                <section className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-4 text-xs space-y-1.5">
                  <h4 className="font-semibold uppercase tracking-[0.07em] text-text-secondary">
                    10. Risks, Limitations &amp; Next Steps
                  </h4>
                  <p className="text-text-primary">
                    <strong>Next Step:</strong> Begin with a controlled campaign test, collect
                    actual advertising metrics, and compare actual performance against the forecast
                    before scaling.
                  </p>
                  <p className="text-text-secondary">
                    <strong>Disclaimer:</strong> {report.disclaimer}
                  </p>
                </section>
              </CardContent>
            </Card>
          );
        })()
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
