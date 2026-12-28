import {
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ClipboardCheck,
  Clock,
  GitBranch,
  PauseCircle,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from 'lucide-react';
import { useMemo, useState } from 'react';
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
  Input,
  Modal,
  type BadgeVariant,
} from '@/components/ui';
import type { ApprovalDecision, WorkflowRunDetailResponse } from '@/types';

type NodeStatus =
  'Pending' | 'Running' | 'Completed' | 'Failed' | 'Waiting for Approval' | 'Rejected';

interface WorkflowNodeDef {
  id: string;
  stageName: string;
  label: string;
  kind: 'AI Agent' | 'Service' | 'Governance' | 'Output';
  description: string;
  getOutput: (run: WorkflowRunDetailResponse) => unknown;
}

const PIPELINE_NODES: readonly WorkflowNodeDef[] = [
  {
    id: 'research',
    stageName: 'Market Research Agent',
    label: '1. Market Research',
    kind: 'AI Agent',
    description: 'Demand scope, search terms, and baseline competitor audit.',
    getOutput: (r) => r.research_output,
  },
  {
    id: 'customer',
    stageName: 'Customer Intelligence Agent',
    label: '2. Customer Intelligence',
    kind: 'AI Agent',
    description: 'Learner personas, objections, and RAG-grounded messaging.',
    getOutput: (r) => r.customer_output,
  },
  {
    id: 'strategy',
    stageName: 'Marketing Strategy Agent',
    label: '3. Marketing Strategy',
    kind: 'AI Agent',
    description: 'Channel mix, budget split, 4-phase calendar, feasibility check.',
    getOutput: (r) => r.strategy_output,
  },
  {
    id: 'content',
    stageName: 'Creative Content Agent',
    label: '4. Content Generation',
    kind: 'AI Agent',
    description: 'Brand-aligned copy & single-variable A/B pairs.',
    getOutput: (r) => r.content_output,
  },
  {
    id: 'planning',
    stageName: 'Campaign Planning Service',
    label: 'Campaign Planning Service',
    kind: 'Service',
    description: 'Deterministic budget, schedule, channel & A/B readiness check.',
    getOutput: (r) => r.campaign_plan_output ?? {},
  },
  {
    id: 'brand_guard',
    stageName: 'Brand Guard Validation',
    label: 'Brand Guard',
    kind: 'Governance',
    description: 'Deterministic prohibited claims, CTA, & A/B integrity gate.',
    getOutput: (r) => r.brand_guard_output,
  },
  {
    id: 'human_approval',
    stageName: 'Human Approval Checkpoint',
    label: 'Human Approval',
    kind: 'Governance',
    description: 'Auditable gate. REJECT cannot be overridden.',
    getOutput: (r) => ({
      approval_status: r.approval_status,
      campaign_status: r.campaign_status,
      workflow_status: r.workflow_status,
    }),
  },
  {
    id: 'execution',
    stageName: 'Campaign Execution Agent',
    label: '5. Campaign Execution',
    kind: 'AI Agent',
    description: 'SIMULATION MODE channel rows & consented form rules.',
    getOutput: (r) => r.execution_output,
  },
  {
    id: 'analytics',
    stageName: 'Analytics & Optimization Agent',
    label: '6. Analytics & Optimization',
    kind: 'AI Agent',
    description: 'CTR, CPC, CVR, CPL, ROAS=None guard, & A/B evaluation.',
    getOutput: (r) => r.analytics_output,
  },
  {
    id: 'report',
    stageName: 'Final Marketing Report',
    label: 'Report & Feedback Loop',
    kind: 'Output',
    description: 'Final executive report & strategy feedback summary.',
    getOutput: (r) => ({
      feedback_to_strategy: r.feedback_to_strategy,
      final_report: r.final_report,
    }),
  },
];

function statusToBadgeVariant(status: NodeStatus): BadgeVariant {
  switch (status) {
    case 'Completed':
      return 'teal';
    case 'Failed':
    case 'Rejected':
      return 'danger';
    case 'Waiting for Approval':
      return 'warning';
    case 'Running':
      return 'violet';
    default:
      return 'neutral';
  }
}

