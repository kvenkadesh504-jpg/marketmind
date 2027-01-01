import { ArrowLeft, Loader2, RefreshCw } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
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
  DataTable,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  type DataTableColumn,
} from '@/components/ui';
import { getActiveCampaignId } from '@/lib';
import { marketmindApi } from '@/services/api';
import type {
  ApiBrandGuardCheckItem,
  ApiChannelSplitItem,
  ApiCompetitorProfile,
  ApiContentVariant,
  ApiPersonaProfile,
  ApiSimulatedChannelRow,
  BusinessGoalInputPayload,
} from '@/types';

const competitorColumns: readonly DataTableColumn<ApiCompetitorProfile>[] = [
  {
    key: 'name',
    header: 'Competitor',
    className: 'whitespace-nowrap',
    render: (r) => <span className="font-medium text-text-primary">{r.competitor_name}</span>,
  },
  { key: 'audience', header: 'Target Audience', render: (r) => r.target_audience },
  { key: 'themes', header: 'Content Themes', render: (r) => r.content_themes },
  { key: 'offer', header: 'Public Offer', render: (r) => r.public_price_or_offer },
  {
    key: 'checked',
    header: 'Checked',
    className: 'whitespace-nowrap font-mono text-xs text-text-secondary',
    render: (r) => r.date_checked,
  },
];

const personaColumns: readonly DataTableColumn<ApiPersonaProfile>[] = [
  {
    key: 'persona',
    header: 'Persona',
    render: (r) => <span className="font-medium text-text-primary">{r.persona}</span>,
  },
  { key: 'age', header: 'Age', numeric: true, render: (r) => r.age_range },
  { key: 'need', header: 'Profile & Need', render: (r) => r.profile_and_need },
  { key: 'barrier', header: 'Barrier / Motivation', render: (r) => r.barrier_or_motivation },
  {
    key: 'status',
    header: 'Validation',
    render: (r) => (
      <Badge variant={r.validation_status === 'VALIDATED' ? 'emerald' : 'warning'}>
        {r.validation_status}
      </Badge>
    ),
  },
];

const splitColumns: readonly DataTableColumn<ApiChannelSplitItem>[] = [
  {
    key: 'channel',
    header: 'Channel',
    render: (r) => <span className="font-medium text-text-primary">{r.channel}</span>,
  },
  {
    key: 'budget',
    header: 'Budget (₹)',
    align: 'right',
    numeric: true,
    render: (r) => `₹${r.budget_inr.toLocaleString('en-IN')}`,
  },
  {
    key: 'share',
    header: 'Share',
    align: 'right',
    numeric: true,
    render: (r) => `${r.share_pct.toFixed(0)}%`,
  },
  { key: 'role', header: 'Role', render: (r) => r.role },
];

const variantColumns: readonly DataTableColumn<ApiContentVariant>[] = [
  {
    key: 'variant',
    header: 'Variant',
    numeric: true,
    render: (r) => <span className="font-medium text-text-primary">{r.ad_variant}</span>,
  },
  { key: 'angle', header: 'Angle', render: (r) => r.angle },
  { key: 'headline', header: 'Headline', render: (r) => r.headline },
  { key: 'body', header: 'Body Copy', render: (r) => r.body_copy },
  { key: 'cta', header: 'CTA', render: (r) => <Badge variant="info">{r.cta}</Badge> },
  {
    key: 'var',
    header: 'A/B Var',
    render: (r) => <span className="font-mono text-xs">{r.changed_variable}</span>,
  },
];

const guardColumns: readonly DataTableColumn<ApiBrandGuardCheckItem>[] = [
  { key: 'variant', header: 'Ad Variant', numeric: true, render: (r) => r.ad_variant },
  {
    key: 'decision',
    header: 'Decision',
    render: (r) => (
      <Badge
        variant={r.decision === 'PASS' ? 'emerald' : r.decision === 'REJECT' ? 'danger' : 'warning'}
      >
        {r.decision}
      </Badge>
    ),
  },
  { key: 'reasons', header: 'Audit Reasons', render: (r) => r.reasons.join(' ') },
];

