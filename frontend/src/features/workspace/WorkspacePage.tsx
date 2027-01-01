import { useEffect } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Button } from '@/components/ui';
import { clearActiveCampaignId, setActiveCampaignId } from '@/lib';
import { CampaignBriefForm } from '@/features/dashboard/components/CampaignBriefForm';

export function WorkspacePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { activeRun } = useWorkflow();
  const editingCampaignId = searchParams.get('campaignId');

  useEffect(() => {
    if (!editingCampaignId) {
      clearActiveCampaignId();
    }
  }, [editingCampaignId]);

  return (
    <div className="flex flex-col gap-5">
      <PageHeader
        title="New Campaign"
        description="Enter your business, audience, and budget in 3 quick steps to save your Campaign Brief and run Business Analysis."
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

      <CampaignBriefForm
        key={editingCampaignId ?? 'new-campaign-brief'}
        campaignId={editingCampaignId}
        onBriefSubmitted={(brief) => {
          setActiveCampaignId(brief.campaign_id);
          void navigate(`/business-analysis?campaignId=${encodeURIComponent(brief.campaign_id)}`, {
            state: { autoRunAnalysis: true },
          });
        }}
        onBriefReset={() => {
          clearActiveCampaignId();
          if (editingCampaignId) {
            void navigate('/new-campaign', { replace: true });
          }
        }}
      />
    </div>
  );
}
