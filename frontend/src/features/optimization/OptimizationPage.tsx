import { lazy, Suspense } from 'react';
import { ArrowLeft, Lightbulb, RotateCcw, ShieldCheck } from 'lucide-react';
import { Link, useNavigate } from 'react-router-dom';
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
  Skeleton,
} from '@/components/ui';

const ReachDiagnosticPanel = lazy(() =>
  import('@/features/analytics/ReachDiagnosticPanel').then((m) => ({
    default: m.ReachDiagnosticPanel,
  })),
);

export function OptimizationPage() {
  const navigate = useNavigate();
  const { notify } = useToast();
  const { activeRun, isRunningWorkflow, iterateWorkflow } = useWorkflow();
  const analytics = activeRun?.analytics_output;

  const handleIterate = async () => {
    if (!activeRun) return;
    const nextRun = await iterateWorkflow(activeRun.run_id);
    if (nextRun) {
      notify({
        title: `New strategy iteration created`,
        description: `${nextRun.business_name} · Ready for review in Strategy Workflow.`,
        variant: 'success',
      });
      void navigate('/workflow');
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Optimization Center"
        description="Advisory recommendations, A/B evidence guardrails (minimum 30 conversions per variant & 0.005 lift), and feedback for future strategy iterations."
        badge={
          <Badge variant="violet" size="md">
            Advisory Only
          </Badge>
        }
        actions={
          <Link to="/analytics">
            <Button variant="secondary" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Back to Performance
            </Button>
          </Link>
        }
      />

      <div className="flex items-start gap-3 rounded-[6px] border border-emerald/35 bg-[var(--mm-sage-soft)] px-4 py-3 text-sm text-[var(--mm-sage-text)]">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald" aria-hidden="true" />
        <span>
          <strong>Human-in-the-loop safeguard:</strong> Optimization recommendations are strictly
          advisory. They never alter live budgets, creative copy, or execution status without a
          fresh Brand Guard check and explicit approval.
        </span>
      </div>

      {!activeRun || !analytics || !analytics.ab_test_assessment ? (
        <Card>
          <CardHeader>
            <CardTitle>No optimization output available yet</CardTitle>
            <CardDescription>
              Approve a campaign in Strategy Workflow so Analytics &amp; Optimization can evaluate
              variant performance and produce strategy feedback.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <Link to="/workflow">
              <Button variant="primary" size="sm">
                Open Strategy Workflow
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <CardTitle>A/B Testing Guardrail</CardTitle>
                <Badge variant="warning">Min 30 conv / variant</Badge>
              </div>
              <CardDescription>{analytics.reporting_period}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="rounded-[5px] border border-deep-blue bg-canvas/55 p-4 text-sm text-text-primary">
                {analytics.ab_test_assessment}
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-[5px] border border-deep-blue bg-surface-elevated p-3">
                  <span className="text-text-secondary">Forecast Channels</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                    {analytics.forecast_rows_count ?? 0}
                  </p>
                </div>
                <div className="rounded-[5px] border border-deep-blue bg-surface-elevated p-3">
                  <span className="text-text-secondary">Verified Live Rows</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-emerald">
                    {analytics.actual_rows_count ?? 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Lightbulb className="h-4 w-4 text-cobalt" aria-hidden="true" />
                <CardTitle>Recommended Next Steps</CardTitle>
              </div>
              <CardDescription>Derived from modeled forecast estimates only.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ol className="flex flex-col gap-2.5">
                {(analytics.optimization_recommendations ?? []).map((rec, idx) => (
                  <li
                    key={rec}
                    className="flex items-start gap-2.5 rounded-[4px] border border-deep-blue bg-canvas/50 px-3.5 py-2.5 text-sm text-text-primary"
                  >
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-[3px] bg-surface-elevated font-mono text-[11px] font-semibold text-cobalt">
                      {idx + 1}
                    </span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ol>
              {activeRun.feedback_to_strategy && (
                <div className="flex flex-col gap-3 rounded-[5px] border border-cobalt/35 bg-[var(--mm-violet-soft)] p-3.5 text-sm text-text-primary">
                  <div>
                    <strong className="text-[var(--mm-violet-text)]">Feedback to Strategy:</strong>{' '}
                    {activeRun.feedback_to_strategy}
                  </div>
                  <div>
                    <Button
                      variant="primary"
                      size="sm"
                      isLoading={isRunningWorkflow}
                      leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
                      onClick={() => void handleIterate()}
                    >
                      Re-run Strategy with Feedback
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}

      <Suspense fallback={<Skeleton className="h-64" />}>
        <ReachDiagnosticPanel />
      </Suspense>
    </div>
  );
}
