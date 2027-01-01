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
  Input,
  Modal,
  type BadgeVariant,
} from '@/components/ui';
import {
  formatApprovalStatus,
  formatBrandGuardStatus,
  formatCampaignStatus,
  formatWorkflowStatus,
} from '@/lib';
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
    id: 'business_analysis',
    stageName: 'Business Analysis',
    label: '0. Business Analysis',
    kind: 'AI Agent',
    description: '8-section business, audience, problem, budget & initial strategy analysis.',
    getOutput: (r) => r.business_analysis ?? {},
  },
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
    description:
      'Customer personas, shopping preferences, purchase objections, and RAG-grounded messaging.',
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

function formatAuditDetail(detail: string): string {
  if (!detail.includes('review_override_acknowledged=')) {
    return detail;
  }
  const hasOverride = detail.includes('review_override_acknowledged=True');
  const noteMatch = detail.match(/note=([^;]*)/);
  const reasonsMatch = detail.match(/reasons=([^;]*)/);
  const note = noteMatch?.[1]?.trim();
  const reasons = reasonsMatch?.[1]?.trim();
  const prefix = hasOverride ? 'Reviewer approved with warnings' : 'Reviewer decision recorded';
  const parts = [prefix];
  if (note) parts.push(`Note: ${note}`);
  if (reasons) parts.push(`Warnings: ${reasons}`);
  return parts.join(' · ');
}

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
  const guardRejected = run.brand_guard_output?.overall_status === 'REJECT';
  const approvalRejected = run.approval_status === 'REJECTED';

  if (latest?.status === 'FAILED') {
    return 'Failed';
  }

  if (node.id === 'business_analysis') {
    return run.business_analysis ? 'Completed' : 'Pending';
  }

  if (node.id === 'brand_guard') {
    if (guardRejected) return 'Rejected';
    if (latest) return 'Completed';
    return 'Pending';
  }

  if (node.id === 'human_approval') {
    if (guardRejected || approvalRejected) return 'Rejected';
    if (run.approval_status === 'APPROVED') return 'Completed';
    return 'Waiting for Approval';
  }

  if (node.id === 'execution' || node.id === 'analytics' || node.id === 'report') {
    if (guardRejected || approvalRejected) return 'Rejected';
    if (run.workflow_status === 'FAILED' && !latest && node.id !== 'report') return 'Pending';
    if (run.approval_status !== 'APPROVED') return 'Waiting for Approval';
    if (node.id === 'execution') {
      const hasSim = (run.execution_output?.simulated_rows?.length ?? 0) > 0;
      return latest && hasSim ? 'Completed' : 'Pending';
    }
    if (node.id === 'analytics') {
      const hasKpis = (run.analytics_output?.kpis?.length ?? 0) > 0;
      return latest && hasKpis ? 'Completed' : 'Pending';
    }
    // Stage 10 (Final Executive Report) is only Completed after execution & analytics finish.
    const execMatches = run.execution_trace.filter((e) => e.stage === 'Campaign Execution Agent');
    const analyticsMatches = run.execution_trace.filter(
      (e) => e.stage === 'Analytics & Optimization Agent',
    );
    const execTrace = execMatches[execMatches.length - 1];
    const analyticsTrace = analyticsMatches[analyticsMatches.length - 1];
    if (execTrace?.status === 'FAILED' || analyticsTrace?.status === 'FAILED') {
      return 'Failed';
    }
    const execDone = Boolean(execTrace) && (run.execution_output?.simulated_rows?.length ?? 0) > 0;
    const analyticsDone = Boolean(analyticsTrace) && (run.analytics_output?.kpis?.length ?? 0) > 0;
    return latest && execDone && analyticsDone ? 'Completed' : 'Waiting for Approval';
  }

  if (latest) {
    return 'Completed';
  }
  if (
    node.id === 'planning' &&
    run.campaign_plan_output &&
    Object.keys(run.campaign_plan_output).length > 0
  ) {
    return 'Completed';
  }
  return 'Pending';
}

