import { Play } from 'lucide-react';
import { useState, type FormEvent } from 'react';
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
  Select,
} from '@/components/ui';
import { CODEUP_BUSINESS_PROFILE, CODEUP_PRODUCT_INFO } from '@/services/mock';
import type { ApprovalDecision, BusinessGoalInputPayload } from '@/types';

const FALLBACK_INPUT: BusinessGoalInputPayload = {
  business_name: CODEUP_BUSINESS_PROFILE.business_name,
  industry: CODEUP_BUSINESS_PROFILE.industry,
  product_or_offer: CODEUP_PRODUCT_INFO.product_or_offer,
  location: CODEUP_BUSINESS_PROFILE.location,
  target_audience: CODEUP_BUSINESS_PROFILE.target_audience,
  campaign_goal: CODEUP_BUSINESS_PROFILE.campaign_goal,
  campaign_duration_days: CODEUP_BUSINESS_PROFILE.campaign_duration_days,
  total_budget: CODEUP_BUSINESS_PROFILE.total_budget,
  target_registrations: 200,
  primary_conversion: CODEUP_BUSINESS_PROFILE.primary_conversion,
  secondary_conversion: CODEUP_BUSINESS_PROFILE.secondary_conversion,
  brand_tone: CODEUP_PRODUCT_INFO.brand_guide.brand_tone,
  approved_claims: [...CODEUP_PRODUCT_INFO.brand_guide.approved_claims],
  prohibited_claims: [...CODEUP_PRODUCT_INFO.brand_guide.prohibited_claims],
  human_approval_decision: 'APPROVED',
};

export function CampaignBriefForm() {
  const { notify } = useToast();
  const { defaultProfile, isRunningWorkflow, startWorkflow } = useWorkflow();
  const [draftOverrides, setDraftOverrides] = useState<Partial<BusinessGoalInputPayload>>({});

  const formState: BusinessGoalInputPayload = {
    ...(defaultProfile?.default_input ?? FALLBACK_INPUT),
    ...draftOverrides,
  };

  const updateField = <K extends keyof BusinessGoalInputPayload>(
    key: K,
    value: BusinessGoalInputPayload[K],
  ) => {
    setDraftOverrides((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const created = await startWorkflow({
      ...formState,
      business_name: formState.business_name.trim(),
      location: formState.location.trim(),
      product_or_offer: formState.product_or_offer.trim(),
      target_audience: formState.target_audience.trim(),
      campaign_goal: formState.campaign_goal.trim(),
    });
    if (created) {
      notify({
        title: `Workflow ${created.run_id} finished`,
        description: `Status: ${created.workflow_status} · Brand Guard: ${created.brand_guard_output?.overall_status ?? 'PENDING'}`,
        variant:
          created.workflow_status === 'COMPLETED'
            ? 'success'
            : created.workflow_status === 'FAILED'
              ? 'error'
              : 'warning',
      });
    }
  };

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <CardTitle>Campaign Brief &amp; LangGraph Orchestration</CardTitle>
            <CardDescription>
              Pre-populated from FastAPI{' '}
              <code className="font-mono text-text-primary">/api/v1/business-profile/default</code>.
              Submitting triggers{' '}
              <code className="font-mono text-text-primary">POST /api/v1/workflows/run</code> and
              persists to SQLite.
            </CardDescription>
          </div>
          <Badge variant="violet">Sample Business Profile</Badge>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Business name"
              required
              value={formState.business_name}
              onChange={(e) => updateField('business_name', e.target.value)}
            />
            <Input
              label="Location"
              required
              value={formState.location}
              onChange={(e) => updateField('location', e.target.value)}
            />
            <Input
              label="Courses / product offer"
              required
              value={formState.product_or_offer}
              onChange={(e) => updateField('product_or_offer', e.target.value)}
            />
            <Input
              label="Target audience"
              required
              value={formState.target_audience}
              onChange={(e) => updateField('target_audience', e.target.value)}
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Input
              label="Campaign goal"
              required
              value={formState.campaign_goal}
              onChange={(e) => updateField('campaign_goal', e.target.value)}
            />
            <Select
              label="Initial Human Approval checkpoint"
              value={formState.human_approval_decision}
              onChange={(e) =>
                updateField('human_approval_decision', e.target.value as ApprovalDecision)
              }
              options={[
                { value: 'APPROVED', label: 'APPROVED — Run full 6-agent simulation' },
                { value: 'PENDING', label: 'PENDING — Pause at Human Approval checkpoint' },
                {
                  value: 'REVISION_REQUESTED',
                  label: 'REVISION_REQUESTED — Hold for revision',
                },
                { value: 'REJECTED', label: 'REJECTED — Block campaign execution' },
              ]}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Input
              label="Proposed budget (₹)"
              type="number"
              min={0}
              step={500}
              monospace
              required
              value={formState.total_budget}
              onChange={(e) =>
                updateField('total_budget', Math.max(0, Number(e.target.value) || 0))
              }
            />
            <Input
              label="Campaign duration (days)"
              type="number"
              min={1}
              max={365}
              monospace
              required
              value={formState.campaign_duration_days}
              onChange={(e) =>
                updateField('campaign_duration_days', Math.max(1, Number(e.target.value) || 1))
              }
            />
            <Input
              label="Registration target"
              type="number"
              min={1}
              monospace
              required
              value={formState.target_registrations}
              onChange={(e) =>
                updateField('target_registrations', Math.max(1, Number(e.target.value) || 1))
              }
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <p className="text-xs text-text-secondary">
              CodeUp Academy inputs are demo assumptions. No real ad spend or live emails are sent.
            </p>
            <Button
              type="submit"
              variant="primary"
              isLoading={isRunningWorkflow}
              leftIcon={<Play className="h-4 w-4" />}
            >
              Run Multi-Agent Workflow
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
