import {
  ArrowRight,
  CheckCircle2,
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

export function WorkflowPage() {
  const { notify } = useToast();
  const { activeRun, runs, loadRun, isSubmittingApproval, submitApproval } = useWorkflow();
  const [selectedId, setSelectedId] = useState<string>('planning');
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
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            LangGraph State Orchestration
          </span>
        }
        title="Interactive Agent Workflow"
        description="Live LangGraph state pipeline connecting all six specialized AI agents, the Campaign Planning Service, Brand Guard, and Human Approval checkpoint using actual backend execution_trace records."
        badge={
          activeRun ? (
            <Badge
              variant={
                activeRun.workflow_status === 'COMPLETED'
                  ? 'teal'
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
            <select
              aria-label="Switch workflow run"
              value={activeRun?.run_id ?? ''}
              onChange={(e) => {
                if (e.target.value) void loadRun(e.target.value);
              }}
              className="h-9 rounded-lg border border-deep-blue bg-surface px-3 font-mono text-xs text-text-primary focus:outline-none focus:ring-2 focus:ring-teal"
            >
              {runs.map((r) => (
                <option key={r.run_id} value={r.run_id}>
                  {r.run_id} · {r.workflow_status}
                </option>
              ))}
            </select>
          )
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No workflow run selected</CardTitle>
            <CardDescription>
              Start a campaign workflow from the Enterprise Dashboard or AI Marketing Workspace to
              inspect live LangGraph node states, timings, and structured outputs.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <Card padding="md">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-text-primary">
                <GitBranch className="h-4 w-4 text-teal" aria-hidden="true" />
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
                    className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-left transition-colors duration-150 cursor-pointer ${
                      isSelected
                        ? 'border-teal bg-[var(--mm-teal-soft)]'
                        : 'border-deep-blue bg-navy hover:border-[var(--mm-border-strong)] hover:bg-surface-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <Badge
                        variant={
                          node.kind === 'AI Agent'
                            ? 'violet'
                            : node.kind === 'Service'
                              ? 'teal'
                              : node.kind === 'Governance'
                                ? 'warning'
                                : 'info'
                        }
                      >
                        {node.kind}
                      </Badge>
                      {index < PIPELINE_NODES.length - 1 && (
                        <ArrowRight className="h-3.5 w-3.5 text-text-muted" aria-hidden="true" />
                      )}
                    </div>
                    <div>
                      <p className="text-sm font-semibold text-text-primary">{node.label}</p>
                      <p className="mt-0.5 text-xs text-text-secondary line-clamp-2">
                        {node.description}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-1 pt-1">
                      <Badge variant={statusToBadgeVariant(status)}>{status}</Badge>
                      {typeof latest?.duration_ms === 'number' && (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-text-muted">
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <CardTitle>{selectedNode.label}</CardTitle>
                    <CardDescription>{selectedNode.description}</CardDescription>
                  </div>
                  <Badge variant={statusToBadgeVariant(resolveNodeStatus(selectedNode, activeRun))}>
                    {resolveNodeStatus(selectedNode, activeRun)}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="flex flex-col gap-3">
                {selectedTrace && (
                  <div className="flex flex-wrap gap-4 rounded-lg border border-deep-blue bg-navy px-4 py-2.5 text-xs text-text-secondary">
                    <span>
                      Stage: <strong className="text-text-primary">{selectedTrace.stage}</strong>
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
                        <strong className="font-mono text-teal">
                          {selectedTrace.duration_ms.toFixed(2)} ms
                        </strong>
                      </span>
                    )}
                  </div>
                )}
                {selectedTrace?.detail && (
                  <div className="rounded-lg border border-amber/40 bg-[var(--mm-amber-soft)] px-4 py-2.5 text-xs text-[var(--mm-amber-text)]">
                    <strong>Audit Detail:</strong> {selectedTrace.detail}
                  </div>
                )}
                <pre className="max-h-96 overflow-auto rounded-lg border border-deep-blue bg-navy p-4 font-mono text-xs text-text-primary">
                  {JSON.stringify(selectedNode.getOutput(activeRun), null, 2)}
                </pre>
              </CardContent>
            </Card>

            <Card variant="navy">
              <CardHeader>
                <div className="flex items-center gap-2">
                  <ClipboardCheck className="h-4 w-4 text-teal" aria-hidden="true" />
                  <CardTitle className="text-base">Approval &amp; Governance</CardTitle>
                </div>
                <CardDescription>
                  Controls downstream Campaign Execution &amp; Analytics.
                </CardDescription>
              </CardHeader>
              <CardContent className="flex flex-col gap-4">
                <div className="flex flex-col gap-2 text-xs">
                  <div className="flex items-center justify-between rounded-lg border border-deep-blue bg-surface px-3 py-2">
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
                  <div className="flex items-center justify-between rounded-lg border border-deep-blue bg-surface px-3 py-2">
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
                  <div className="flex items-center justify-between rounded-lg border border-deep-blue bg-surface px-3 py-2">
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
