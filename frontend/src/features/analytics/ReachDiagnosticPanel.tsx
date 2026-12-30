import { useEffect, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Lightbulb,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { CHART_THEME, CustomTooltip } from '@/components/charts';
import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Input,
  Skeleton,
} from '@/components/ui';
import { marketmindApi } from '@/services/api';
import type {
  ApiSimulatedChannelRow,
  ReachOptimizationResponse,
  WorkflowAnalyticsResponse,
  WorkflowRunDetailResponse,
} from '@/types/api';

interface ReachDiagnosticPanelProps {
  activeRun?: WorkflowRunDetailResponse | null;
  analytics?: WorkflowAnalyticsResponse | null;
}

const STATUS_BADGE: Record<
  'ON_TRACK' | 'WARNING' | 'CRITICAL',
  { variant: 'emerald' | 'warning' | 'danger'; label: string }
> = {
  ON_TRACK: { variant: 'emerald', label: 'On Track' },
  WARNING: { variant: 'warning', label: 'Low Performance' },
  CRITICAL: { variant: 'danger', label: 'Critical Gap' },
};

export function ReachDiagnosticPanel({ activeRun, analytics }: ReachDiagnosticPanelProps) {
  const [data, setData] = useState<ReachOptimizationResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const reachOverview = analytics?.reach_overview ?? null;
  const campaignBudget = activeRun?.total_budget ?? 10000;
  const campaignTargetEnquiries = activeRun?.target_registrations ?? 200;

  // Editable metric inputs synchronized to selected campaign (or demo when no campaign selected)
  const [audienceReached, setAudienceReached] = useState('7000');
  const [targetAudienceSize, setTargetAudienceSize] = useState('20000');
  const [impressions, setImpressions] = useState('10000');
  const [clicks, setClicks] = useState('250');
  const [customerEnquiries, setCustomerEnquiries] = useState('40');
  const [budgetSpent, setBudgetSpent] = useState('3000');

  useEffect(() => {
    const controller = new AbortController();

    async function loadForCampaign() {
      if (activeRun && analytics) {
        if (!reachOverview?.reach_available || reachOverview.people_reached === null) {
          setData(null);
          setError(null);
          setIsLoading(false);
          return;
        }

        const sourceRows: ApiSimulatedChannelRow[] =
          analytics.data_status === 'REAL'
            ? (activeRun.actual_rows ?? [])
            : (activeRun.execution_output?.simulated_rows ?? []);

        const totalImpressions = sourceRows.reduce(
          (sum: number, r: ApiSimulatedChannelRow) => sum + Number(r.impressions ?? 0),
          0,
        );
        const totalClicks = sourceRows.reduce(
          (sum: number, r: ApiSimulatedChannelRow) => sum + Number(r.clicks ?? 0),
          0,
        );
        const totalEnquiries = sourceRows.reduce(
          (sum: number, r: ApiSimulatedChannelRow) => sum + Number(r.registrations ?? 0),
          0,
        );
        const totalSpend = sourceRows.reduce(
          (sum: number, r: ApiSimulatedChannelRow) => sum + Number(r.spend ?? 0),
          0,
        );

        if (totalImpressions <= 0) {
          setData(null);
          setError(null);
          setIsLoading(false);
          return;
        }

        const safeTarget = Math.max(1, reachOverview.target_audience_size);
        const safeReached = Math.min(reachOverview.people_reached, totalImpressions, safeTarget);
        const safeClicks = Math.min(totalClicks, totalImpressions);
        const safeSpend = Math.min(Number(totalSpend.toFixed(2)), activeRun.total_budget);

        setAudienceReached(String(safeReached));
        setTargetAudienceSize(String(safeTarget));
        setImpressions(String(totalImpressions));
        setClicks(String(safeClicks));
        setCustomerEnquiries(String(totalEnquiries));
        setBudgetSpent(String(safeSpend));

        setIsLoading(true);
        setError(null);
        try {
          const res = await marketmindApi.analyzeAndOptimizeReach({
            business_name: activeRun.business_name,
            industry: 'Campaign Analytics',
            location: activeRun.location,
            products: activeRun.campaign_goal,
            target_audience: reachOverview.target_audience_label,
            campaign_goal: activeRun.campaign_goal,
            campaign_duration_days: activeRun.campaign_duration_days,
            total_budget: activeRun.total_budget,
            budget_spent: safeSpend,
            target_audience_size: safeTarget,
            audience_reached: safeReached,
            impressions: totalImpressions,
            target_impressions: Math.max(totalImpressions, safeTarget),
            clicks: safeClicks,
            target_clicks: Math.max(1, Math.round(activeRun.target_registrations * 5)),
            customer_enquiries: totalEnquiries,
            target_enquiries: activeRun.target_registrations,
          });
          if (!controller.signal.aborted) {
            setData(res);
          }
        } catch (err) {
          if (!controller.signal.aborted) {
            setError(
              err instanceof Error ? err.message : 'Failed to analyze campaign reach metrics.',
            );
          }
        } finally {
          if (!controller.signal.aborted) {
            setIsLoading(false);
          }
        }
        return;
      }

      if (activeRun && !analytics) {
        return;
      }

      setIsLoading(true);
      setError(null);
      try {
        const res = await marketmindApi.getLowReachDemoAnalytics(controller.signal);
        setData(res);
      } catch (err) {
        if (!controller.signal.aborted) {
          setError(
            err instanceof Error ? err.message : 'Failed to load low-reach diagnostic scenario.',
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }

    void loadForCampaign();
    return () => controller.abort();
  }, [activeRun, analytics, reachOverview]);

  const handleAnalyze = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const reached = Number(audienceReached);
    const audienceSize = Number(targetAudienceSize);
    const imp = Number(impressions);
    const clk = Number(clicks);
    const enq = Number(customerEnquiries);
    const spent = Number(budgetSpent);

    if (
      !Number.isFinite(reached) ||
      !Number.isFinite(audienceSize) ||
      !Number.isFinite(imp) ||
      !Number.isFinite(clk) ||
      !Number.isFinite(enq) ||
      !Number.isFinite(spent) ||
      audienceSize <= 0 ||
      imp <= 0 ||
      reached < 0 ||
      clk < 0 ||
      enq < 0 ||
      spent < 0
    ) {
      setError(
        'Enter valid non-negative numbers (Target Audience Size and Impressions must be > 0).',
      );
      return;
    }
    if (clk > imp) {
      setError('Clicks cannot exceed Impressions.');
      return;
    }
    if (reached > imp) {
      setError('Unique Audience Reached cannot exceed Impressions.');
      return;
    }
    if (reached > audienceSize) {
      setError('Unique Audience Reached cannot exceed Target Audience Size.');
      return;
    }
    if (spent > campaignBudget) {
      setError(
        `Budget Spent cannot exceed the ₹${campaignBudget.toLocaleString('en-IN')} campaign budget.`,
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const updated = await marketmindApi.analyzeAndOptimizeReach({
        business_name: activeRun?.business_name,
        location: activeRun?.location,
        target_audience: reachOverview?.target_audience_label,
        campaign_goal: activeRun?.campaign_goal,
        campaign_duration_days: activeRun?.campaign_duration_days,
        total_budget: campaignBudget,
        budget_spent: spent,
        target_audience_size: audienceSize,
        audience_reached: reached,
        impressions: imp,
        clicks: clk,
        customer_enquiries: enq,
        target_enquiries: campaignTargetEnquiries,
      });
      setData(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to analyze reach metrics.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <Skeleton className="h-72" />;
  }

  if (activeRun && !data && !error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Audience Reach Diagnostic — {activeRun.business_name}</CardTitle>
          <CardDescription>
            Reach data unavailable for {activeRun.business_name} in{' '}
            {analytics?.data_label ?? 'current'} view. Approve simulation or record verified People
            Reached above to run reach diagnostics.
          </CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!data && error) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Low Target Audience Reach Diagnostic</CardTitle>
          <CardDescription>{error}</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (!data) return null;

  const profile = data.business_profile;
  const chartData = data.metrics.map((m) => ({
    name: m.label
      .replace('Total Audience Reach (Unique Users)', 'Unique Reach')
      .replace('Target Audience Reach Percentage', 'Reach %')
      .replace('Click-Through Rate (CTR)', 'CTR')
      .replace('Customer Enquiries', 'Enquiries')
      .replace('Conversion Progress', 'Conv. %'),
    Progress: m.progress_pct,
    Target: 100,
  }));

  const comparisonChartData = data.before_after_comparison
    .filter(
      (row) => row.metric === 'Audience Reach (%)' || row.metric === 'Click-Through Rate (CTR)',
    )
    .map((row) => ({
      metric: row.metric,
      Before: row.before_numeric,
      'After (Projected)': row.after_projected_numeric,
    }));

  return (
    <section className="flex flex-col gap-5" aria-label="Low Target Audience Reach Analytics">
      <div
        className={`flex flex-wrap items-center justify-between gap-3 rounded-[6px] border px-4 py-3 text-xs font-semibold ${
          analytics?.data_status === 'REAL'
            ? 'border-emerald/50 bg-[var(--mm-emerald-soft)] text-emerald'
            : 'border-amber/50 bg-[var(--mm-amber-soft)] text-[var(--mm-amber-text)]'
        }`}
      >
        <div className="flex items-center gap-2">
          {analytics?.data_status === 'REAL' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>
            {analytics?.data_status === 'REAL'
              ? 'VERIFIED ACTUAL CAMPAIGN DATA – COMPUTED FROM RECORDED METRICS'
              : data.data_label}
          </span>
        </div>
        <Badge variant={analytics?.data_status === 'REAL' ? 'emerald' : 'warning'}>
          {String(profile.business_name ?? activeRun?.business_name ?? 'Campaign')} ·{' '}
          {String(profile.location ?? activeRun?.location ?? '')}
        </Badge>
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle>
                Audience Reach &amp; Campaign Diagnostic —{' '}
                {String(profile.business_name ?? 'Hari T-Shirt Store')}
              </CardTitle>
              <CardDescription>
                {String(profile.industry ?? 'Fashion & Apparel')} · {String(profile.products ?? '')}{' '}
                · Target: {String(profile.target_audience ?? '')} · Goal:{' '}
                {String(profile.campaign_goal ?? '200 customer enquiries within 30 days')}
              </CardDescription>
            </div>
            <Badge variant={data.detected_problems.length > 0 ? 'danger' : 'emerald'} size="md">
              {data.detected_problems.length > 0
                ? `${data.detected_problems.length} Low-Reach Issues Detected`
                : 'Metrics On Track'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="flex flex-col gap-5">
          <form
            onSubmit={(e) => void handleAnalyze(e)}
            className="grid gap-3 rounded-[6px] border border-deep-blue bg-surface-elevated/60 p-4 sm:grid-cols-2 lg:grid-cols-7"
          >
            <Input
              label="Unique Reached"
              type="number"
              min={0}
              monospace
              value={audienceReached}
              onChange={(e) => setAudienceReached(e.target.value)}
            />
            <Input
              label="Target Audience"
              type="number"
              min={1}
              monospace
              value={targetAudienceSize}
              onChange={(e) => setTargetAudienceSize(e.target.value)}
            />
            <Input
              label="Impressions"
              type="number"
              min={1}
              monospace
              value={impressions}
              onChange={(e) => setImpressions(e.target.value)}
            />
            <Input
              label="Clicks"
              type="number"
              min={0}
              monospace
              value={clicks}
              onChange={(e) => setClicks(e.target.value)}
            />
            <Input
              label="Enquiries"
              type="number"
              min={0}
              monospace
              value={customerEnquiries}
              onChange={(e) => setCustomerEnquiries(e.target.value)}
            />
            <Input
              label="Budget Spent (₹)"
              type="number"
              min={0}
              monospace
              value={budgetSpent}
              onChange={(e) => setBudgetSpent(e.target.value)}
            />
            <div className="flex items-end">
              <Button
                type="submit"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
                className="w-full"
              >
                Re-Evaluate
              </Button>
            </div>
          </form>

          {error && (
            <div className="rounded-[5px] border border-danger/40 bg-danger/10 px-3.5 py-2.5 text-xs text-danger">
              {error}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {data.metrics.map((metric) => {
              const badge = STATUS_BADGE[metric.status];
              const barColor =
                metric.status === 'ON_TRACK'
                  ? 'bg-emerald'
                  : metric.status === 'WARNING'
                    ? 'bg-amber'
                    : 'bg-danger';
              return (
                <div
                  key={metric.metric_key}
                  className="flex flex-col justify-between gap-2.5 rounded-[6px] border border-deep-blue bg-surface p-4"
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-medium text-text-secondary">{metric.label}</span>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </div>
                  <div>
                    <p className="font-mono text-xl font-semibold text-text-primary">
                      {metric.current_display}
                    </p>
                    <p className="text-[11px] text-text-muted">Target: {metric.target_display}</p>
                  </div>
                  <div className="flex flex-col gap-1">
                    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-elevated">
                      <div
                        className={`h-full rounded-full transition-all ${barColor}`}
                        style={{ width: `${Math.min(100, Math.max(2, metric.progress_pct))}%` }}
                      />
                    </div>
                    <span className="text-[11px] font-mono text-text-secondary">
                      {metric.progress_pct.toFixed(1)}% of target
                    </span>
                  </div>
                  {metric.warning_message && (
                    <p className="text-[11px] leading-snug text-amber">{metric.warning_message}</p>
                  )}
                </div>
              );
            })}
          </div>

          <div className="rounded-[6px] border border-deep-blue bg-canvas/55 p-4">
            <div className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.06em] text-text-secondary">
              <BarChart3 className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <span>Goal Attainment by Metric (% of Target — Simulated)</span>
            </div>
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 16, left: 0, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.colors.grid} />
                  <XAxis
                    dataKey="name"
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                  />
                  <YAxis
                    domain={[0, 100]}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Bar
                    dataKey="Progress"
                    name="Current (% of Target)"
                    fill={CHART_THEME.colors.primary}
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar
                    dataKey="Target"
                    name="Target (100%)"
                    fill={CHART_THEME.colors.secondary}
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card variant="navy">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Lightbulb className="h-4 w-4 text-cobalt" aria-hidden="true" />
              <CardTitle>AI Optimization Recommendations</CardTitle>
            </div>
            <Badge variant={data.generation_source === 'llm' ? 'emerald' : 'info'}>
              {data.generation_source === 'llm'
                ? 'LLM Generated'
                : 'Rule-Based Fallback (Offline/Unavailable)'}
            </Badge>
          </div>
          <CardDescription>{data.generation_note}</CardDescription>
          <p className="mt-2 rounded-[5px] border border-deep-blue bg-surface px-3.5 py-2.5 text-xs text-text-primary">
            <strong>Root Cause Summary:</strong> {data.root_cause_summary}
          </p>
        </CardHeader>
        <CardContent>
          <div className="grid gap-3 md:grid-cols-2">
            {data.recommendations.map((rec, index) => (
              <div
                key={rec.id}
                className="flex flex-col gap-2 rounded-[6px] border border-deep-blue bg-surface p-4 text-xs"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-cobalt">
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                    Recommendation #{index + 1}
                  </span>
                </div>
                <p className="text-text-primary">
                  <strong className="text-text-secondary">Detected Problem:</strong>{' '}
                  {rec.detected_problem}
                </p>
                <p className="text-text-primary">
                  <strong className="text-text-secondary">Suggested Improvement:</strong>{' '}
                  {rec.suggested_improvement}
                </p>
                <p className="text-text-secondary">
                  <strong>Reason:</strong> {rec.reason}
                </p>
                <p className="mt-auto rounded-[4px] border border-emerald/30 bg-[var(--mm-sage-soft)] px-2.5 py-1.5 font-medium text-[var(--mm-sage-text)]">
                  <strong>Expected Impact:</strong> {rec.expected_impact}
                </p>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-emerald" aria-hidden="true" />
              <CardTitle>Before Optimization vs After Optimization</CardTitle>
            </div>
            <Badge variant="warning">{data.projection_label}</Badge>
          </div>
          <CardDescription>
            Side-by-side comparison between current simulated metrics and projected
            post-optimization estimates.
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-4">
          <div className="overflow-x-auto rounded-[5px] border border-deep-blue">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-deep-blue bg-surface-elevated/70">
                <tr>
                  <th className="px-4 py-2.5 font-semibold uppercase tracking-[0.06em] text-text-secondary">
                    Metric
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-text-primary">
                    Before Optimization (Simulated)
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-text-primary">
                    After Optimization (Simulated Projection)
                  </th>
                  <th className="px-4 py-2.5 font-semibold text-text-secondary">
                    Projected Change
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-deep-blue/75">
                {data.before_after_comparison.map((row) => (
                  <tr key={row.metric}>
                    <td className="px-4 py-2.5 font-medium text-text-primary">{row.metric}</td>
                    <td className="px-4 py-2.5 font-mono text-text-primary">{row.before_value}</td>
                    <td className="px-4 py-2.5 font-mono font-semibold text-emerald">
                      {row.after_projected_value}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-cobalt">{row.delta_display}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="h-52 w-full rounded-[6px] border border-deep-blue bg-canvas/55 p-3">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={comparisonChartData}
                margin={{ top: 8, right: 16, left: 0, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={CHART_THEME.colors.grid} />
                <XAxis
                  dataKey="metric"
                  tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                />
                <YAxis tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }} />
                <Tooltip content={<CustomTooltip />} />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Before" fill={CHART_THEME.colors.primary} radius={[3, 3, 0, 0]} />
                <Bar
                  dataKey="After (Projected)"
                  fill={CHART_THEME.colors.secondary}
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>
    </section>
  );
}
