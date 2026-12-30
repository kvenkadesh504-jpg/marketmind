import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Play,
  RotateCcw,
  Save,
} from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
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
} from '@/components/ui';
import { formatBrandGuardStatus, formatWorkflowStatus } from '@/lib';
import { marketmindApi } from '@/services/api';
import { MAX_CAMPAIGN_BUDGET, MIN_CAMPAIGN_BUDGET } from '@/types/api';
import type { BusinessGoalInputPayload, CampaignBriefResponse } from '@/types';

const DEFAULT_PROHIBITED_CLAIMS = [
  'Guaranteed jobs, placements, income, or outcomes',
  'Unverified certifications or accreditations',
  'Invented testimonials, ratings, partnerships, or discounts',
  'Invented statistics, unsupported superlatives, or false urgency',
];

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
  prohibited_claims: DEFAULT_PROHIBITED_CLAIMS,
  custom_brand_notes: '',
  human_approval_decision: 'PENDING',
};

const BRIEF_STEPS = [
  { id: 1, title: 'Business' },
  { id: 2, title: 'Audience & Goal' },
  { id: 3, title: 'Budget & Brand Rules' },
] as const;

function parseListInput(raw: string): string[] {
  return raw
    .split(/\r?\n|,/)
    .map((item) => item.trim())
    .filter(Boolean);
}

interface CampaignBriefFormProps {
  onBriefSaved?: (brief: CampaignBriefResponse) => void;
}

