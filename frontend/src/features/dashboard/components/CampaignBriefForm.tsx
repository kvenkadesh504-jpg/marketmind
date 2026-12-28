import { Play } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useToast } from '@/app/useToast';
import { useWorkflow } from '@/app/useWorkflow';
import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Select,
} from '@/components/ui';
import type { ApprovalDecision, BusinessGoalInputPayload } from '@/types';

const BLANK_INPUT: BusinessGoalInputPayload = {
  business_name: '',
  industry: '',
  product_or_offer: '',
  location: '',
  target_audience: '',
  campaign_goal: '',
  campaign_duration_days: 30,
  total_budget: 0,
  target_registrations: 100,
  primary_conversion: 'Completed sign-up or lead form',
  secondary_conversion: 'General enquiry',
  brand_tone: 'Professional, clear, helpful, honest',
  approved_claims: [],
  prohibited_claims: [
    'Guaranteed jobs, placements, income, or outcomes',
    'Unverified certifications or accreditations',
    'Invented testimonials, ratings, partnerships, or discounts',
    'Invented statistics, unsupported superlatives, or false urgency',
  ],
  human_approval_decision: 'PENDING',
};

export function CampaignBriefForm() {
  const { notify } = useToast();
  const { isRunningWorkflow, startWorkflow } = useWorkflow();
  const [formState, setFormState] = useState<BusinessGoalInputPayload>(BLANK_INPUT);
  const [validationError, setValidationError] = useState<string | null>(null);

  const updateField = <K extends keyof BusinessGoalInputPayload>(
    key: K,
    value: BusinessGoalInputPayload[K],
  ) => {
    setValidationError(null);
    setFormState((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned: BusinessGoalInputPayload = {
      ...formState,
      business_name: formState.business_name.trim(),
      industry: formState.industry.trim() || 'General Business',
      location: formState.location.trim(),
      product_or_offer: formState.product_or_offer.trim(),
      target_audience: formState.target_audience.trim(),
      campaign_goal: formState.campaign_goal.trim(),
    };

    if (
      !cleaned.business_name ||
      !cleaned.location ||
      !cleaned.product_or_offer ||
      !cleaned.target_audience ||
      !cleaned.campaign_goal
    ) {
      setValidationError(
        'Please fill in all required business and campaign fields before running.',
      );
      return;
    }

    const created = await startWorkflow(cleaned);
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
            <CardTitle>Campaign Brief</CardTitle>
            <CardDescription>
              Enter your business details, budget, schedule, and approval mode to run the six-agent
              workflow.
            </CardDescription>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={(e) => void handleSubmit(e)} className="flex w-full min-w-0 flex-col gap-4">
          {validationError && (
            <p
              role="alert"
              className="rounded-[4px] border border-rose/40 bg-[var(--mm-rose-soft)] px-3 py-2 text-xs text-[var(--mm-rose-text)]"
            >
              {validationError}
            </p>
          )}

          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <Input
              label="Business name"
              placeholder="Enter your business name"
              required
              value={formState.business_name}
              onChange={(e) => updateField('business_name', e.target.value)}
            />
            <Input
              label="Industry"
              placeholder="e.g., Retail, SaaS, Education, Healthcare"
              value={formState.industry}
              onChange={(e) => updateField('industry', e.target.value)}
            />
            <Input
              label="Location"
              placeholder="e.g., City, State / Country"
              required
              value={formState.location}
              onChange={(e) => updateField('location', e.target.value)}
            />
            <Input
              label="Product or offer"
              placeholder="e.g., Core product, service, or campaign offer"
              required
              value={formState.product_or_offer}
              onChange={(e) => updateField('product_or_offer', e.target.value)}
            />
            <div className="md:col-span-2">
              <Input
                label="Target audience"
                placeholder="e.g., Primary customer segment you want to reach"
                required
                value={formState.target_audience}
                onChange={(e) => updateField('target_audience', e.target.value)}
              />
            </div>
          </div>

          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <Input
              label="Campaign goal"
              placeholder="e.g., Generate 100 qualified leads within 30 days"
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
                { value: 'PENDING', label: 'PENDING — Pause at Human Approval checkpoint' },
                { value: 'APPROVED', label: 'APPROVED — Run full 6-agent simulation' },
                {
                  value: 'REVISION_REQUESTED',
                  label: 'REVISION_REQUESTED — Hold for revision',
                },
                { value: 'REJECTED', label: 'REJECTED — Block campaign execution' },
              ]}
            />
          </div>

          <div className="grid min-w-0 gap-4 sm:grid-cols-3">
            <Input
              label="Proposed budget (₹)"
              type="number"
              min={0}
              step={500}
              placeholder="e.g., 10000"
              monospace
              required
              value={formState.total_budget || ''}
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
              label="Target conversions"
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
              Simulation only. No real advertising spend or live emails are sent.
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