const simColumns: readonly DataTableColumn<ApiSimulatedChannelRow>[] = [
  {
    key: 'channel',
    header: 'Channel',
    render: (r) => <span className="font-medium text-text-primary">{r.channel}</span>,
  },
  { key: 'variant', header: 'Variant', numeric: true, render: (r) => r.ad_variant },
  {
    key: 'impr',
    header: 'Impressions',
    align: 'right',
    numeric: true,
    render: (r) => r.impressions,
  },
  { key: 'clicks', header: 'Clicks', align: 'right', numeric: true, render: (r) => r.clicks },
  {
    key: 'regs',
    header: 'Registrations',
    align: 'right',
    numeric: true,
    render: (r) => r.registrations,
  },
  {
    key: 'spend',
    header: 'Spend (₹)',
    align: 'right',
    numeric: true,
    render: (r) => `₹${r.spend.toLocaleString('en-IN')}`,
  },
  {
    key: 'status',
    header: 'Status',
    render: (r) => <Badge variant="info">{r.data_status}</Badge>,
  },
];

export function AgentsWorkbenchPage() {
  const [searchParams] = useSearchParams();
  const { activeRun, runs, isRunningWorkflow, apiError, loadRun, startWorkflow } = useWorkflow();
  const [isSyncingCampaign, setIsSyncingCampaign] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [retryNonce, setRetryNonce] = useState(0);
  const triggeredForCampaignRef = useRef<string | null>(null);

  const activeCampaignId = searchParams.get('campaignId') || getActiveCampaignId();
  const displayRun = activeCampaignId
    ? activeRun?.campaign_id === activeCampaignId
      ? activeRun
      : null
    : activeRun;

  useEffect(() => {
    if (!activeCampaignId) return;
    if (activeRun?.campaign_id === activeCampaignId) return;

    const matchingRun = runs.find((r) => r.campaign_id === activeCampaignId);
    if (matchingRun) {
      void loadRun(matchingRun.run_id);
      return;
    }

    const triggerKey = `${activeCampaignId}:${retryNonce}`;
    if (triggeredForCampaignRef.current === triggerKey) return;
    triggeredForCampaignRef.current = triggerKey;

    const controller = new AbortController();
    async function triggerForCampaign(targetId: string) {
      setIsSyncingCampaign(true);
      setSyncError(null);
      try {
        const brief = await marketmindApi.getCampaignBrief(targetId, controller.signal);
        if (controller.signal.aborted) return;

        const payload: BusinessGoalInputPayload = {
          business_name: brief.business_name,
          industry: brief.industry,
          product_or_offer: brief.product_or_offer,
          location: brief.location,
          target_audience: brief.target_audience,
          campaign_goal: brief.campaign_goal,
          campaign_duration_days: brief.campaign_duration_days,
          total_budget: brief.total_budget,
          target_registrations: brief.target_conversions,
          primary_conversion: brief.primary_conversion,
          secondary_conversion: brief.secondary_conversion,
          brand_tone: brief.brand_tone,
          approved_claims: brief.approved_claims,
          prohibited_claims: brief.prohibited_claims,
          custom_brand_notes: brief.custom_brand_notes,
          campaign_id: brief.campaign_id,
          business_analysis: brief.analysis,
          human_approval_decision: 'PENDING',
        };
        const created = await startWorkflow(payload);
        if (!created && !controller.signal.aborted) {
          setSyncError('Unable to run Market Research for the active campaign.');
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setSyncError(
            err instanceof Error ? err.message : 'Unable to load active campaign for research.',
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsSyncingCampaign(false);
        }
      }
    }

    void triggerForCampaign(activeCampaignId);
    return () => controller.abort();
  }, [activeCampaignId, activeRun?.campaign_id, runs, retryNonce, loadRun, startWorkflow]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Agent Details"
        description="Deep-dive view of structured outputs, audience research, strategy splits, Brand Guard audits, and simulated execution results."
        meta={
          displayRun ? (
            <>
              <span className="font-medium text-text-primary">{displayRun.business_name}</span>
              <span>·</span>
              <span>{displayRun.location}</span>
            </>
          ) : undefined
        }
        actions={
          <Link to="/workflow">
            <Button variant="secondary" size="sm" leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}>
              Back to Strategy Workflow
            </Button>
          </Link>
        }
      />

      {(isSyncingCampaign || isRunningWorkflow) && !displayRun && (
        <div className="flex flex-col gap-4">
          <div
            aria-live="polite"
            className="flex items-center gap-2 rounded-[5px] border border-cobalt/30 bg-cobalt/10 px-4 py-3 text-xs text-text-primary"
          >
            <Loader2 className="h-4 w-4 animate-spin text-cobalt shrink-0" aria-hidden="true" />
            <span>Running Market Research for your active campaign...</span>
          </div>
          <Skeleton className="h-48" />
        </div>
      )}

      {(syncError || (activeCampaignId && apiError && !displayRun)) && (
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Market Research Unavailable</CardTitle>
              <Button
                variant="primary"
                size="sm"
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => {
                  setSyncError(null);
                  setRetryNonce((n) => n + 1);
                }}
              >
                Retry Market Research
              </Button>
            </div>
            <CardDescription>{syncError || apiError}</CardDescription>
          </CardHeader>
        </Card>
      )}

      {!isSyncingCampaign && !isRunningWorkflow && !syncError && !displayRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No active campaign run</CardTitle>
            <CardDescription>
              Create a campaign brief in Workspace or open a saved run from Reports.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Link to="/new-campaign">
              <Button variant="primary" size="sm">
                Create Campaign Brief
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        displayRun && (
          <Tabs defaultValue="research" variant="underline">
            <TabsList aria-label="Six agent output tabs">
              <TabsTrigger value="research">1. Research</TabsTrigger>
              <TabsTrigger value="customer">2. Customer Intel</TabsTrigger>
              <TabsTrigger value="strategy">3. Strategy</TabsTrigger>
              <TabsTrigger value="content">4. Content &amp; Guard</TabsTrigger>
              <TabsTrigger value="execution">5. Execution</TabsTrigger>
              <TabsTrigger value="analytics">6. Analytics</TabsTrigger>
            </TabsList>

            <TabsContent value="research">
              <div className="flex flex-col gap-4">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>Market Research Agent</CardTitle>
                      <Badge variant="violet">
                        {displayRun.research_output.data_label ?? 'Unverified Baseline'}
                      </Badge>
                    </div>
                    <CardDescription>{displayRun.research_output.summary}</CardDescription>
                  </CardHeader>
                  <CardContent className="flex flex-col gap-4">
                    {displayRun.research_output.notes && (
                      <div className="rounded-[5px] border border-amber/40 bg-[var(--mm-amber-soft)] px-3.5 py-2.5 text-xs text-[var(--mm-amber-text)]">
                        {displayRun.research_output.notes}
                      </div>
                    )}
                    <div className="grid gap-4 md:grid-cols-2">
                      <div className="rounded-lg border border-deep-blue bg-navy p-4">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                          Key Validation Questions
                        </h4>
                        <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-text-primary">
                          {(displayRun.research_output.key_questions_to_validate ?? []).map((q) => (
                            <li key={q}>{q}</li>
                          ))}
                        </ul>
                      </div>
                      <div className="rounded-lg border border-deep-blue bg-navy p-4">
                        <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                          Candidate Local Search Terms
                        </h4>
                        <div className="mt-2 flex flex-wrap gap-2">
                          {(displayRun.research_output.candidate_search_terms ?? []).map((term) => (
                            <Badge key={term} variant="neutral">
                              {term}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                    <DataTable
                      caption="Competitor baseline table"
                      columns={competitorColumns}
                      data={displayRun.research_output.competitors ?? []}
                      getRowKey={(r) => r.competitor_name}
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="customer">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Customer Intelligence Agent</CardTitle>
                    <Badge variant="violet">
                      {displayRun.customer_output.data_label ?? 'Business Input'}
                    </Badge>
                  </div>
                  <CardDescription>{displayRun.customer_output.priority_segment}</CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <DataTable
                    caption="Customer persona hypotheses"
                    columns={personaColumns}
                    data={displayRun.customer_output.personas ?? []}
                    getRowKey={(r) => r.persona}
                  />
                  <div className="grid gap-4 md:grid-cols-2">
                    <div className="rounded-lg border border-deep-blue bg-navy p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Barriers &amp; Objections
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-text-primary">
                        {(displayRun.customer_output.objections ?? []).map((o) => (
                          <li key={o}>{o}</li>
                        ))}
                      </ul>
                    </div>
                    <div className="rounded-lg border border-deep-blue bg-navy p-4">
                      <h4 className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
                        Messaging Guidelines
                      </h4>
                      <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-text-primary">
                        {(displayRun.customer_output.messaging_guidelines ?? []).map((m) => (
                          <li key={m}>{m}</li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="strategy">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Marketing Strategy Agent</CardTitle>
                    <Badge variant="violet">
                      {displayRun.strategy_output.data_label ?? 'Business Input'}
                    </Badge>
                  </div>
                  <CardDescription>
                    {displayRun.strategy_output.positioning_statement}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  {displayRun.strategy_output.feasibility_warning && (
                    <div className="rounded-lg border border-amber/40 bg-[var(--mm-amber-soft)] px-4 py-3 text-sm text-[var(--mm-amber-text)]">
                      {displayRun.strategy_output.feasibility_warning}
                    </div>
                  )}
                  <DataTable
                    caption="Channel budget split"
                    columns={splitColumns}
                    data={displayRun.strategy_output.channel_split ?? []}
                    getRowKey={(r) => r.channel}
                  />
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {(displayRun.strategy_output.calendar_phases ?? []).map((phase) => (
                      <div
                        key={phase.days}
                        className="rounded-lg border border-deep-blue bg-navy p-3.5"
                      >
                        <span className="font-mono text-xs text-violet">{phase.days}</span>
                        <p className="mt-1 text-sm font-semibold text-text-primary">
                          {phase.focus}
                        </p>
                        <p className="mt-1 text-xs text-text-secondary">{phase.content}</p>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="content">
              <div className="flex flex-col gap-4">
                <Card>
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>Creative Content Agent</CardTitle>
                      <Badge variant="violet">
                        {displayRun.content_output.data_label ?? 'Business Input'}
                      </Badge>
                    </div>
                    <CardDescription>
                      Brand tone applied: {displayRun.content_output.brand_tone_applied} ·{' '}
                      {displayRun.content_output.ab_test_rule_note}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      caption="Creative ad variants"
                      columns={variantColumns}
                      data={displayRun.content_output.variants ?? []}
                      getRowKey={(r, idx) => `${r.ab_pair_id}-${r.ad_variant}-${idx}`}
                    />
                  </CardContent>
                </Card>

                <Card variant="navy">
                  <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                      <CardTitle>Brand Guard Validation Component</CardTitle>
                      <Badge
                        variant={
                          displayRun.brand_guard_output.overall_status === 'PASS'
                            ? 'emerald'
                            : displayRun.brand_guard_output.overall_status === 'REJECT'
                              ? 'danger'
                              : 'warning'
                        }
                      >
                        {displayRun.brand_guard_output.overall_status ?? 'REVIEW'}
                      </Badge>
                    </div>
                    <CardDescription>
                      Governance gate (not a separate AI agent). PASS:{' '}
                      {displayRun.brand_guard_output.passed_count ?? 0} · REVIEW:{' '}
                      {displayRun.brand_guard_output.review_count ?? 0} · REJECT:{' '}
                      {displayRun.brand_guard_output.rejected_count ?? 0}
                    </CardDescription>
                  </CardHeader>
                  <CardContent>
                    <DataTable
                      caption="Brand Guard check items"
                      columns={guardColumns}
                      data={displayRun.brand_guard_output.checks ?? []}
                      getRowKey={(r, idx) => `${r.ad_variant}-${idx}`}
                    />
                  </CardContent>
                </Card>
              </div>
            </TabsContent>

            <TabsContent value="execution">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Campaign Execution Agent</CardTitle>
                    <Badge variant="info">
                      {displayRun.execution_output.data_label ?? 'Forecast / Estimated Results'}
                    </Badge>
                  </div>
                  <CardDescription>
                    {displayRun.execution_output.notes ??
                      'Execution simulation paused at Human Approval checkpoint.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  <DataTable
                    caption="Simulated channel rows"
                    columns={simColumns}
                    data={displayRun.execution_output.simulated_rows ?? []}
                    getRowKey={(r) => `${r.channel}-${r.ad_variant}`}
                    emptyTitle="Execution simulation not run yet"
                    emptyDescription="Approve this run at the Human Approval checkpoint to run Campaign Execution simulation."
                  />
                  {displayRun.execution_output.signup_form_rules && (
                    <div className="rounded-[5px] border border-deep-blue bg-canvas/55 p-4 text-xs text-text-secondary">
                      <p className="font-semibold text-text-primary">
                        Sign-Up Form Consent &amp; Validation Rules
                      </p>
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        {Object.entries(displayRun.execution_output.signup_form_rules).map(
                          ([key, value]) => (
                            <div
                              key={key}
                              className="flex flex-col gap-0.5 rounded-[4px] border border-deep-blue bg-surface px-3 py-2"
                            >
                              <span className="font-medium capitalize text-text-muted">
                                {key.replaceAll('_', ' ')}
                              </span>
                              <span className="text-text-primary">
                                {Array.isArray(value)
                                  ? value.join(', ')
                                  : typeof value === 'boolean'
                                    ? value
                                      ? 'Yes'
                                      : 'No'
                                    : String(value)}
                              </span>
                            </div>
                          ),
                        )}
                      </div>
                      <details className="mt-3 rounded-[4px] border border-deep-blue bg-surface">
                        <summary className="cursor-pointer px-3 py-1.5 font-medium text-text-muted hover:text-text-primary">
                          Technical JSON
                        </summary>
                        <pre className="overflow-x-auto border-t border-deep-blue p-3 font-mono text-[11px] text-text-secondary">
                          {JSON.stringify(displayRun.execution_output.signup_form_rules, null, 2)}
                        </pre>
                      </details>
                    </div>
                  )}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="analytics">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between gap-2">
                    <CardTitle>Analytics &amp; Optimization Agent</CardTitle>
                    <Badge variant="info">
                      {displayRun.analytics_output.data_label ?? 'Forecast / Estimated Results'}
                    </Badge>
                  </div>
                  <CardDescription>
                    {displayRun.analytics_output.ab_test_assessment ??
                      'Awaiting approved execution output.'}
                  </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                  {displayRun.feedback_to_strategy && (
                    <div className="rounded-lg border border-violet/40 bg-violet/10 px-4 py-3 text-sm text-text-primary">
                      <strong>Feedback to Strategy:</strong> {displayRun.feedback_to_strategy}
                    </div>
                  )}
                  <ul className="list-disc space-y-1 pl-5 text-sm text-text-secondary">
                    {(displayRun.analytics_output.optimization_recommendations ?? []).map((rec) => (
                      <li key={rec}>{rec}</li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            </TabsContent>
          </Tabs>
        )
      )}
    </div>
  );
}