function resolveNodeStatus(
  node: WorkflowNodeDef,
  run: WorkflowRunDetailResponse | null,
): NodeStatus {
  if (!run) return 'Pending';

  const matches = run.execution_trace.filter((e) => e.stage === node.stageName);
  const latest = matches[matches.length - 1];

  if (node.id === 'brand_guard' && run.brand_guard_output?.overall_status === 'REJECT') {
    return 'Rejected';
  }
  if (node.id === 'human_approval') {
    if (run.brand_guard_output?.overall_status === 'REJECT') return 'Rejected';
    if (run.approval_status === 'REJECTED') return 'Rejected';
    if (run.approval_status === 'APPROVED') return 'Completed';
    return 'Waiting for Approval';
  }
  if (latest) {
    if (latest.status === 'FAILED') return 'Failed';
    return 'Completed';
  }
  if (
    node.id === 'planning' &&
    run.campaign_plan_output &&
    Object.keys(run.campaign_plan_output).length > 0
  ) {
    return 'Completed';
  }
  if (
    (node.id === 'execution' || node.id === 'analytics') &&
    run.brand_guard_output?.overall_status === 'REJECT'
  ) {
    return 'Rejected';
  }
  if ((node.id === 'execution' || node.id === 'analytics') && run.approval_status !== 'APPROVED') {
    return 'Waiting for Approval';
  }
  return 'Pending';
}

