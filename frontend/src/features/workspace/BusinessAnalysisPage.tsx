import { useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowRight, CheckCircle2, FileEdit, Loader2, Play, RefreshCw } from 'lucide-react';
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
} from '@/components/ui';
import {
  clearActiveCampaignId,
  formatBrandGuardStatus,
  formatInrCurrency,
  formatWorkflowStatus,
  getActiveCampaignId,
  setActiveCampaignId,
} from '@/lib';
import { ApiError, marketmindApi } from '@/services/api';
import type { BusinessGoalInputPayload, CampaignBriefResponse } from '@/types';
import { BusinessAnalysisDashboard } from './BusinessAnalysisDashboard';

export function BusinessAnalysisPage() {
  const [searchParams] = useSearchParams();
  const location = useLocation();
  const navigate = useNavigate();
  const { notify } = useToast();
  const { activeRun, apiError, isRunningWorkflow, startWorkflow } = useWorkflow();

  const [brief, setBrief] = useState<CampaignBriefResponse | null>(null);
  const [savedBriefs, setSavedBriefs] = useState<CampaignBriefResponse[]>([]);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [loadError, setLoadError] = useState<{ campaignId: string; message: string } | null>(null);
  const [isRetryingAnalysis, setIsRetryingAnalysis] = useState(false);
  const [launchedRunBusiness, setLaunchedRunBusiness] = useState<{
    campaignId: string;
    businessName: string;
    status: string;
    guard: string;
  } | null>(null);

  const [reloadNonce, setReloadNonce] = useState(0);
  const analysisInFlightIdRef = useRef<string | null>(null);
  const autoRanForKeyRef = useRef<string | null>(null);

  const shouldAutoRunFromNav = Boolean(
    (location.state as { autoRunAnalysis?: boolean } | null)?.autoRunAnalysis,
  );
  const urlCampaignId = searchParams.get('campaignId');
  const storedCampaignId = getActiveCampaignId();
  const requestedCampaignId = urlCampaignId || storedCampaignId || null;

  const activeBrief =
    requestedCampaignId && brief?.campaign_id === requestedCampaignId ? brief : null;
  const activeLoadError =
    requestedCampaignId && loadError?.campaignId === requestedCampaignId ? loadError.message : null;
  const isLoading = Boolean(requestedCampaignId) && !activeBrief && !activeLoadError;
  const activeLaunchedRun =
    requestedCampaignId && launchedRunBusiness?.campaignId === requestedCampaignId
      ? launchedRunBusiness
      : null;

  useEffect(() => {
    const controller = new AbortController();
    void marketmindApi
      .listCampaignBriefs(25, controller.signal)
      .then((list) => {
        if (!controller.signal.aborted) {
          setSavedBriefs(list);
        }
      })
      .catch(() => {
        // Non-blocking: selector simply stays empty if list fails.
      });
    return () => controller.abort();
  }, [activeBrief?.campaign_id, reloadNonce]);

  useEffect(() => {
    if (!requestedCampaignId) {
      return;
    }

    const controller = new AbortController();
    const targetId = requestedCampaignId;

    async function fetchBriefAndAnalyze() {
      try {
        const loaded = await marketmindApi.getCampaignBrief(targetId, controller.signal);
        if (controller.signal.aborted) return;

        if (loaded.campaign_id !== targetId) {
          throw new Error('Campaign ID mismatch in Business Analysis response.');
        }

        setBrief(loaded);
        setLoadError(null);
        setActiveCampaignId(loaded.campaign_id);

        const autoRunKey = `${location.key}:${loaded.campaign_id}`;
        const needsAutoAnalysis =
          (!loaded.analysis && !loaded.analysis_error) ||
          (shouldAutoRunFromNav && autoRanForKeyRef.current !== autoRunKey);

        if (needsAutoAnalysis && analysisInFlightIdRef.current !== loaded.campaign_id) {
          analysisInFlightIdRef.current = loaded.campaign_id;
          autoRanForKeyRef.current = autoRunKey;
          setIsAnalyzing(true);
          try {
            const analyzed = await marketmindApi.retryCampaignBriefAnalysis(loaded.campaign_id);
            if (!controller.signal.aborted && analyzed.campaign_id === targetId) {
              setBrief(analyzed);
            }
          } catch (err) {
            if (!controller.signal.aborted) {
              const msg = err instanceof Error ? err.message : 'Unable to run Business Analysis.';
              setBrief((prev) =>
                prev && prev.campaign_id === targetId
                  ? { ...prev, analysis: null, analysis_error: msg }
                  : prev,
              );
            }
          } finally {
            analysisInFlightIdRef.current = null;
            if (!controller.signal.aborted) {
              setIsAnalyzing(false);
            }
          }
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          if (err instanceof ApiError && err.status === 404 && !urlCampaignId) {
            clearActiveCampaignId();
          }
          setLoadError({
            campaignId: targetId,
            message:
              err instanceof Error
                ? err.message
                : 'Unable to load Campaign Brief and Business Analysis.',
          });
        }
      }
    }

    void fetchBriefAndAnalyze();
    return () => controller.abort();
  }, [requestedCampaignId, urlCampaignId, reloadNonce, location.key, shouldAutoRunFromNav]);

  const handleRetryAnalysis = async (campaignId: string) => {
    if (isRetryingAnalysis || analysisInFlightIdRef.current === campaignId) return;
    analysisInFlightIdRef.current = campaignId;
    setIsRetryingAnalysis(true);
    try {
      const updated = await marketmindApi.retryCampaignBriefAnalysis(campaignId);
      if (updated.campaign_id === campaignId) {
        setBrief(updated);
      }
      notify({
        title: 'Business analysis updated',
        description: updated.analysis?.analysis_note ?? 'Analysis complete.',
        variant: 'success',
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to run analysis.';
      setBrief((prev) =>
        prev && prev.campaign_id === campaignId ? { ...prev, analysis_error: msg } : prev,
      );
      notify({
        title: 'Business analysis retry failed',
        description: msg,
        variant: 'error',
      });
    } finally {
      analysisInFlightIdRef.current = null;
      setIsRetryingAnalysis(false);
    }
  };

  const handleReopenCampaign = (campaignId: string) => {
    if (!campaignId) return;
    setActiveCampaignId(campaignId);
    void navigate(`/business-analysis?campaignId=${encodeURIComponent(campaignId)}`);
  };

  const handleProceedToMarketResearch = async () => {
    if (!activeBrief || !activeBrief.analysis || isRunningWorkflow) return;

    const payload: BusinessGoalInputPayload = {
      business_name: activeBrief.business_name,
      industry: activeBrief.industry,
      product_or_offer: activeBrief.product_or_offer,
      location: activeBrief.location,
      target_audience: activeBrief.target_audience,
      campaign_goal: activeBrief.campaign_goal,
      campaign_duration_days: activeBrief.campaign_duration_days,
      total_budget: activeBrief.total_budget,
      target_registrations: activeBrief.target_conversions,
      primary_conversion: activeBrief.primary_conversion,
      secondary_conversion: activeBrief.secondary_conversion,
      brand_tone: activeBrief.brand_tone,
      approved_claims: activeBrief.approved_claims,
      prohibited_claims: activeBrief.prohibited_claims,
      custom_brand_notes: activeBrief.custom_brand_notes,
      campaign_id: activeBrief.campaign_id,
      business_analysis: activeBrief.analysis,
      human_approval_decision: 'PENDING',
    };

    const created = await startWorkflow(payload);
    if (created) {
      const statusLabel = formatWorkflowStatus(created.workflow_status);
      const guardLabel = formatBrandGuardStatus(
        created.brand_guard_output?.overall_status ?? 'PENDING',
      );
      setLaunchedRunBusiness({
        campaignId: activeBrief.campaign_id,
        businessName: created.business_name,
        status: statusLabel,
        guard: guardLabel,
      });
      notify({
        title: `Market Research & workflow started: ${created.business_name}`,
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
    <div className="flex flex-col gap-5">
      <PageHeader
        title="Business Analysis"
        description="Automatic 8-section business, audience, problem, budget breakdown, and initial strategy analysis for your submitted Campaign Brief."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {savedBriefs.length > 0 && (
              <label className="inline-flex items-center gap-2 rounded-[4px] border border-deep-blue bg-surface px-2.5 py-1.5 text-xs text-text-secondary">
                <span>Saved Campaigns:</span>
                <select
                  aria-label="Reopen saved campaign"
                  value={requestedCampaignId ?? ''}
                  onChange={(e) => handleReopenCampaign(e.target.value)}
                  className="bg-transparent font-medium text-text-primary focus:outline-none cursor-pointer"
                >
                  <option value="" disabled>
                    Select campaign...
                  </option>
                  {savedBriefs.map((item) => (
                    <option key={item.campaign_id} value={item.campaign_id}>
                      {item.business_name} ({item.location})
                    </option>
                  ))}
                </select>
              </label>
            )}
            <Link
              to={
                activeBrief
                  ? `/new-campaign?campaignId=${encodeURIComponent(activeBrief.campaign_id)}`
                  : '/new-campaign'
              }
            >
              <Button variant="outline" size="sm" leftIcon={<FileEdit className="h-3.5 w-3.5" />}>
                {activeBrief ? 'Edit Campaign Brief' : 'New Campaign Brief'}
              </Button>
            </Link>
            {activeRun && (
              <Link to="/workflow">
                <Button
                  variant="secondary"
                  size="sm"
                  rightIcon={<ArrowRight className="h-4 w-4" />}
                >
                  Open Active Campaign
                </Button>
              </Link>
            )}
          </div>
        }
      />

      {activeLoadError && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Unable to Load Business Analysis</CardTitle>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                  onClick={() => {
                    setLoadError(null);
                    setReloadNonce((n) => n + 1);
                  }}
                >
                  Retry
                </Button>
                <Link to="/new-campaign">
                  <Button variant="primary" size="sm">
                    Create New Campaign Brief
                  </Button>
                </Link>
              </div>
            </div>
            <CardDescription>{activeLoadError}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {!requestedCampaignId && !isLoading && !activeLoadError && (
        <Card>
          <CardHeader>
            <CardTitle>No Active Campaign Selected</CardTitle>
            <CardDescription>Please create and submit a Campaign Brief first.</CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/new-campaign">
              <Button variant="primary" size="sm" rightIcon={<ArrowRight className="h-4 w-4" />}>
                Create Campaign Brief
              </Button>
            </Link>
          </CardContent>
        </Card>
      )}

      {activeBrief && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <CardTitle>Submitted Campaign Brief · {activeBrief.business_name}</CardTitle>
                <CardDescription>
                  Campaign ID: <span className="font-mono">{activeBrief.campaign_id}</span>
                </CardDescription>
              </div>
              <Badge
                variant={
                  isAnalyzing
                    ? 'info'
                    : activeBrief.analysis
                      ? 'emerald'
                      : activeBrief.analysis_error
                        ? 'danger'
                        : 'warning'
                }
              >
                {isAnalyzing
                  ? 'Running Analysis...'
                  : activeBrief.analysis
                    ? 'Analysis Ready'
                    : activeBrief.analysis_error
                      ? 'Analysis Error'
                      : 'Analysis Pending'}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <p className="text-text-secondary">Industry</p>
                <p className="mt-0.5 font-medium text-text-primary">{activeBrief.industry}</p>
              </div>
              <div>
                <p className="text-text-secondary">Location / Market</p>
                <p className="mt-0.5 font-medium text-text-primary">{activeBrief.location}</p>
              </div>
              <div>
                <p className="text-text-secondary">Budget &amp; Duration</p>
                <p className="mt-0.5 font-mono font-medium text-text-primary">
                  {formatInrCurrency(activeBrief.total_budget)} ·{' '}
                  {activeBrief.campaign_duration_days} days
                </p>
              </div>
              <div>
                <p className="text-text-secondary">Target Conversions</p>
                <p className="mt-0.5 font-mono font-medium text-text-primary">
                  {activeBrief.target_conversions}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-text-secondary">Product / Offer</p>
                <p className="mt-0.5 font-medium text-text-primary">
                  {activeBrief.product_or_offer}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-text-secondary">Target Audience</p>
                <p className="mt-0.5 font-medium text-text-primary">
                  {activeBrief.target_audience}
                </p>
              </div>
              <div className="sm:col-span-2 lg:col-span-4">
                <p className="text-text-secondary">Campaign Goal</p>
                <p className="mt-0.5 font-medium text-text-primary">{activeBrief.campaign_goal}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {isAnalyzing && (
        <div
          aria-live="polite"
          className="flex items-center gap-2 rounded-[5px] border border-cobalt/30 bg-cobalt/10 px-4 py-3 text-xs text-text-primary"
        >
          <Loader2 className="h-4 w-4 animate-spin text-cobalt shrink-0" aria-hidden="true" />
          <span>Running Business Analysis for your submitted Campaign Brief...</span>
        </div>
      )}

      {requestedCampaignId && (isLoading || isAnalyzing || activeBrief) && (
        <BusinessAnalysisDashboard
          brief={activeBrief}
          isLoading={isLoading || isAnalyzing}
          isRetrying={isRetryingAnalysis}
          onRetryAnalysis={(id) => void handleRetryAnalysis(id)}
        />
      )}

      {activeBrief && (
        <Card>
          <CardContent className="flex flex-col gap-4 pt-5">
            {apiError && (
              <p
                role="alert"
                className="rounded-[4px] border border-rose/40 bg-[var(--mm-rose-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-rose-text)]"
              >
                {apiError}
              </p>
            )}

            {activeLaunchedRun && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-[5px] border border-emerald/40 bg-[var(--mm-sage-soft)] px-4 py-3 text-xs text-[var(--mm-sage-text)]">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald" aria-hidden="true" />
                  <span>
                    Market Research &amp; campaign workflow generated for{' '}
                    <strong>{activeLaunchedRun.businessName}</strong> · {activeLaunchedRun.status} ·
                    Brand Guard: {activeLaunchedRun.guard}
                  </span>
                </div>
                <Link
                  to="/workflow"
                  className="inline-flex items-center gap-1 font-semibold text-text-primary hover:underline"
                >
                  Open Campaign Workflow
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </Link>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-text-secondary">
                {activeBrief.analysis
                  ? 'Business Analysis is complete. Proceed to pass these brief details and analysis into Market Research and the multi-agent workflow.'
                  : 'Business Analysis must complete before proceeding to Market Research.'}
              </p>
              <Button
                type="button"
                variant="primary"
                size="md"
                disabled={!activeBrief.analysis}
                isLoading={isRunningWorkflow}
                leftIcon={<Play className="h-4 w-4" />}
                onClick={() => void handleProceedToMarketResearch()}
              >
                {isRunningWorkflow
                  ? 'Running Market Research & Workflow...'
                  : 'Proceed to Market Research'}
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
