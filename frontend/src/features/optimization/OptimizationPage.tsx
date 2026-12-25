import { ShieldCheck, Sparkles } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';

export function OptimizationPage() {
  const { activeRun } = useWorkflow();
  const analytics = activeRun?.analytics_output;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            Experimentation &amp; Feedback
          </span>
        }
        title="Optimization Center"
        description="Advisory recommendations, A/B evidence guardrails (minimum 30 conversions per variant & 0.005 lift), and feedback to strategy. Recommendations never auto-publish or modify campaigns without approval."
        badge={
          <Badge variant="violet" size="md">
            Advisory Only
          </Badge>
        }
      />

      <div className="flex items-start gap-3 rounded-xl border border-teal/40 bg-[var(--mm-teal-soft)] px-4 py-3 text-sm text-text-primary">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-teal" aria-hidden="true" />
        <span>
          <strong>Human-in-the-loop safeguard:</strong> Optimization recommendations are strictly
          advisory. They never alter live budgets, creative copy, or execution status without a
          fresh Brand Guard check and explicit Human Approval.
        </span>
      </div>

      {!activeRun || !analytics || !analytics.ab_test_assessment ? (
        <Card>
          <CardHeader>
            <CardTitle>No optimization output available yet</CardTitle>
            <CardDescription>
              Approve a campaign workflow so Analytics &amp; Optimization Agent can evaluate
              per-variant metrics and produce strategy feedback.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between gap-2">
                <CardTitle>A/B Testing Guardrail</CardTitle>
                <Badge variant="warning">Min 30 conv / variant</Badge>
              </div>
              <CardDescription>{analytics.reporting_period}</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-3">
              <p className="rounded-lg border border-deep-blue bg-navy p-4 text-sm text-text-primary">
                {analytics.ab_test_assessment}
              </p>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="rounded-lg border border-deep-blue bg-surface-elevated p-3">
                  <span className="text-text-secondary">Forecast Rows</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-text-primary">
                    {analytics.forecast_rows_count ?? 0}
                  </p>
                </div>
                <div className="rounded-lg border border-deep-blue bg-surface-elevated p-3">
                  <span className="text-text-secondary">Verified Actual Rows</span>
                  <p className="mt-1 font-mono text-lg font-semibold text-teal">
                    {analytics.actual_rows_count ?? 0}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-violet" aria-hidden="true" />
                <CardTitle>Optimization Recommendations</CardTitle>
              </div>
              <CardDescription>Generated from Forecast / Estimated Results only.</CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <ul className="list-disc space-y-2 pl-5 text-sm text-text-primary">
                {(analytics.optimization_recommendations ?? []).map((rec) => (
                  <li key={rec}>{rec}</li>
                ))}
              </ul>
              {activeRun.feedback_to_strategy && (
                <div className="rounded-lg border border-violet/40 bg-[var(--mm-violet-soft)] p-3.5 text-sm text-text-primary">
                  <strong className="text-[var(--mm-violet-text)]">Feedback to Strategy:</strong>{' '}
                  {activeRun.feedback_to_strategy}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
