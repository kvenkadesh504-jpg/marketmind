import { CheckCircle2, PauseCircle, RotateCcw, XCircle } from 'lucide-react';
import { useState } from 'react';
import { useToast } from '@/app/useToast';
import { useWorkflow } from '@/app/useWorkflow';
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
  StatusIndicator,
  type StatusState,
} from '@/components/ui';
import {
  formatApprovalStatus,
  formatBrandGuardStatus,
  formatCampaignStatus,
  formatWorkflowStatus,
} from '@/lib';
import { MARKETMIND_AGENTS, type ApprovalDecision, type WorkflowRunDetailResponse } from '@/types';

function resolveTraceStatus(
  stageLabel: string,
  hasOutput: boolean,
  activeRun: WorkflowRunDetailResponse | null,
): { status: StatusState; text: string } {
  if (!activeRun) {
    return { status: 'idle', text: 'Ready' };
  }
  const traceEntry = activeRun.execution_trace.find((t) => t.stage === stageLabel);
  if (traceEntry) {
    if (traceEntry.status === 'FAILED') {
      return { status: 'error', text: 'Failed' };
    }
    return { status: 'completed', text: 'Completed' };
  }
  if (hasOutput) {
    return { status: 'completed', text: 'Completed' };
  }
  if (activeRun.approval_status !== 'APPROVED') {
    return { status: 'warning', text: 'Paused' };
  }
  return { status: 'idle', text: 'Pending' };
}

