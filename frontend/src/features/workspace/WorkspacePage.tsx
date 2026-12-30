import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useToast } from '@/app/useToast';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Button } from '@/components/ui';
import { marketmindApi } from '@/services/api';
import type { CampaignBriefResponse } from '@/types';
import { CampaignBriefForm } from '@/features/dashboard/components/CampaignBriefForm';
import { BusinessAnalysisDashboard } from './BusinessAnalysisDashboard';

export function WorkspacePage() {
  const { notify } = useToast();
  const { activeRun } = useWorkflow();
  const [savedBrief, setSavedBrief] = useState<CampaignBriefResponse | null>(null);
  const [isRetryingAnalysis, setIsRetryingAnalysis] = useState(false);
  const [showAnalysis, setShowAnalysis] = useState(false);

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
    <div className="flex flex-col gap-5">
      <PageHeader
        title="New Campaign"
        description="Enter your business, audience, and budget in 3 quick steps to generate a campaign plan."
        actions={
          activeRun && (
            <Link to="/workflow">
              <Button variant="secondary" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Open Active Campaign
              </Button>
            </Link>
          )
        }
      />

      <CampaignBriefForm onBriefSaved={setSavedBrief} />

      {savedBrief && (
        <div className="rounded-[6px] border border-deep-blue bg-surface">
          <button
            type="button"
            onClick={() => setShowAnalysis((prev) => !prev)}
            aria-expanded={showAnalysis}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-text-primary hover:bg-surface-elevated/50 cursor-pointer"
          >
            <span>
              Business Analysis ({savedBrief.business_name}) —{' '}
              <span className="text-xs font-normal text-text-secondary">
                {savedBrief.analysis ? 'Ready' : 'Pending'}
              </span>
            </span>
            <ChevronDown
              className={`h-4 w-4 text-text-secondary transition-transform ${showAnalysis ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          {showAnalysis && (
            <div className="border-t border-deep-blue p-4">
              <BusinessAnalysisDashboard
                brief={savedBrief}
                isRetrying={isRetryingAnalysis}
                onRetryAnalysis={(id) => void handleRetryAnalysis(id)}
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