function renderStageReport(nodeId: string, run: WorkflowRunDetailResponse) {
  switch (nodeId) {
    case 'research': {
      const r = run.research_output;
      const competitors = r.competitors ?? [];
      const hasUnverifiedCompetitors = competitors.some(
        (c) => !c.source_url || c.source_url.includes('pending'),
      );
      return (
        <div className="flex flex-col gap-4">
          {r.summary && <p className="text-sm leading-relaxed text-text-primary">{r.summary}</p>}
          {(r.notes || hasUnverifiedCompetitors || r.data_label === 'Unverified Baseline') && (
            <div className="rounded-[4px] border border-amber/40 bg-[var(--mm-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-amber-text)]">
              <strong>Verification status:</strong>{' '}
              {r.notes ??
                'Competitor insights are unverified baselines and require live citations.'}
            </div>
          )}
          {(r.key_questions_to_validate ?? []).length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                Questions to Validate
              </h4>
              <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                {(r.key_questions_to_validate ?? []).map((q) => (
                  <li key={q}>{q}</li>
                ))}
              </ul>
            </div>
          )}
          {(r.candidate_search_terms ?? []).length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                Candidate Search Terms
              </h4>
              <div className="flex flex-wrap gap-1.5">
                {(r.candidate_search_terms ?? []).map((term) => (
                  <Badge key={term} variant="neutral">
                    {term}
                  </Badge>
                ))}
              </div>
            </div>
          )}
          {competitors.length > 0 ? (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                Competitor Observations ({competitors.length})
              </h4>
              <div className="flex flex-col gap-2">
                {competitors.map((c) => (
                  <div
                    key={c.competitor_name}
                    className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-text-primary">{c.competitor_name}</span>
                      {(!c.source_url || c.source_url.includes('pending')) && (
                        <Badge variant="warning">Unverified</Badge>
                      )}
                    </div>
                    <p className="mt-1 text-text-secondary">
                      Audience: {c.target_audience} · Themes: {c.content_themes}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="rounded-[4px] border border-deep-blue bg-canvas/50 px-3.5 py-2.5 text-xs text-text-secondary">
              No verified competitor records were included for this run.
            </p>
          )}
        </div>
      );
    }

    case 'customer': {
      const c = run.customer_output;
      return (
        <div className="flex flex-col gap-4">
          {c.priority_segment && (
            <p className="text-sm leading-relaxed text-text-primary">{c.priority_segment}</p>
          )}
          {(c.personas ?? []).length > 0 && (
            <div className="grid gap-3 sm:grid-cols-2">
              {(c.personas ?? []).map((p) => (
                <div
                  key={p.persona}
                  className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary">{p.persona}</span>
                    <Badge variant="warning">{p.validation_status}</Badge>
                  </div>
                  <p className="mt-1.5 text-text-secondary">{p.profile_and_need}</p>
                  <p className="mt-1 text-text-muted">{p.message_direction}</p>
                </div>
              ))}
            </div>
          )}
          {(c.objections ?? []).length > 0 && (
            <div>
              <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                Key Objections
              </h4>
              <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                {(c.objections ?? []).map((o) => (
                  <li key={o}>{o}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      );
    }

    case 'strategy': {
      const s = run.strategy_output;
      return (
        <div className="flex flex-col gap-4">
          {s.positioning_statement && (
            <p className="text-sm leading-relaxed text-text-primary">{s.positioning_statement}</p>
          )}
          {s.feasibility_warning && (
            <div className="rounded-[4px] border border-amber/40 bg-[var(--mm-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-amber-text)]">
              {s.feasibility_warning}
            </div>
          )}
          {(s.channel_split ?? []).length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                Channel Allocation
              </h4>
              {(s.channel_split ?? []).map((ch) => (
                <div
                  key={ch.channel}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-deep-blue bg-canvas/55 px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-text-primary">{ch.channel}</p>
                    <p className="text-text-secondary">{ch.role}</p>
                  </div>
                  <span className="font-mono font-medium text-text-primary">
                    ₹{ch.budget_inr.toLocaleString('en-IN')} ({ch.share_pct.toFixed(0)}%)
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    case 'content': {
      const variants = run.content_output.variants ?? [];
      return (
        <div className="flex flex-col gap-3">
          {run.content_output.brand_tone_applied && (
            <p className="text-xs text-text-secondary">
              Tone:{' '}
              <strong className="text-text-primary">{run.content_output.brand_tone_applied}</strong>
            </p>
          )}
          {variants.length === 0 ? (
            <p className="text-sm text-text-secondary">No ad variants generated yet.</p>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {variants.map((v, idx) => (
                <div
                  key={`${v.ab_pair_id}-${v.ad_variant}-${idx}`}
                  className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono font-semibold text-text-primary">
                      {v.ab_pair_id} · Variant {v.ad_variant}
                    </span>
                    <Badge variant="neutral">{v.changed_variable}</Badge>
                  </div>
                  <p className="mt-1.5 text-sm font-medium text-text-primary">{v.headline}</p>
                  <p className="mt-1 text-text-secondary">{v.body_copy}</p>
                  <p className="mt-2 font-medium text-cobalt">CTA: {v.cta}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    case 'planning': {
      const p = run.campaign_plan_output;
      if (!p || !p.status) {
        return (
          <p className="text-sm text-text-secondary">Planning summary unavailable for this run.</p>
        );
      }
      return (
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-text-primary">{p.readiness_note}</p>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Allocated Budget</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                ₹{(p.total_allocated_inr ?? 0).toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Duration</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                {p.schedule_days ?? run.campaign_duration_days} days
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">A/B Pairs</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                {p.ab_pair_count ?? 0}
              </p>
            </div>
          </div>
        </div>
      );
    }

    case 'brand_guard': {
      const g = run.brand_guard_output;
      return (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-3 gap-3 text-xs">
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Passed</span>
              <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                {g.passed_count ?? 0}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Review</span>
              <p className="mt-1 font-mono text-lg font-semibold text-[var(--mm-amber-text)]">
                {g.review_count ?? 0}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Rejected</span>
              <p className="mt-1 font-mono text-lg font-semibold text-[var(--mm-rose-text)]">
                {g.rejected_count ?? 0}
              </p>
            </div>
          </div>
          {(g.checks ?? []).map((chk, idx) => (
            <div
              key={`${chk.ad_variant}-${idx}`}
              className="flex flex-wrap items-start justify-between gap-2 rounded-[4px] border border-deep-blue bg-canvas/55 px-3.5 py-2.5 text-xs"
            >
              <div className="min-w-0 flex-1">
                <span className="font-mono font-semibold text-text-primary">{chk.ad_variant}</span>
                <p className="mt-0.5 text-text-secondary">{chk.reasons.join(' ')}</p>
              </div>
              <Badge
                variant={
                  chk.decision === 'PASS'
                    ? 'emerald'
                    : chk.decision === 'REJECT'
                      ? 'danger'
                      : 'warning'
                }
              >
                {chk.decision}
              </Badge>
            </div>
          ))}
        </div>
      );
    }

    case 'human_approval':
      return (
        <div className="grid gap-3 sm:grid-cols-3 text-xs">
          <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
            <span className="text-text-muted">Approval Decision</span>
            <p className="mt-1 font-semibold text-text-primary">{run.approval_status}</p>
          </div>
          <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
            <span className="text-text-muted">Campaign Status</span>
            <p className="mt-1 font-semibold text-text-primary">{run.campaign_status}</p>
          </div>
          <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
            <span className="text-text-muted">Workflow Status</span>
            <p className="mt-1 font-semibold text-text-primary">{run.workflow_status}</p>
          </div>
        </div>
      );

    case 'execution': {
      const rows = run.execution_output.simulated_rows ?? [];
      if (rows.length === 0) {
        return (
          <p className="text-sm text-text-secondary">
            Simulation has not run yet. Approve the workflow to generate forecast channel rows.
          </p>
        );
      }
      return (
        <div className="flex flex-col gap-2">
          {rows.map((row) => (
            <div
              key={`${row.channel}-${row.ad_variant}`}
              className="flex flex-wrap items-center justify-between gap-2 rounded-[4px] border border-deep-blue bg-canvas/55 px-3.5 py-2.5 text-xs"
            >
              <span className="font-semibold text-text-primary">
                {row.channel} · {row.ad_variant}
              </span>
              <span className="font-mono text-text-secondary">
                {row.impressions.toLocaleString('en-IN')} impr ·{' '}
                {row.clicks.toLocaleString('en-IN')} clicks ·{' '}
                {row.registrations.toLocaleString('en-IN')} conv · ₹
                {row.spend.toLocaleString('en-IN')}
              </span>
            </div>
          ))}
        </div>
      );
    }

    case 'analytics': {
      const a = run.analytics_output;
      const kpis = a.kpis ?? [];
      return (
        <div className="flex flex-col gap-3">
          {kpis.length > 0 && (
            <div className="grid gap-2.5 sm:grid-cols-3 text-xs">
              {kpis.map((k) => (
                <div
                  key={k.kpi_name}
                  className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3"
                >
                  <span className="text-text-muted">{k.kpi_name}</span>
                  <p className="mt-1 font-mono text-base font-semibold text-text-primary">
                    {k.value_display}
                  </p>
                </div>
              ))}
            </div>
          )}
          {a.ab_test_assessment && (
            <p className="text-xs leading-relaxed text-text-secondary">{a.ab_test_assessment}</p>
          )}
        </div>
      );
    }

    default: {
      const rep = run.final_report;
      return (
        <div className="flex flex-col gap-3">
          {rep.executive_summary && (
            <p className="text-sm leading-relaxed text-text-primary">{rep.executive_summary}</p>
          )}
          {run.feedback_to_strategy && (
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3 text-xs text-text-secondary">
              <strong className="text-text-primary">Feedback to Strategy:</strong>{' '}
              {run.feedback_to_strategy}
            </div>
          )}
          {(rep.recommendations ?? []).length > 0 && (
            <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
              {(rep.recommendations ?? []).map((rec) => (
                <li key={rec}>{rec}</li>
              ))}
            </ul>
          )}
        </div>
      );
    }
  }
}

export function WorkflowPage() {
  const { notify } = useToast();
  const { activeRun, runs, loadRun, isSubmittingApproval, submitApproval } = useWorkflow();
  const [selectedId, setSelectedId] = useState<string>('research');
  const [note, setNote] = useState('');
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);

  const selectedNode = useMemo<WorkflowNodeDef>(
    () => PIPELINE_NODES.find((n) => n.id === selectedId) ?? PIPELINE_NODES[0]!,
    [selectedId],
  );

  const selectedTrace = useMemo(() => {
    if (!activeRun) return undefined;
    const matches = activeRun.execution_trace.filter((e) => e.stage === selectedNode.stageName);
    return matches[matches.length - 1];
  }, [activeRun, selectedNode]);

  const handleApproval = async (decision: ApprovalDecision) => {
    if (!activeRun) return;
    const updated = await submitApproval(activeRun.run_id, decision, note);
    setNote('');
    setConfirmRejectOpen(false);
    if (updated) {
      notify({
        title: `Approval updated: ${decision}`,
        description: `Campaign status: ${updated.campaign_status}`,
        variant:
          updated.brand_guard_output?.overall_status === 'REJECT'
            ? 'error'
            : decision === 'APPROVED'
              ? 'success'
              : 'warning',
      });
    }
  };

  const guardRejected = activeRun?.brand_guard_output?.overall_status === 'REJECT';

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Interactive Agent Workflow"
        description="Inspect each stage, execution timing, and structured output from the active run."
        badge={
          activeRun ? (
            <Badge
              variant={
                activeRun.workflow_status === 'COMPLETED'
                  ? 'lime'
                  : activeRun.workflow_status === 'FAILED'
                    ? 'danger'
                    : 'warning'
              }
              size="md"
            >
              {activeRun.workflow_status}
            </Badge>
          ) : (
            <Badge variant="neutral" size="md">
              No Active Run
            </Badge>
          )
        }
        actions={
          runs.length > 0 && (
            <div className="relative inline-flex items-center">
              <select
                id="workflow-run-select"
                name="workflow-run-select"
                aria-label="Switch workflow run"
                value={activeRun?.run_id ?? ''}
                onChange={(e) => {
                  if (e.target.value) void loadRun(e.target.value);
                }}
                className="h-9 appearance-none rounded-[4px] border border-[var(--mm-border-strong)] bg-surface pl-3 pr-9 font-mono text-xs text-text-primary focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 cursor-pointer"
              >
                {runs.map((r) => (
                  <option key={r.run_id} value={r.run_id}>
                    {r.run_id} · {r.workflow_status}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-secondary"
                aria-hidden="true"
              />
            </div>
          )
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No workflow run selected</CardTitle>
            <CardDescription>
              Start a campaign workflow from the Dashboard or AI Marketing Workspace to inspect live
              LangGraph node states, timings, and structured outputs.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <Card padding="md">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                <GitBranch className="h-4 w-4 text-cobalt" aria-hidden="true" />
                <span>Orchestration Pipeline ({PIPELINE_NODES.length} Stages)</span>
              </div>
              <div className="flex flex-wrap gap-2 text-xs">
                <Badge variant="violet">6 AI Agents</Badge>
                <Badge variant="info">1 Planning Service</Badge>
                <Badge variant="warning">2 Governance Gates</Badge>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {PIPELINE_NODES.map((node, index) => {
                const status = resolveNodeStatus(node, activeRun);
                const matches = activeRun.execution_trace.filter((e) => e.stage === node.stageName);
                const latest = matches[matches.length - 1];
                const isSelected = node.id === selectedNode.id;

                return (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedId(node.id)}
                    className={`flex flex-col justify-between gap-2 rounded-[5px] border p-3.5 text-left transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? 'border-[#202124] bg-[#202124] text-[#F5F0E7]'
                        : 'border-deep-blue bg-canvas/55 hover:border-lilac hover:bg-surface-elevated/65'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant={
                          isSelected
                            ? 'lime'
                            : node.kind === 'AI Agent'
                              ? 'violet'
                              : node.kind === 'Service'
                                ? 'info'
                                : node.kind === 'Governance'
                                  ? 'warning'
                                  : 'neutral'
                        }
                      >
                        {node.kind}
                      </Badge>
                      {index < PIPELINE_NODES.length - 1 && (
                        <ArrowRight
                          className={`h-3.5 w-3.5 ${isSelected ? 'text-[#D98B68]' : 'text-text-muted'}`}
                          aria-hidden="true"
                        />
                      )}
                    </div>
                    <div>
                      <p
                        className={`text-sm font-semibold ${isSelected ? 'text-[#F5F0E7]' : 'text-text-primary'}`}
                      >
                        {node.label}
                      </p>
                      <p
                        className={`mt-0.5 text-xs line-clamp-2 ${isSelected ? 'text-[#D8D1C7]' : 'text-text-secondary'}`}
                      >
                        {node.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                      <Badge variant={isSelected ? 'violet' : statusToBadgeVariant(status)}>
                        {status}
                      </Badge>
                      {typeof latest?.duration_ms === 'number' && (
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[11px] ${isSelected ? 'text-[#D98B68]' : 'text-text-muted'}`}
                        >
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          {latest.duration_ms.toFixed(1)} ms
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{selectedNode.label}</CardTitle>
                <CardDescription>{selectedNode.description}</CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {selectedTrace?.detail && (
                  <div className="rounded-[4px] border border-amber/40 bg-[var(--mm-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-amber-text)]">
                    <strong>Audit Detail:</strong> {selectedTrace.detail}
                  </div>
                )}

                {renderStageReport(selectedNode.id, activeRun)}

                <details className="rounded-[4px] border border-deep-blue bg-canvas/40">
                  <summary className="cursor-pointer px-3.5 py-2 text-xs font-medium text-text-muted hover:text-text-primary">
                    Technical details &amp; raw output
                  </summary>
                  <div className="border-t border-deep-blue p-3">
                    {selectedTrace && (
                      <div className="mb-2.5 flex flex-wrap gap-4 text-[11px] text-text-secondary">
                        <span>
                          Stage:{' '}
                          <strong className="text-text-primary">{selectedTrace.stage}</strong>
                        </span>
                        <span>
                          UTC:{' '}
                          <strong className="font-mono text-text-primary">
                            {selectedTrace.timestamp}
                          </strong>
                        </span>
                        {typeof selectedTrace.duration_ms === 'number' && (
                          <span>
                            Duration:{' '}
                            <strong className="font-mono text-cobalt">
                              {selectedTrace.duration_ms.toFixed(2)} ms
                            </strong>
                          </span>
                        )}
                      </div>
                    )}
                    <pre className="max-h-80 overflow-auto rounded-[4px] border border-deep-blue bg-surface p-3 font-mono text-xs text-text-primary">
                      {JSON.stringify(selectedNode.getOutput(activeRun), null, 2)}
                    </pre>
                  </div>
                </details>
              </CardContent>
            </Card>

            <Card variant="navy">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-cobalt" aria-hidden="true" />
                  <CardTitle className="text-base">Approval &amp; Governance</CardTitle>
                </div>
                <CardDescription>
                  Controls downstream Campaign Execution &amp; Analytics.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between rounded-[4px] border border-deep-blue bg-surface px-3 py-2">
                    <span className="text-text-secondary">Brand Guard</span>
                    <Badge
                      variant={
                        activeRun.brand_guard_output?.overall_status === 'PASS'
                          ? 'teal'
                          : guardRejected
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {activeRun.brand_guard_output?.overall_status ?? 'PENDING'}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-[4px] border border-deep-blue bg-surface px-3 py-2">
                    <span className="text-text-secondary">Human Approval</span>
                    <Badge
                      variant={
                        activeRun.approval_status === 'APPROVED'
                          ? 'teal'
                          : activeRun.approval_status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {activeRun.approval_status}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-[4px] border border-deep-blue bg-surface px-3 py-2">
                    <span className="text-text-secondary">Campaign Status</span>
                    <span className="font-mono text-text-primary">{activeRun.campaign_status}</span>
                  </div>
                </div>

                {guardRejected ? (
                  <div className="flex items-start gap-2 rounded-lg border border-rose/40 bg-[var(--mm-rose-soft)] p-3 text-xs text-[var(--mm-rose-text)]">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Brand Guard REJECT is non-overridable. Execution and Analytics remain blocked
                      until prohibited content is fixed and revalidated.
                    </span>
                  </div>
                ) : activeRun.approval_status !== 'APPROVED' ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber/40 bg-[var(--mm-amber-soft)] p-3 text-xs text-[var(--mm-amber-text)]">
                    <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Waiting for explicit human approval before simulation runs.</span>
                  </div>
                ) : null}

                <Input
                  label="Reviewer note"
                  placeholder="Optional audit note"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <div className="flex flex-col gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={isSubmittingApproval}
                    leftIcon={<CheckCircle2 className="h-4 w-4" />}
                    onClick={() => void handleApproval('APPROVED')}
                  >
                    Approve &amp; Resume
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    isLoading={isSubmittingApproval}
                    leftIcon={<RotateCcw className="h-4 w-4" />}
                    onClick={() => void handleApproval('REVISION_REQUESTED')}
                  >
                    Request Revision
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    isLoading={isSubmittingApproval}
                    leftIcon={<XCircle className="h-4 w-4" />}
                    onClick={() => setConfirmRejectOpen(true)}
                  >
                    Reject
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
          <Modal
            open={confirmRejectOpen}
            title="Reject Campaign Execution?"
            description="Downstream Campaign Execution and Analytics will remain paused/skipped and logged in the approval audit trail."
            onClose={() => setConfirmRejectOpen(false)}
            footer={
              <>
                <Button variant="secondary" size="sm" onClick={() => setConfirmRejectOpen(false)}>
                  Cancel
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  isLoading={isSubmittingApproval}
                  onClick={() => void handleApproval('REJECTED')}
                >
                  Confirm Reject
                </Button>
              </>
            }
          >
            <p className="text-sm text-text-secondary">
              Run <strong className="font-mono text-text-primary">{activeRun.run_id}</strong> will
              be set to <strong className="font-mono text-text-primary">PAUSED_REJECTED</strong>.
            </p>
          </Modal>
        </>
      )}
    </div>
  );
}