export function SixAgentGrid() {
  const { notify } = useToast();
  const { defaultProfile, activeRun, isSubmittingApproval, submitApproval } = useWorkflow();
  const [feedbackNote, setFeedbackNote] = useState('');
  const [confirmRejectOpen, setConfirmRejectOpen] = useState(false);

  const registry =
    defaultProfile?.agents && defaultProfile.agents.length === 6
      ? defaultProfile.agents
      : MARKETMIND_AGENTS.map((a) => ({
          order: a.order,
          id: a.id,
          name: a.name,
          domain: a.domain,
        }));

  const cards = registry.map((agent) => {
    switch (agent.order) {
      case 1: {
        const out = activeRun?.research_output;
        const hasOut = Boolean(out && Object.keys(out).length > 0);
        return {
          ...agent,
          ...resolveTraceStatus('Market Research Agent', hasOut, activeRun),
          provenance: out?.data_label ?? 'Business Input',
          detail: hasOut
            ? `${out?.competitors?.length ?? 0} competitor baselines · ${out?.candidate_search_terms?.length ?? 0} search terms`
            : agent.domain,
        };
      }
      case 2: {
        const out = activeRun?.customer_output;
        const hasOut = Boolean(out && Object.keys(out).length > 0);
        return {
          ...agent,
          ...resolveTraceStatus('Customer Intelligence Agent', hasOut, activeRun),
          provenance: out?.data_label ?? 'Business Input',
          detail: hasOut
            ? `${out?.personas?.length ?? 0} persona hypotheses · ${out?.objections?.length ?? 0} barriers`
            : agent.domain,
        };
      }
      case 3: {
        const out = activeRun?.strategy_output;
        const hasOut = Boolean(out && Object.keys(out).length > 0);
        return {
          ...agent,
          ...resolveTraceStatus('Marketing Strategy Agent', hasOut, activeRun),
          provenance: out?.data_label ?? 'Business Input',
          detail: hasOut
            ? `${out?.channel_split?.length ?? 0} channels · ${out?.calendar_phases?.length ?? 0} calendar phases`
            : agent.domain,
        };
      }
      case 4: {
        const out = activeRun?.content_output;
        const hasOut = Boolean(out && Object.keys(out).length > 0);
        return {
          ...agent,
          ...resolveTraceStatus('Creative Content Agent', hasOut, activeRun),
          provenance: out?.data_label ?? 'Business Input',
          detail: hasOut
            ? `${out?.variants?.length ?? 0} ad variants · Brand Guard ${formatBrandGuardStatus(activeRun?.brand_guard_output?.overall_status ?? 'PENDING')}`
            : agent.domain,
        };
      }
      case 5: {
        const out = activeRun?.execution_output;
        const hasOut = Boolean(out && Object.keys(out).length > 0);
        return {
          ...agent,
          ...resolveTraceStatus('Campaign Execution Agent', hasOut, activeRun),
          provenance: out?.data_label ?? 'Forecast / Estimated Results',
          detail: hasOut
            ? `${out?.simulated_rows?.length ?? 0} forecast channels · Consented form rules`
            : activeRun
              ? `Waiting at approval (${formatApprovalStatus(activeRun.approval_status)})`
              : agent.domain,
        };
      }
      default: {
        const out = activeRun?.analytics_output;
        const hasOut = Boolean(out && Object.keys(out).length > 0);
        return {
          ...agent,
          ...resolveTraceStatus('Analytics & Optimization Agent', hasOut, activeRun),
          provenance: out?.data_label ?? 'Forecast / Estimated Results',
          detail: hasOut
            ? `${out?.kpis?.length ?? 0} KPI formulas computed · Strategy feedback ready`
            : activeRun
              ? 'Awaiting approved execution output'
              : agent.domain,
        };
      }
    }
  });

  const handleApproval = async (decision: ApprovalDecision) => {
    if (!activeRun) return;
    const updated = await submitApproval(activeRun.run_id, decision, feedbackNote);
    setFeedbackNote('');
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

  const brandGuardDecision = activeRun?.brand_guard_output?.overall_status ?? 'PENDING';
  const isGuardBlocked = brandGuardDecision === 'REJECT';

  return (
    <section className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-text-primary">
            AI Marketing Team
          </h2>
          <p className="text-xs text-text-secondary">
            Six specialized agents collaborating with Brand Guard and Human Approval oversight.
          </p>
        </div>
        {activeRun && (
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant={
                brandGuardDecision === 'PASS' ? 'emerald' : isGuardBlocked ? 'danger' : 'warning'
              }
            >
              Brand Guard: {formatBrandGuardStatus(brandGuardDecision)}
            </Badge>
            <Badge
              variant={
                activeRun.approval_status === 'APPROVED'
                  ? 'emerald'
                  : activeRun.approval_status === 'REJECTED'
                    ? 'danger'
                    : 'warning'
              }
            >
              Approval: {formatApprovalStatus(activeRun.approval_status)}
            </Badge>
          </div>
        )}
      </div>

      <div className="w-full min-w-0 rounded-[6px] border border-deep-blue bg-deep-blue">
        <div className="grid w-full min-w-0 gap-px rounded-[5px] sm:grid-cols-2 xl:grid-cols-3">
          {cards.map((agent) => (
            <div
              key={agent.id}
              className="flex min-w-0 flex-col justify-between gap-2.5 bg-surface p-4 transition-colors duration-150 hover:bg-canvas/75"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="inline-flex min-w-0 items-center gap-1.5 font-mono text-[11px] font-medium text-cobalt">
                  <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-surface-elevated text-[10px] font-semibold text-text-primary">
                    0{agent.order}
                  </span>
                  <span>Step {agent.order}</span>
                </span>
                <StatusIndicator status={agent.status} label={agent.text} />
              </div>
              <div className="min-w-0">
                <h3 className="font-display text-[15px] font-semibold text-text-primary">
                  {agent.name}
                </h3>
                <p className="mt-1 break-words text-xs leading-relaxed text-text-secondary">
                  {agent.detail}
                </p>
              </div>
              <div className="pt-1">
                <Badge variant={agent.order >= 5 ? 'info' : 'violet'}>{agent.provenance}</Badge>
              </div>
            </div>
          ))}
        </div>
      </div>

      {activeRun &&
        activeRun.workflow_status === 'AWAITING_HUMAN_APPROVAL' &&
        (activeRun.approval_status === 'PENDING' ||
          activeRun.approval_status === 'REVISION_REQUESTED') && (
          <Card variant="navy" padding="sm">
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <CardTitle className="text-sm">Human Approval Checkpoint</CardTitle>
                  <CardDescription className="text-xs">
                    Approve to run campaign simulation and performance forecasts, or request
                    revisions / reject.
                  </CardDescription>
                </div>
                <Badge variant="neutral">{formatWorkflowStatus(activeRun.workflow_status)}</Badge>
              </div>
            </CardHeader>
            <CardContent className="flex min-w-0 flex-col gap-3 pt-3 sm:flex-row sm:items-end">
              <div className="min-w-0 flex-1">
                <Input
                  label="Reviewer note (optional)"
                  placeholder="e.g., Approved for campaign simulation preview"
                  value={feedbackNote}
                  onChange={(e) => setFeedbackNote(e.target.value)}
                />
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <Button
                  variant="primary"
                  size="sm"
                  disabled={isGuardBlocked}
                  title={
                    isGuardBlocked
                      ? 'Blocked by Brand Guard — resolve prohibited claims before approving.'
                      : undefined
                  }
                  isLoading={isSubmittingApproval}
                  leftIcon={<CheckCircle2 className="h-4 w-4" />}
                  onClick={() => void handleApproval('APPROVED')}
                >
                  Approve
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
        )}

      {activeRun && (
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
            <strong className="text-text-primary">{activeRun.business_name}</strong> will be marked
            as <strong>Blocked — Rejected</strong>.
          </p>
        </Modal>
      )}

      {activeRun && isGuardBlocked && (
        <div className="flex items-center gap-2 rounded-lg border border-rose/40 bg-[var(--mm-rose-soft)] px-4 py-2.5 text-xs text-[var(--mm-rose-text)]">
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            <strong>Brand Guard blocked this campaign.</strong> Prohibited claims must be resolved
            and revalidated before approval can release simulation execution.
          </span>
        </div>
      )}

      {activeRun && !isGuardBlocked && activeRun.approval_status !== 'APPROVED' && (
        <div className="flex items-center gap-2 rounded-lg border border-amber/40 bg-[var(--mm-amber-soft)] px-4 py-2.5 text-xs text-[var(--mm-amber-text)]">
          <PauseCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>
            Simulation and performance forecasts are paused (
            {formatApprovalStatus(activeRun.approval_status)}). Click <strong>Approve</strong> above
            to continue.
          </span>
        </div>
      )}
    </section>
  );
}