export function CampaignBriefForm({ onBriefSaved }: CampaignBriefFormProps) {
  const { notify } = useToast();
  const { isRunningWorkflow, startWorkflow } = useWorkflow();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [formState, setFormState] = useState<BusinessGoalInputPayload>(BLANK_INPUT);
  const [approvedText, setApprovedText] = useState('');
  const [prohibitedText, setProhibitedText] = useState(DEFAULT_PROHIBITED_CLAIMS.join('\n'));
  const [customNotes, setCustomNotes] = useState('');
  const [brandRulesOpen, setBrandRulesOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [savedCampaignId, setSavedCampaignId] = useState<string | null>(null);
  const [persistenceStatus, setPersistenceStatus] = useState<
    'idle' | 'loading' | 'saving' | 'saved' | 'error'
  >('loading');
  const [persistenceMessage, setPersistenceMessage] = useState<string | null>(null);
  const [lastCreated, setLastCreated] = useState<{
    businessName: string;
    status: string;
    guard: string;
  } | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadLatestBrief() {
      setPersistenceStatus('loading');
      try {
        const latest = await marketmindApi.getLatestCampaignBrief(controller.signal);
        if (latest && !controller.signal.aborted) {
          setSavedCampaignId(latest.campaign_id);
          setFormState({
            business_name: latest.business_name,
            industry: latest.industry,
            product_or_offer: latest.product_or_offer,
            location: latest.location,
            target_audience: latest.target_audience,
            campaign_goal: latest.campaign_goal,
            campaign_duration_days: latest.campaign_duration_days,
            total_budget: latest.total_budget,
            target_registrations: latest.target_conversions,
            primary_conversion: latest.primary_conversion,
            secondary_conversion: latest.secondary_conversion,
            brand_tone: latest.brand_tone,
            approved_claims: latest.approved_claims,
            prohibited_claims: latest.prohibited_claims,
            custom_brand_notes: latest.custom_brand_notes,
            human_approval_decision: 'PENDING',
          });
          setApprovedText(latest.approved_claims.join('\n'));
          setProhibitedText(
            latest.prohibited_claims.length > 0
              ? latest.prohibited_claims.join('\n')
              : DEFAULT_PROHIBITED_CLAIMS.join('\n'),
          );
          setCustomNotes(latest.custom_brand_notes);
          setPersistenceStatus('saved');
          setPersistenceMessage(`Loaded (${latest.business_name})`);
          onBriefSaved?.(latest);
        } else if (!controller.signal.aborted) {
          setPersistenceStatus('idle');
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setPersistenceStatus('error');
          setPersistenceMessage(
            err instanceof Error ? err.message : 'Unable to load saved Campaign Brief.',
          );
        }
      }
    }
    void loadLatestBrief();
    return () => controller.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateField = <K extends keyof BusinessGoalInputPayload>(
    key: K,
    value: BusinessGoalInputPayload[K],
  ) => {
    setValidationError(null);
    setFormState((prev) => ({ ...prev, [key]: value }));
  };

  const handleReset = () => {
    setSavedCampaignId(null);
    setStep(1);
    setFormState(BLANK_INPUT);
    setApprovedText('');
    setProhibitedText(DEFAULT_PROHIBITED_CLAIMS.join('\n'));
    setCustomNotes('');
    setValidationError(null);
    setLastCreated(null);
    setPersistenceStatus('idle');
    setPersistenceMessage('New brief');
  };

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    setValidationError(null);
    if (targetStep === 1) {
      if (
        !formState.business_name.trim() ||
        !formState.location.trim() ||
        !formState.product_or_offer.trim()
      ) {
        setValidationError('Please enter Business name, Location, and Product or offer.');
        return false;
      }
    }
    if (targetStep === 2) {
      if (!formState.target_audience.trim() || !formState.campaign_goal.trim()) {
        setValidationError('Please enter Target audience and Campaign goal.');
        return false;
      }
    }
    return true;
  };

  const buildValidatedInput = (): BusinessGoalInputPayload | null => {
    const cleaned: BusinessGoalInputPayload = {
      ...formState,
      business_name: formState.business_name.trim(),
      industry: formState.industry.trim() || 'General Business',
      location: formState.location.trim(),
      product_or_offer: formState.product_or_offer.trim(),
      target_audience: formState.target_audience.trim(),
      campaign_goal: formState.campaign_goal.trim(),
      brand_tone: formState.brand_tone.trim() || 'Professional, clear, helpful, honest',
      primary_conversion: formState.primary_conversion.trim() || 'Completed sign-up or lead form',
      secondary_conversion: formState.secondary_conversion.trim() || 'General enquiry',
      approved_claims: parseListInput(approvedText),
      prohibited_claims: parseListInput(prohibitedText),
      custom_brand_notes: customNotes.trim(),
      human_approval_decision: 'PENDING',
    };

    if (
      !cleaned.business_name ||
      !cleaned.location ||
      !cleaned.product_or_offer ||
      !cleaned.target_audience ||
      !cleaned.campaign_goal
    ) {
      setValidationError(
        'Please complete Business name, Location, Product or offer, Target audience, and Campaign goal.',
      );
      return null;
    }

    if (
      !Number.isFinite(cleaned.total_budget) ||
      cleaned.total_budget < MIN_CAMPAIGN_BUDGET ||
      cleaned.total_budget > MAX_CAMPAIGN_BUDGET
    ) {
      setValidationError(
        `Proposed campaign budget must be between ₹${MIN_CAMPAIGN_BUDGET.toLocaleString('en-IN')} and ₹${MAX_CAMPAIGN_BUDGET.toLocaleString('en-IN')}.`,
      );
      return null;
    }

    return cleaned;
  };

  const persistBrief = async (
    cleaned: BusinessGoalInputPayload,
    autoAnalyze: boolean,
  ): Promise<CampaignBriefResponse | null> => {
    setPersistenceStatus('saving');
    setPersistenceMessage(autoAnalyze ? 'Saving & analyzing...' : 'Saving draft...');
    try {
      const payload = {
        business_name: cleaned.business_name,
        industry: cleaned.industry,
        location: cleaned.location,
        product_or_offer: cleaned.product_or_offer,
        target_audience: cleaned.target_audience,
        campaign_goal: cleaned.campaign_goal,
        total_budget: cleaned.total_budget,
        campaign_duration_days: cleaned.campaign_duration_days,
        target_conversions: cleaned.target_registrations,
        brand_tone: cleaned.brand_tone,
        primary_conversion: cleaned.primary_conversion,
        secondary_conversion: cleaned.secondary_conversion,
        approved_claims: cleaned.approved_claims,
        prohibited_claims: cleaned.prohibited_claims,
        custom_brand_notes: cleaned.custom_brand_notes ?? '',
        auto_analyze: autoAnalyze,
      };
      const saved = savedCampaignId
        ? await marketmindApi.updateCampaignBrief(savedCampaignId, payload)
        : await marketmindApi.createCampaignBrief(payload);
      setSavedCampaignId(saved.campaign_id);
      setPersistenceStatus('saved');
      setPersistenceMessage(`Saved (${saved.business_name})`);
      onBriefSaved?.(saved);
      return saved;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save Campaign Brief.';
      setPersistenceStatus('error');
      setPersistenceMessage(msg);
      notify({
        title: 'Failed to save Campaign Brief',
        description: msg,
        variant: 'error',
      });
      return null;
    }
  };

  const handleSaveDraft = async () => {
    const cleaned = buildValidatedInput();
    if (!cleaned) return;
    const saved = await persistBrief(cleaned, false);
    if (saved) {
      notify({
        title: 'Campaign Brief saved',
        description: `${saved.business_name} saved to SQLite.`,
        variant: 'success',
      });
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = buildValidatedInput();
    if (!cleaned) return;

    await persistBrief(cleaned, true);

    const created = await startWorkflow(cleaned);
    if (created) {
      const statusLabel = formatWorkflowStatus(created.workflow_status);
      const guardLabel = formatBrandGuardStatus(
        created.brand_guard_output?.overall_status ?? 'PENDING',
      );
      setLastCreated({
        businessName: created.business_name,
        status: statusLabel,
        guard: guardLabel,
      });
      notify({
        title: `Campaign ready for review: ${created.business_name}`,
        description: `Status: ${statusLabel} · Brand Guard: ${guardLabel}`,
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
            <CardDescription>Step {step} of 3 · Fill in your campaign details</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {persistenceStatus !== 'idle' && (
              <Badge
                variant={
                  persistenceStatus === 'saved'
                    ? 'emerald'
                    : persistenceStatus === 'error'
                      ? 'danger'
                      : 'info'
                }
              >
                {persistenceStatus === 'loading'
                  ? 'Loading...'
                  : persistenceStatus === 'saving'
                    ? 'Saving...'
                    : (persistenceMessage ?? 'Saved')}
              </Badge>
            )}
            <Button
              type="button"
              variant="ghost"
              size="sm"
              leftIcon={<RotateCcw className="h-3.5 w-3.5" />}
              onClick={handleReset}
            >
              New Brief
            </Button>
          </div>
        </div>

        {/* 3-Step Indicator */}
        <div className="mt-4 grid grid-cols-3 gap-2">
          {BRIEF_STEPS.map((item) => {
            const isActive = step === item.id;
            const isCompleted = step > item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id < step || validateStep(step)) {
                    setStep(item.id);
                  }
                }}
                className={`flex items-center gap-2 rounded-[5px] border px-3 py-2 text-left text-xs font-medium transition-colors cursor-pointer ${
                  isActive
                    ? 'border-cobalt bg-cobalt/10 text-text-primary'
                    : isCompleted
                      ? 'border-emerald/40 bg-[var(--mm-sage-soft)] text-[var(--mm-sage-text)]'
                      : 'border-deep-blue bg-surface-elevated/50 text-text-secondary hover:text-text-primary'
                }`}
              >
                <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-current font-mono text-[11px]">
                  {item.id}
                </span>
                <span className="truncate">{item.title}</span>
              </button>
            );
          })}
        </div>
      </CardHeader>

      <CardContent>
        <form onSubmit={(e) => void handleSubmit(e)} className="flex w-full min-w-0 flex-col gap-5">
          {validationError && (
            <p
              role="alert"
              className="rounded-[4px] border border-rose/40 bg-[var(--mm-rose-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-rose-text)]"
            >
              {validationError}
            </p>
          )}

          {lastCreated && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-emerald/40 bg-[var(--mm-sage-soft)] px-4 py-3 text-xs text-[var(--mm-sage-text)]">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
                <span>
                  Campaign generated for <strong>{lastCreated.businessName}</strong> ·{' '}
                  {lastCreated.status} · Brand Guard: {lastCreated.guard}
                </span>
              </div>
              <Link
                to="/workflow"
                className="inline-flex items-center gap-1 font-semibold text-text-primary hover:underline"
              >
                Review &amp; Approve
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Link>
            </div>
          )}

          {/* STEP 1: BUSINESS */}
          {step === 1 && (
            <div className="grid min-w-0 gap-4 md:grid-cols-2">
              <Input
                label="Business name"
                placeholder="e.g., Horizon Coffee Roasters"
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
                label="Location / Market"
                placeholder="e.g., Bengaluru, Karnataka"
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
            </div>
          )}

          {/* STEP 2: AUDIENCE & GOAL */}
          {step === 2 && (
            <div className="grid min-w-0 gap-4 md:grid-cols-2">
              <div className="md:col-span-2">
                <Input
                  label="Target audience"
                  placeholder="e.g., Remote founders and design teams aged 25–42"
                  required
                  value={formState.target_audience}
                  onChange={(e) => updateField('target_audience', e.target.value)}
                />
              </div>
              <Input
                label="Campaign goal"
                placeholder="e.g., Generate 100 qualified leads within 30 days"
                required
                value={formState.campaign_goal}
                onChange={(e) => updateField('campaign_goal', e.target.value)}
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
          )}

          {/* STEP 3: BUDGET & BRAND RULES */}
          {step === 3 && (
            <div className="flex flex-col gap-4">
              <div className="grid min-w-0 gap-4 sm:grid-cols-2">
                <Input
                  label="Proposed budget (₹)"
                  type="number"
                  min={MIN_CAMPAIGN_BUDGET}
                  max={MAX_CAMPAIGN_BUDGET}
                  step="any"
                  placeholder="e.g., 12000"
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
              </div>

              <div className="rounded-[5px] border border-deep-blue bg-canvas/50">
                <button
                  type="button"
                  onClick={() => setBrandRulesOpen((prev) => !prev)}
                  aria-expanded={brandRulesOpen}
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-xs font-medium text-text-secondary transition-colors hover:text-text-primary cursor-pointer"
                >
                  <span>Optional brand tone, claims &amp; notes</span>
                  <ChevronDown
                    className={`h-4 w-4 transition-transform duration-150 ${brandRulesOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {brandRulesOpen && (
                  <div className="grid gap-4 border-t border-deep-blue p-4 md:grid-cols-2">
                    <Input
                      label="Brand tone"
                      placeholder="e.g., Clear, confident, warm"
                      value={formState.brand_tone}
                      onChange={(e) => updateField('brand_tone', e.target.value)}
                    />
                    <Input
                      label="Primary conversion action"
                      placeholder="e.g., Completed sign-up or demo booking"
                      value={formState.primary_conversion}
                      onChange={(e) => updateField('primary_conversion', e.target.value)}
                    />
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="brief-approved-claims"
                        className="text-xs font-medium text-text-secondary"
                      >
                        Approved claims (one per line)
                      </label>
                      <textarea
                        id="brief-approved-claims"
                        rows={3}
                        value={approvedText}
                        onChange={(e) => setApprovedText(e.target.value)}
                        placeholder="Add verified facts Brand Guard should allow..."
                        className="w-full rounded-[4px] border border-[var(--mm-border-strong)] bg-surface px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-cobalt focus:outline-none focus:ring-2 focus:ring-cobalt/20"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label
                        htmlFor="brief-prohibited-claims"
                        className="text-xs font-medium text-text-secondary"
                      >
                        Prohibited claims (one per line)
                      </label>
                      <textarea
                        id="brief-prohibited-claims"
                        rows={3}
                        value={prohibitedText}
                        onChange={(e) => setProhibitedText(e.target.value)}
                        className="w-full rounded-[4px] border border-[var(--mm-border-strong)] bg-surface px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-cobalt focus:outline-none focus:ring-2 focus:ring-cobalt/20"
                      />
                    </div>
                    <div className="flex flex-col gap-1.5 md:col-span-2">
                      <label
                        htmlFor="brief-custom-notes"
                        className="text-xs font-medium text-text-secondary"
                      >
                        Custom brand guide or notes (optional)
                      </label>
                      <textarea
                        id="brief-custom-notes"
                        rows={2}
                        value={customNotes}
                        onChange={(e) => setCustomNotes(e.target.value)}
                        placeholder="Brand voice rules or verified product facts..."
                        className="w-full rounded-[4px] border border-[var(--mm-border-strong)] bg-surface px-3 py-2 text-xs text-text-primary placeholder:text-text-muted focus:border-cobalt focus:outline-none focus:ring-2 focus:ring-cobalt/20"
                      />
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Step Footer Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-deep-blue pt-4">
            <div className="flex items-center gap-2">
              {step > 1 && (
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
                  onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
                >
                  Back
                </Button>
              )}
              <Button
                type="button"
                variant="ghost"
                size="sm"
                isLoading={persistenceStatus === 'saving'}
                leftIcon={<Save className="h-3.5 w-3.5" />}
                onClick={() => void handleSaveDraft()}
              >
                Save Draft
              </Button>
            </div>

            {step < 3 ? (
              <Button
                type="button"
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
                onClick={() => {
                  if (validateStep(step)) {
                    setStep((s) => (s === 1 ? 2 : 3));
                  }
                }}
              >
                Next
              </Button>
            ) : (
              <Button
                type="submit"
                variant="primary"
                isLoading={isRunningWorkflow || persistenceStatus === 'saving'}
                leftIcon={<Play className="h-4 w-4" />}
              >
                Generate Marketing Plan
              </Button>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
