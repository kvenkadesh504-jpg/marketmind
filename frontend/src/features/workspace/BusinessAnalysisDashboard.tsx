import { useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Briefcase,
  ChevronDown,
  Lightbulb,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Target,
  TrendingUp,
  Users,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_THEME, CustomTooltip } from '@/components/charts';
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
import { formatInrCurrency } from '@/lib';
import type { CampaignBriefResponse } from '@/types';

interface BusinessAnalysisDashboardProps {
  brief: CampaignBriefResponse | null;
  isLoading?: boolean;
  isRetrying?: boolean;
  onRetryAnalysis?: (campaignId: string) => void;
}

const SEVERITY_BADGE: Record<'High' | 'Medium' | 'Low', 'danger' | 'warning' | 'info'> = {
  High: 'danger',
  Medium: 'warning',
  Low: 'info',
};

export function BusinessAnalysisDashboard({
  brief,
  isLoading = false,
  isRetrying = false,
  onRetryAnalysis,
}: BusinessAnalysisDashboardProps) {
  const [expandedStrategy, setExpandedStrategy] = useState(true);

  if (isLoading) {
    return (
      <div className="flex flex-col gap-4">
        <Skeleton className="h-32" />
        <Skeleton className="h-64" />
      </div>
    );
  }

  if (!brief) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Automatic Business Analysis</CardTitle>
          <CardDescription>
            Submit your Campaign Brief above to save it to SQLite and automatically generate the
            8-section marketing analysis, budget breakdown, and initial campaign strategy.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (brief.analysis_error && !brief.analysis) {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle>Business Analysis Unavailable</CardTitle>
            {onRetryAnalysis && (
              <Button
                variant="primary"
                size="sm"
                isLoading={isRetrying}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                onClick={() => onRetryAnalysis(brief.campaign_id)}
              >
                Retry Analysis
              </Button>
            )}
          </div>
          <CardDescription>
            Your Campaign Brief for <strong>{brief.business_name}</strong> was saved safely, but
            automatic analysis failed: {brief.analysis_error}
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const analysis = brief.analysis;
  if (!analysis) {
    return (
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Draft Saved — Analysis Pending</CardTitle>
              <CardDescription>
                Campaign Brief for <strong>{brief.business_name}</strong> is saved. Run automatic
                business analysis whenever you are ready.
              </CardDescription>
            </div>
            {onRetryAnalysis && (
              <Button
                variant="primary"
                size="sm"
                isLoading={isRetrying}
                leftIcon={<Sparkles className="h-3.5 w-3.5" />}
                onClick={() => onRetryAnalysis(brief.campaign_id)}
              >
                Run Business Analysis
              </Button>
            )}
          </div>
        </CardHeader>
      </Card>
    );
  }

  const {
    business_overview: overview,
    target_audience_analysis: audience,
    market_and_competition_analysis: market,
    budget_analysis: budget,
    campaign_goal_analysis: goal,
    identified_marketing_problems: problems,
    ai_recommendations: recommendations,
    suggested_campaign_strategy: strategy,
  } = analysis;

  const budgetChartData = budget.channel_allocations.map((c) => ({
    channel: c.channel,
    share_pct: c.share_pct,
    allocated_budget: c.allocated_budget,
  }));

  return (
    <section className="flex flex-col gap-5" aria-label="Automatic Business Analysis Dashboard">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-deep-blue bg-surface px-4 py-3">
        <div>
          <h2 className="font-display text-lg font-semibold text-text-primary">
            Business Analysis — {brief.business_name}
          </h2>
          <p className="text-xs text-text-secondary">{analysis.analysis_note}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant={analysis.analysis_source === 'llm' ? 'emerald' : 'violet'} size="md">
            {analysis.analysis_source === 'llm' ? 'LLM-Powered Analysis' : 'Rule-Based Fallback'}
          </Badge>
          {onRetryAnalysis && (
            <Button
              variant="secondary"
              size="sm"
              isLoading={isRetrying}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => onRetryAnalysis(brief.campaign_id)}
            >
              Refresh Analysis
            </Button>
          )}
        </div>
      </div>

      {/* 1. Business Overview & 2. Target Audience Analysis */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Briefcase className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <CardTitle>1. Business Overview</CardTitle>
            </div>
            <CardDescription>{overview.business_positioning}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-xs">
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3">
                <span className="text-text-muted">Business Type</span>
                <p className="mt-0.5 font-medium text-text-primary">{overview.business_type}</p>
              </div>
              <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3">
                <span className="text-text-muted">Location</span>
                <p className="mt-0.5 font-medium text-text-primary">{overview.business_location}</p>
              </div>
              <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3">
                <span className="text-text-muted">Products / Services</span>
                <p className="mt-0.5 font-medium text-text-primary">
                  {overview.products_or_services}
                </p>
              </div>
              <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3">
                <span className="text-text-muted">Campaign Objective</span>
                <p className="mt-0.5 font-medium text-text-primary">
                  {overview.campaign_objective}
                </p>
              </div>
            </div>
            <div className="rounded-[5px] border border-amber/35 bg-[var(--mm-amber-soft)] p-3 text-[var(--mm-amber-text)]">
              <strong>Assumptions &amp; Missing Info:</strong>
              <ul className="mt-1 list-disc pl-4 space-y-0.5">
                {overview.assumptions_and_missing_info.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-cobalt" aria-hidden="true" />
                <CardTitle>2. Target Audience Analysis</CardTitle>
              </div>
              <Badge variant={audience.is_audience_clearly_defined ? 'emerald' : 'warning'}>
                {audience.is_audience_clearly_defined ? 'Clearly Defined' : 'Needs Refinement'}
              </Badge>
            </div>
            <CardDescription>{audience.definition_assessment}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-xs">
            <p className="text-text-primary">
              <strong className="text-text-secondary">Product Suitability:</strong>{' '}
              {audience.suitability_for_product}
            </p>
            <p className="text-text-primary">
              <strong className="text-text-secondary">Interests &amp; Buying Behaviour:</strong>{' '}
              {audience.customer_interests_and_buying_behaviour}
            </p>
            <div>
              <strong className="text-text-secondary">Potential Segments &amp; Geo Focus:</strong>
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {[
                  ...audience.potential_audience_segments,
                  ...audience.geographic_targeting_opportunities,
                ].map((seg) => (
                  <Badge key={seg} variant="neutral">
                    {seg}
                  </Badge>
                ))}
              </div>
            </div>
            <div>
              <strong className="text-text-secondary">Missing Info &amp; Suggestions:</strong>
              <ul className="mt-1 list-disc pl-4 text-text-secondary space-y-0.5">
                {[
                  ...audience.missing_demographic_or_behavioural_info,
                  ...audience.improvement_suggestions,
                ].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* 3. Market & Competition Analysis & 5. Campaign Goal Analysis */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <TrendingUp className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <CardTitle>3. Market &amp; Competition Analysis</CardTitle>
            </div>
            <CardDescription>{market.verified_vs_assumptions_note}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-xs">
            <div>
              <strong className="text-text-secondary">Industry Trends &amp; Opportunities:</strong>
              <ul className="mt-1 list-disc pl-4 text-text-primary space-y-0.5">
                {[...market.industry_trends, ...market.market_opportunities].map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <div>
              <strong className="text-text-secondary">Competitors &amp; Challenges:</strong>
              <ul className="mt-1 list-disc pl-4 text-text-secondary space-y-0.5">
                {[...market.potential_competitors, ...market.potential_market_challenges].map(
                  (item) => (
                    <li key={item}>{item}</li>
                  ),
                )}
              </ul>
            </div>
            <p className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3 text-text-primary">
              <strong>Positioning &amp; Differentiation:</strong> {market.competitive_positioning}{' '}
              {market.product_differentiation_opportunities.join(' ')}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <Target className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <CardTitle>5. Campaign Goal Analysis</CardTitle>
            </div>
            <CardDescription>{goal.budget_feasibility}</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-3 text-xs">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3">
                <span className="text-text-muted">Target Conversions</span>
                <p className="mt-1 font-mono text-base font-semibold text-text-primary">
                  {goal.target_conversions}
                </p>
              </div>
              <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3">
                <span className="text-text-muted">Required / Day</span>
                <p className="mt-1 font-mono text-base font-semibold text-cobalt">
                  {goal.required_daily_conversions.toFixed(2)}
                </p>
              </div>
              <div className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3">
                <span className="text-text-muted">Duration</span>
                <p className="mt-1 font-mono text-base font-semibold text-text-primary">
                  {goal.campaign_duration_days} days
                </p>
              </div>
            </div>
            <div>
              <strong className="text-text-secondary">Missing Performance Assumptions:</strong>
              <ul className="mt-1 list-disc pl-4 text-text-secondary space-y-0.5">
                {goal.missing_performance_assumptions.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
            <p className="rounded-[5px] border border-amber/35 bg-[var(--mm-amber-soft)] p-2.5 text-[var(--mm-amber-text)]">
              {goal.feasibility_disclaimer}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* 4. Budget Analysis (100% Channel Allocation + Chart) */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <BarChart3 className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <CardTitle>4. Campaign Budget Analysis (100% Allocation)</CardTitle>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs">
              <Badge variant="violet">
                Total: {formatInrCurrency(budget.total_campaign_budget)}
              </Badge>
              <Badge variant="info">Daily: {formatInrCurrency(budget.daily_campaign_budget)}</Badge>
            </div>
          </div>
          <CardDescription>{budget.budget_suitability}</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-5 lg:grid-cols-2">
          <div className="h-56 w-full rounded-[6px] border border-deep-blue bg-canvas/55 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={budgetChartData} margin={{ top: 8, right: 16, left: 0, bottom: 5 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.colors.grid} />
                <XAxis
                  dataKey="channel"
                  tick={{ fill: CHART_THEME.colors.axisText, fontSize: 10.5 }}
                />
                <YAxis tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }} />
                <Tooltip content={<CustomTooltip valuePrefix="₹" />} />
                <Bar
                  dataKey="allocated_budget"
                  name="Allocated Budget"
                  fill={CHART_THEME.colors.primary}
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-col gap-2.5 text-xs">
            {budget.channel_allocations.map((item) => (
              <div
                key={item.channel}
                className="rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3"
              >
                <div className="flex items-center justify-between gap-2 font-semibold text-text-primary">
                  <span>{item.channel}</span>
                  <span className="font-mono text-cobalt">
                    {item.share_pct.toFixed(1)}% · {formatInrCurrency(item.allocated_budget)}
                  </span>
                </div>
                <p className="mt-1 text-text-secondary">{item.rationale}</p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* 6. Identified Marketing Problems & 7. AI Marketing Recommendations */}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-amber" aria-hidden="true" />
              <CardTitle>6. Identified Marketing Problems</CardTitle>
            </div>
            <CardDescription>
              Issues derived strictly from your submitted Campaign Brief.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 text-xs">
            {problems.map((item) => (
              <div
                key={item.problem}
                className="flex flex-col gap-1 rounded-[5px] border border-deep-blue bg-surface-elevated/60 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-text-primary">{item.problem}</span>
                  <Badge variant={SEVERITY_BADGE[item.severity]}>{item.severity}</Badge>
                </div>
                <p className="text-text-secondary">{item.evidence}</p>
              </div>
            ))}
          </CardContent>
        </Card>

        <Card variant="navy">
          <CardHeader>
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <CardTitle>7. AI Marketing Recommendations</CardTitle>
            </div>
            <CardDescription>Actionable next steps and why each is recommended.</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col gap-2.5 text-xs">
            {recommendations.map((rec) => (
              <div
                key={rec.area}
                className="flex flex-col gap-1 rounded-[5px] border border-deep-blue bg-surface p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-cobalt">{rec.area}</span>
                  <span className="text-[11px] text-text-muted">{rec.problem_addressed}</span>
                </div>
                <p className="text-text-primary">{rec.recommendation}</p>
                <p className="text-text-secondary">
                  <strong>Why:</strong> {rec.why_suggested}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>

      {/* 8. Suggested Campaign Strategy (Expandable) */}
      <Card>
        <CardHeader>
          <button
            type="button"
            onClick={() => setExpandedStrategy((prev) => !prev)}
            aria-expanded={expandedStrategy}
            className="flex w-full items-center justify-between text-left cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <CardTitle>8. Suggested Campaign Strategy</CardTitle>
            </div>
            <ChevronDown
              className={`h-4 w-4 text-text-secondary transition-transform ${expandedStrategy ? 'rotate-180' : ''}`}
              aria-hidden="true"
            />
          </button>
          <CardDescription>{strategy.campaign_positioning}</CardDescription>
        </CardHeader>
        {expandedStrategy && (
          <CardContent className="grid gap-4 text-xs md:grid-cols-2">
            <div className="space-y-2">
              <p>
                <strong className="text-text-secondary">Recommended Platforms:</strong>{' '}
                {strategy.recommended_platforms.join(', ')}
              </p>
              <p>
                <strong className="text-text-secondary">Audience Targeting:</strong>{' '}
                {strategy.audience_targeting_approach}
              </p>
              <p>
                <strong className="text-text-secondary">Content Strategy:</strong>{' '}
                {strategy.content_strategy}
              </p>
              <p>
                <strong className="text-text-secondary">Advertising Approach:</strong>{' '}
                {strategy.advertising_approach}
              </p>
            </div>
            <div className="space-y-2">
              <p>
                <strong className="text-text-secondary">Budget Allocation:</strong>{' '}
                {strategy.budget_allocation_summary}
              </p>
              <p>
                <strong className="text-text-secondary">Lead Generation:</strong>{' '}
                {strategy.lead_generation_strategy}
              </p>
              <div>
                <strong className="text-text-secondary">Execution Phases:</strong>
                <ul className="mt-1 list-disc pl-4 text-text-primary space-y-0.5">
                  {strategy.execution_phases.map((phase) => (
                    <li key={phase}>{phase}</li>
                  ))}
                </ul>
              </div>
            </div>
          </CardContent>
        )}
      </Card>
    </section>
  );
}