function getStageDisplayMeta(
  node: WorkflowNodeDef,
  run: WorkflowRunDetailResponse | null,
): { label: string; description: string } {
  if (node.id === 'report' && run && run.approval_status !== 'APPROVED') {
    return {
      label: 'Pre-Approval Strategy Summary',
      description:
        'Pre-approval strategy brief. Final executive analytics report completes after approval, simulation, and analytics.',
    };
  }
  return { label: node.label, description: node.description };
}

function renderStageReport(nodeId: string, run: WorkflowRunDetailResponse) {
  switch (nodeId) {
    case 'research': {
      const r = run.research_output;
      const competitors = r.competitors ?? [];
      const hasUnverifiedCompetitors = competitors.some(
        (c) => !c.source_url || c.source_url.includes('pending'),
      );
      const isBaseline =
        r.data_label === 'Unverified Baseline' ||
        r.data_label === 'Sample Business Profile' ||
        hasUnverifiedCompetitors;
      return (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Badge variant={isBaseline ? 'warning' : 'emerald'} size="md">
              {isBaseline ? 'Unverified / Sample Baseline' : 'Verified Research'}
            </Badge>
            <span className="text-xs text-text-muted">
              {competitors.length} competitor record(s)
            </span>
          </div>
          {r.summary && <p className="text-sm leading-relaxed text-text-primary">{r.summary}</p>}
          {(r.notes || isBaseline) && (
            <div className="rounded-[4px] border border-amber/40 bg-[var(--mm-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-amber-text)]">
              <strong>Research verification notice:</strong>{' '}
              {r.notes ??
                'Competitor records are unverified baselines or sample placeholders, not verified live market research.'}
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
                  className="flex flex-col gap-2 rounded-[4px] border border-deep-blue bg-canvas/55 p-3.5 text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary">
                      {p.persona} {p.age_range ? `(${p.age_range})` : ''}
                    </span>
                    <Badge variant={p.validation_status === 'VALIDATED' ? 'emerald' : 'warning'}>
                      {p.validation_status}
                    </Badge>
                  </div>
                  <div>
                    <span className="font-medium text-text-muted">Needs &amp; preferences:</span>
                    <p className="mt-0.5 text-text-secondary">{p.profile_and_need}</p>
                  </div>
                  {p.barrier_or_motivation && (
                    <div>
                      <span className="font-medium text-text-muted">Objection / driver:</span>
                      <p className="mt-0.5 text-text-secondary">{p.barrier_or_motivation}</p>
                    </div>
                  )}
                  <div>
                    <span className="font-medium text-text-muted">Recommended messaging:</span>
                    <p className="mt-0.5 text-text-primary">{p.message_direction}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {(c.objections ?? []).length > 0 && (
              <div>
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  Purchase Objections
                </h4>
                <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                  {(c.objections ?? []).map((o) => (
                    <li key={o}>{o}</li>
                  ))}
                </ul>
              </div>
            )}
            {(c.messaging_guidelines ?? []).length > 0 && (
              <div>
                <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  Messaging Recommendations
                </h4>
                <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                  {(c.messaging_guidelines ?? []).map((g) => (
                    <li key={g}>{g}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>
      );
    }

    case 'strategy': {
      const s = run.strategy_output;
      const allocatedTotal = (s.channel_split ?? []).reduce(
        (sum, ch) => sum + (ch.budget_inr ?? 0),
        0,
      );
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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                  Channel Budget Allocation
                </h4>
                <div className="flex items-center gap-2">
                  <Badge variant="violet">PROPOSED</Badge>
                  <span className="font-mono text-xs text-text-muted">
                    Total: ₹{allocatedTotal.toLocaleString('en-IN')} / ₹
                    {run.total_budget.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>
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
          {(s.calendar_phases ?? []).length > 0 && (
            <div className="flex flex-col gap-2">
              <h4 className="text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                Campaign Calendar ({s.calendar_phases?.length} Phases)
              </h4>
              <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
                {(s.calendar_phases ?? []).map((ph) => (
                  <div
                    key={`${ph.days}-${ph.focus}`}
                    className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3 text-xs"
                  >
                    <span className="font-mono text-[11px] font-semibold text-cobalt">
                      {ph.days}
                    </span>
                    <p className="mt-1 font-semibold text-text-primary">{ph.focus}</p>
                    <p className="mt-0.5 text-text-secondary">{ph.content}</p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      );
    }

    case 'content': {
      const variants = run.content_output.variants ?? [];
      const pairIds = Array.from(new Set(variants.map((v) => v.ab_pair_id).filter(Boolean)));
      return (
        <div className="flex flex-col gap-4">
          {run.content_output.brand_tone_applied && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-text-secondary">
              <span>
                Tone:{' '}
                <strong className="text-text-primary">
                  {run.content_output.brand_tone_applied}
                </strong>
              </span>
              {run.content_output.ab_test_rule_note && (
                <span className="text-text-muted">{run.content_output.ab_test_rule_note}</span>
              )}
            </div>
          )}
          {variants.length === 0 ? (
            <p className="text-sm text-text-secondary">No ad variants generated yet.</p>
          ) : (
            <div className="flex flex-col gap-4">
              {pairIds.map((pairId, pairIdx) => {
                const members = variants.filter((v) => v.ab_pair_id === pairId);
                return (
                  <div key={pairId} className="flex flex-col gap-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
                        Pair {String(pairIdx + 1).padStart(2, '0')} ({pairId})
                      </span>
                      {members[0]?.changed_variable && (
                        <Badge variant="neutral">
                          Single variable: {members[0].changed_variable}
                        </Badge>
                      )}
                    </div>
                    <div className="grid gap-3 sm:grid-cols-2">
                      {members.map((v, idx) => (
                        <div
                          key={`${v.ab_pair_id}-${v.ad_variant}-${idx}`}
                          className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3.5 text-xs"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono font-semibold text-text-primary">
                              Variant {v.ad_variant}
                            </span>
                            <span className="text-text-muted">{v.channel}</span>
                          </div>
                          <p className="mt-1.5 text-sm font-medium text-text-primary">
                            {v.headline}
                          </p>
                          <p className="mt-1 text-text-secondary">{v.body_copy}</p>
                          <p className="mt-2 font-medium text-cobalt">CTA: {v.cta}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })}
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
      const totalBudget = p.proposed_budget_inr ?? run.total_budget;
      const allocatedBudget = p.total_allocated_inr ?? 0;
      const remainingBudget = Math.round((totalBudget - allocatedBudget) * 100) / 100;
      return (
        <div className="flex flex-col gap-3 text-sm">
          <p className="text-text-primary">{p.readiness_note}</p>
          <div className="grid gap-3 sm:grid-cols-3 text-xs">
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Total Budget</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                ₹{totalBudget.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Allocated Budget</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                ₹{allocatedBudget.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Remaining / Delta</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                ₹{remainingBudget.toLocaleString('en-IN')}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Budget Validation</span>
              <p className="mt-1 font-semibold text-text-primary">
                {p.budget_valid ? 'Valid' : 'Needs Review'}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Channel Readiness</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                {p.channel_count ?? 0} channel(s) · {p.schedule_days ?? run.campaign_duration_days}d
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">A/B Readiness</span>
              <p className="mt-1 font-mono font-semibold text-text-primary">
                {p.ab_pair_count ?? 0} pair(s) / {p.variant_count ?? 0} variants
              </p>
            </div>
          </div>
          <p className="rounded-[4px] border border-deep-blue bg-canvas/45 px-3.5 py-2 text-xs text-text-muted">
            Deterministic planning validation only — not Human Approval or live campaign execution.
          </p>
        </div>
      );
    }

    case 'brand_guard': {
      const g = run.brand_guard_output;
      const overall = g.overall_status ?? 'REVIEW';
      const overallVariant: BadgeVariant =
        overall === 'PASS' ? 'emerald' : overall === 'REJECT' ? 'danger' : 'warning';
      const explanation =
        overall === 'PASS'
          ? 'All creative variants passed deterministic claim, CTA, tone, and A/B integrity checks.'
          : overall === 'REJECT'
            ? 'Hard block: Prohibited or unsubstantiated claims were detected. Execution cannot proceed and Human Approval cannot override REJECT.'
            : 'Review required: One or more variants need explicit human acknowledgment before simulation can proceed.';

      return (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-start justify-between gap-2 rounded-[4px] border border-deep-blue bg-canvas/55 px-3.5 py-3 text-xs">
            <div className="min-w-0 flex-1">
              <p className="font-semibold text-text-primary">Brand Guard Result: {overall}</p>
              <p className="mt-1 text-text-secondary">{explanation}</p>
            </div>
            <Badge variant={overallVariant} size="md">
              {overall}
            </Badge>
          </div>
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

    case 'human_approval': {
      const approvalHistory = run.execution_trace.filter((e) =>
        e.stage.toLowerCase().includes('human approval'),
      );
      const guardRejected = run.brand_guard_output?.overall_status === 'REJECT';
      return (
        <div className="flex flex-col gap-4 text-xs">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Approval Status</span>
              <p className="mt-1 font-semibold text-text-primary">
                {formatApprovalStatus(run.approval_status)} ({run.approval_status})
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Campaign Status</span>
              <p className="mt-1 font-semibold text-text-primary">
                {formatCampaignStatus(run.campaign_status)}
              </p>
            </div>
            <div className="rounded-[4px] border border-deep-blue bg-canvas/55 p-3">
              <span className="text-text-muted">Workflow Status</span>
              <p className="mt-1 font-semibold text-text-primary">
                {formatWorkflowStatus(run.workflow_status)}
              </p>
            </div>
          </div>

          {guardRejected && (
            <div className="rounded-[4px] border border-rose/40 bg-[var(--mm-rose-soft)] px-3.5 py-2.5 text-[var(--mm-rose-text)]">
              <strong>Non-overridable block:</strong> Brand Guard returned <strong>REJECT</strong>.
              Human Approval cannot release execution until prohibited claims are resolved.
            </div>
          )}

          <div className="flex flex-col gap-2">
            <h4 className="font-semibold uppercase tracking-[0.06em] text-text-secondary">
              Approval &amp; Audit History ({approvalHistory.length})
            </h4>
            {approvalHistory.length === 0 ? (
              <p className="rounded-[4px] border border-deep-blue bg-canvas/50 px-3 py-2 text-text-secondary">
                No reviewer decisions recorded yet.
              </p>
            ) : (
              approvalHistory.map((entry, idx) => (
                <div
                  key={`${entry.stage}-${entry.timestamp}-${idx}`}
                  className="rounded-[4px] border border-deep-blue bg-canvas/55 px-3.5 py-2.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-text-primary">{entry.stage}</span>
                    <span className="font-mono text-[11px] text-text-muted">{entry.timestamp}</span>
                  </div>
                  {entry.detail && (
                    <p className="mt-1 text-text-secondary">{formatAuditDetail(entry.detail)}</p>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      );
    }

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

const BUSINESS_STEPS: ReadonlyArray<{
  nodeId: string;
  label: string;
  summary: string;
}> = [
  { nodeId: 'research', label: 'Research', summary: 'Market findings' },
  { nodeId: 'customer', label: 'Audience', summary: 'Customer insights' },
  { nodeId: 'strategy', label: 'Strategy', summary: 'Channels & budget' },
  { nodeId: 'content', label: 'Content', summary: 'Ad copy & tests' },
  { nodeId: 'human_approval', label: 'Approval', summary: 'Compliance & review' },
  { nodeId: 'report', label: 'Forecast & Report', summary: 'Projections & summary' },
];

export function WorkflowPage() {
  const { notify } = useToast();
  const { activeRun, runs, loadRun, isSubmittingApproval, submitApproval } = useWorkflow();
  const [selectedId, setSelectedId] = useState<string>('research');
  const [pipelineView, setPipelineView] = useState<'business' | 'technical'>('business');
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
        title: `Approval updated: ${formatApprovalStatus(decision)}`,
        description: `Status: ${formatCampaignStatus(updated.campaign_status)}`,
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
        title="Strategy Workflow"
        description="Follow each step from market research through approval, simulated execution, and final reporting."
        badge={
          activeRun ? (
            <Badge
              variant={
                activeRun.workflow_status === 'COMPLETED'
                  ? 'emerald'
                  : activeRun.workflow_status === 'FAILED'
                    ? 'danger'
                    : 'warning'
              }
              size="md"
            >
              {formatWorkflowStatus(activeRun.workflow_status)}
            </Badge>
          ) : (
            <Badge variant="neutral" size="md">
              No Active Run
            </Badge>
          )
        }
        meta={
          activeRun ? (
            <>
              <span className="font-medium text-text-primary">{activeRun.business_name}</span>
              <span>·</span>
              <span>{activeRun.location}</span>
              <span>·</span>
              <span>{formatCampaignStatus(activeRun.campaign_status)}</span>
            </>
          ) : undefined
        }
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {runs.length > 0 && (
              <div className="relative inline-flex items-center">
                <select
                  id="workflow-run-select"
                  name="workflow-run-select"
                  aria-label="Switch campaign run"
                  value={activeRun?.run_id ?? ''}
                  onChange={(e) => {
                    if (e.target.value) void loadRun(e.target.value);
                  }}
                  className="h-9 appearance-none rounded-[4px] border border-[var(--mm-border-strong)] bg-surface pl-3 pr-9 text-xs text-text-primary focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 cursor-pointer"
                >
                  {runs.map((r) => (
                    <option key={r.run_id} value={r.run_id}>
                      {r.business_name} · {formatWorkflowStatus(r.workflow_status)}
                    </option>
                  ))}
                </select>
                <ChevronDown
                  className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-secondary"
                  aria-hidden="true"
                />
              </div>
            )}
            <Link to="/agents">
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Agent Details
              </Button>
            </Link>
          </div>
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No workflow run selected</CardTitle>
            <CardDescription>
              Start a campaign brief in Workspace to explore every stage, approval gate, and
              generated marketing output.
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
      ) : (
        <>
          <Card padding="md">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                <GitBranch className="h-4 w-4 text-cobalt" aria-hidden="true" />
                <span>
                  {pipelineView === 'business'
                    ? 'Campaign Progress'
                    : `Technical Pipeline (${PIPELINE_NODES.length} Stages)`}
                </span>
              </div>

              <div className="inline-flex rounded-[4px] border border-[var(--mm-border-strong)] bg-canvas p-0.5">
                <button
                  type="button"
                  onClick={() => setPipelineView('business')}
                  className={`rounded-[3px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    pipelineView === 'business'
                      ? 'bg-cobalt text-[var(--mm-primary-fg)]'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Campaign Progress
                </button>
                <button
                  type="button"
                  onClick={() => setPipelineView('technical')}
                  className={`rounded-[3px] px-3 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    pipelineView === 'technical'
                      ? 'bg-cobalt text-[var(--mm-primary-fg)]'
                      : 'text-text-secondary hover:text-text-primary'
                  }`}
                >
                  Technical Pipeline (10 Stages)
                </button>
              </div>
            </div>

            {pipelineView === 'business' ? (
              (() => {
                const stepStatuses = BUSINESS_STEPS.map((step) => {
                  const node =
                    PIPELINE_NODES.find((n) => n.id === step.nodeId) ?? PIPELINE_NODES[0]!;
                  return {
                    ...step,
                    status: resolveNodeStatus(node, activeRun),
                  };
                });
                const completedSteps = stepStatuses.filter((s) => s.status === 'Completed').length;
                const progressPct = Math.round((completedSteps / BUSINESS_STEPS.length) * 100);

                return (
                  <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center justify-between text-xs text-text-secondary">
                        <span>
                          {completedSteps} of {BUSINESS_STEPS.length} milestones completed
                        </span>
                        <span className="font-mono font-medium text-text-primary">
                          {progressPct}%
                        </span>
                      </div>
                      <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                        <div
                          className="h-full rounded-full bg-cobalt transition-[width] duration-300"
                          style={{ width: `${progressPct}%` }}
                        />
                      </div>
                    </div>

                    <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
                      {stepStatuses.map((step, index) => {
                        const isSelected = selectedNode.id === step.nodeId;
                        return (
                          <button
                            key={step.nodeId}
                            type="button"
                            onClick={() => setSelectedId(step.nodeId)}
                            className={`flex flex-col justify-between gap-2 rounded-[5px] border p-3 text-left transition-colors duration-150 cursor-pointer ${
                              isSelected
                                ? 'border-lilac bg-surface-elevated text-text-primary'
                                : 'border-deep-blue bg-canvas/55 hover:border-lilac hover:bg-surface-elevated/65'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span
                                className={`font-mono text-[10px] font-semibold ${
                                  isSelected ? 'text-lilac' : 'text-text-muted'
                                }`}
                              >
                                {String(index + 1).padStart(2, '0')}
                              </span>
                              <Badge
                                variant={isSelected ? 'violet' : statusToBadgeVariant(step.status)}
                              >
                                {step.status === 'Waiting for Approval' ? 'Review' : step.status}
                              </Badge>
                            </div>
                            <div>
                              <p
                                className={`text-sm font-semibold ${
                                  isSelected ? 'text-text-primary' : 'text-text-primary'
                                }`}
                              >
                                {step.nodeId === 'report' &&
                                activeRun.approval_status !== 'APPROVED'
                                  ? 'Pre-Approval Summary'
                                  : step.label}
                              </p>
                              <p
                                className={`mt-0.5 text-xs ${
                                  isSelected ? 'text-text-secondary' : 'text-text-secondary'
                                }`}
                              >
                                {step.nodeId === 'report' &&
                                activeRun.approval_status !== 'APPROVED'
                                  ? 'Strategy summary'
                                  : step.summary}
                              </p>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                    <p className="text-xs text-text-muted">
                      Select any milestone above to inspect its findings. Switch to{' '}
                      <button
                        type="button"
                        onClick={() => setPipelineView('technical')}
                        className="font-medium text-cobalt hover:underline cursor-pointer"
                      >
                        Technical Pipeline (10 Stages)
                      </button>{' '}
                      to inspect the full multi-agent LangGraph execution trace.
                    </p>
                  </div>
                );
              })()
            ) : (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap gap-2 text-xs">
                  <Badge variant="violet">6 AI Agents</Badge>
                  <Badge variant="info">1 Planning Service</Badge>
                  <Badge variant="warning">2 Governance Gates</Badge>
                  <Badge variant="neutral">1 Final Report</Badge>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {PIPELINE_NODES.map((node, index) => {
                    const status = resolveNodeStatus(node, activeRun);
                    const meta = getStageDisplayMeta(node, activeRun);
                    const matches = activeRun.execution_trace.filter(
                      (e) => e.stage === node.stageName,
                    );
                    const latest = matches[matches.length - 1];
                    const isSelected = node.id === selectedNode.id;

                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedId(node.id)}
                        className={`flex flex-col justify-between gap-2 rounded-[5px] border p-3.5 text-left transition-colors duration-150 cursor-pointer ${
                          isSelected
                            ? 'border-lilac bg-surface-elevated text-text-primary'
                            : 'border-deep-blue bg-canvas/55 hover:border-lilac hover:bg-surface-elevated/65'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className={`font-mono text-[10px] font-semibold ${
                                isSelected ? 'text-lilac' : 'text-text-muted'
                              }`}
                            >
                              {String(index + 1).padStart(2, '0')}
                            </span>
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
                          </span>
                          {index < PIPELINE_NODES.length - 1 && (index + 1) % 5 !== 0 && (
                            <ArrowRight
                              className={`hidden h-3.5 w-3.5 lg:block ${isSelected ? 'text-lilac' : 'text-text-muted'}`}
                              aria-hidden="true"
                            />
                          )}
                        </div>
                        <div>
                          <p className="text-sm font-semibold text-text-primary">{meta.label}</p>
                          <p className="mt-0.5 text-xs line-clamp-2 text-text-secondary">
                            {meta.description}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                          <Badge variant={isSelected ? 'violet' : statusToBadgeVariant(status)}>
                            {status}
                          </Badge>
                          {typeof latest?.duration_ms === 'number' && (
                            <span
                              className={`inline-flex items-center gap-1 font-mono text-[11px] ${isSelected ? 'text-lilac' : 'text-text-muted'}`}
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
              </div>
            )}
          </Card>

          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader>
                <CardTitle>{getStageDisplayMeta(selectedNode, activeRun).label}</CardTitle>
                <CardDescription>
                  {getStageDisplayMeta(selectedNode, activeRun).description}
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                {selectedTrace?.detail && (
                  <div className="rounded-[4px] border border-amber/40 bg-[var(--mm-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-amber-text)]">
                    <strong>Audit Detail:</strong> {formatAuditDetail(selectedTrace.detail)}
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
                      {activeRun.brand_guard_output?.overall_status ?? 'PENDING'} (
                      {formatBrandGuardStatus(
                        activeRun.brand_guard_output?.overall_status ?? 'PENDING',
                      )}
                      )
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between rounded-[4px] border border-deep-blue bg-surface px-3 py-2">
                    <span className="text-text-secondary">Approval Status</span>
                    <Badge
                      variant={
                        activeRun.approval_status === 'APPROVED'
                          ? 'teal'
                          : activeRun.approval_status === 'REJECTED'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {formatApprovalStatus(activeRun.approval_status)}
                    </Badge>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-[4px] border border-deep-blue bg-surface px-3 py-2">
                    <span className="text-text-secondary">Campaign Status</span>
                    <span className="text-right font-medium text-text-primary">
                      {formatCampaignStatus(activeRun.campaign_status)}
                    </span>
                  </div>
                </div>

                {(() => {
                  const approvalLogs = activeRun.execution_trace.filter((e) =>
                    e.stage.toLowerCase().includes('human approval'),
                  );
                  const latestApproval = approvalLogs[approvalLogs.length - 1];
                  if (!latestApproval) return null;
                  return (
                    <div className="rounded-[4px] border border-deep-blue bg-surface px-3 py-2 text-xs">
                      <span className="font-semibold text-text-primary">
                        Latest audit ({approvalLogs.length}):
                      </span>
                      <p className="mt-0.5 text-text-secondary">
                        {latestApproval.detail
                          ? formatAuditDetail(latestApproval.detail)
                          : latestApproval.stage}
                      </p>
                    </div>
                  );
                })()}

                {guardRejected ? (
                  <div className="flex items-start gap-2 rounded-lg border border-rose/40 bg-[var(--mm-rose-soft)] p-3 text-xs text-[var(--mm-rose-text)]">
                    <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>
                      Brand Guard blocked this campaign. Simulation and analytics remain paused
                      until prohibited content is resolved and revalidated.
                    </span>
                  </div>
                ) : activeRun.approval_status !== 'APPROVED' ? (
                  <div className="flex items-start gap-2 rounded-lg border border-amber/40 bg-[var(--mm-amber-soft)] p-3 text-xs text-[var(--mm-amber-text)]">
                    <PauseCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Waiting for explicit approval before simulation runs.</span>
                  </div>
                ) : null}

                {activeRun.workflow_status === 'AWAITING_HUMAN_APPROVAL' &&
                (activeRun.approval_status === 'PENDING' ||
                  activeRun.approval_status === 'REVISION_REQUESTED') ? (
                  <>
                    <Input
                      label="Reviewer note"
                      placeholder="Optional approval note"
                      value={note}
                      onChange={(e) => setNote(e.target.value)}
                    />
                    <div className="flex flex-col gap-2">
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={guardRejected}
                        title={
                          guardRejected
                            ? 'Blocked by Brand Guard — prohibited claims cannot be overridden.'
                            : undefined
                        }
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
                  </>
                ) : (
                  <div className="rounded-[10px] border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs text-[var(--text-secondary)]">
                    {activeRun.approval_status === 'APPROVED'
                      ? 'Human approval recorded. Execution and analytics have resumed.'
                      : activeRun.approval_status === 'REJECTED'
                        ? 'Campaign permanently rejected. Execution remains locked.'
                        : 'Human approval actions are available only while this run is awaiting a decision.'}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>
          <Modal
            open={confirmRejectOpen}
            title="Reject Campaign Execution?"
            description="Campaign simulation and analytics will remain blocked and logged in your approval history."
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
              The campaign for{' '}
              <strong className="text-text-primary">{activeRun.business_name}</strong> will be
              marked as <strong>Blocked — Rejected</strong>.
            </p>
          </Modal>
        </>
      )}
    </div>
  );
}
