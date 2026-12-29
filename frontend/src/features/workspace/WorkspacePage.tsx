import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useToast } from '@/app/useToast';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Badge, Button } from '@/components/ui';
import { formatWorkflowStatus } from '@/lib';
import { marketmindApi } from '@/services/api';
import type { CampaignBriefResponse } from '@/types';
import { CampaignBriefForm } from '@/features/dashboard/components/CampaignBriefForm';
import { BusinessAnalysisDashboard } from './BusinessAnalysisDashboard';

export function WorkspacePage() {
  const { notify } = useToast();
  const { activeRun } = useWorkflow();
  const [savedBrief, setSavedBrief] = useState<CampaignBriefResponse | null>(null);
  const [isRetryingAnalysis, setIsRetryingAnalysis] = useState(false);

  const handleRetryAnalysis = async (campaignId: string) => {
    setIsRetryingAnalysis(true);
    try {
      const updated = await marketmindApi.retryCampaignBriefAnalysis(campaignId);
      setSavedBrief(updated);
      notify({
        title: 'Business analysis updated',
        description: updated.analysis?.analysis_note ?? 'Analysis complete.',
        variant: 'success',
      });
    } catch (err) {
      notify({
        title: 'Business analysis retry failed',
        description: err instanceof Error ? err.message : 'Unable to run analysis.',
        variant: 'error',
      });
    } finally {
      setIsRetryingAnalysis(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Workspace"
        description="Configure your business profile, campaign brief, budget assumptions, and brand rules to launch the marketing workflow."
        actions={
          activeRun && (
            <Link to="/workflow">
              <Button variant="secondary" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Open Strategy Workflow
              </Button>
            </Link>
          )
        }
      />

      <CampaignBriefForm onBriefSaved={setSavedBrief} />

      <BusinessAnalysisDashboard
        brief={savedBrief}
        isRetrying={isRetryingAnalysis}
        onRetryAnalysis={(id) => void handleRetryAnalysis(id)}
      />

      {activeRun && (
        <section className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-text-primary">
                Latest Strategy Snapshot
              </h2>
              <p className="text-xs text-text-secondary">
                {activeRun.business_name} · {formatWorkflowStatus(activeRun.workflow_status)}
              </p>
            </div>
            <Link to="/workflow" className="text-xs font-medium text-cobalt hover:underline">
              Review all 10 stages →
            </Link>
          </div>

          <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-surface">
            <div className="grid divide-y divide-deep-blue lg:grid-cols-3 lg:divide-x lg:divide-y-0">
              <div className="flex flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-text-primary">
                    Market Research
                  </h3>
                  <Badge variant="violet">Step 01</Badge>
                </div>
                <p className="text-xs leading-relaxed text-text-secondary">
                  {activeRun.research_output.summary ?? 'Pending research output.'}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(activeRun.research_output.candidate_search_terms ?? []).slice(0, 6).map((t) => (
                    <Badge key={t} variant="neutral">
                      {t}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-text-primary">
                    Audience Insights
                  </h3>
                  <Badge variant="violet">Step 02</Badge>
                </div>
                <p className="text-xs leading-relaxed text-text-secondary">
                  {activeRun.customer_output.priority_segment ?? 'Pending audience insights.'}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {(activeRun.customer_output.personas ?? []).map((p) => (
                    <Badge key={p.persona} variant="lime">
                      {p.persona}
                    </Badge>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-3 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-text-primary">
                    Positioning &amp; Strategy
                  </h3>
                  <Badge variant="violet">Step 03</Badge>
                </div>
                <p className="text-xs leading-relaxed text-text-secondary">
                  {activeRun.strategy_output.positioning_statement ?? 'Pending strategy output.'}
                </p>
                {activeRun.strategy_output.feasibility_warning && (
                  <p className="rounded-[4px] border border-amber/40 bg-[var(--mm-amber-soft)] p-2.5 text-xs text-[var(--mm-amber-text)]">
                    {activeRun.strategy_output.feasibility_warning}
                  </p>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
