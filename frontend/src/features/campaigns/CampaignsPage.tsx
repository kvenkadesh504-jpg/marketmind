import { ArrowRight, ChevronDown, Info, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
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
  type DataTableColumn,
} from '@/components/ui';
import { formatCampaignStatus, formatInrCurrency } from '@/lib';
import type { ApiChannelSplitItem, ApiSimulatedChannelRow } from '@/types';

const channelColumns: readonly DataTableColumn<ApiChannelSplitItem>[] = [
  {
    key: 'channel',
    header: 'Channel',
    render: (r) => <span className="font-medium text-text-primary">{r.channel}</span>,
  },
  {
    key: 'budget',
    header: 'Allocated Budget',
    align: 'right',
    numeric: true,
    render: (r) => formatInrCurrency(r.budget_inr),
  },
  {
    key: 'share',
    header: 'Share',
    align: 'right',
    numeric: true,
    render: (r) => `${r.share_pct.toFixed(0)}%`,
  },
  { key: 'role', header: 'Channel Role', render: (r) => r.role },
];

const simColumns: readonly DataTableColumn<ApiSimulatedChannelRow>[] = [
  {
    key: 'channel',
    header: 'Channel',
    render: (r) => <span className="font-medium text-text-primary">{r.channel}</span>,
  },
  { key: 'variant', header: 'Variant', numeric: true, render: (r) => r.ad_variant },
  {
    key: 'impressions',
    header: 'Impressions',
    align: 'right',
    numeric: true,
    render: (r) => r.impressions.toLocaleString('en-IN'),
  },
  {
    key: 'clicks',
    header: 'Clicks',
    align: 'right',
    numeric: true,
    render: (r) => r.clicks.toLocaleString('en-IN'),
  },
  {
    key: 'regs',
    header: 'Conversions',
    align: 'right',
    numeric: true,
    render: (r) => r.registrations.toLocaleString('en-IN'),
  },
  {
    key: 'spend',
    header: 'Simulated Spend',
    align: 'right',
    numeric: true,
    render: (r) => formatInrCurrency(r.spend),
  },
  {
    key: 'status',
    header: 'Data Type',
    render: (r) => (
      <Badge variant={r.data_status === 'REAL' ? 'emerald' : 'warning'}>{r.data_status}</Badge>
    ),
  },
];

export function CampaignsPage() {
  const { activeRun } = useWorkflow();
  const plan = activeRun?.campaign_plan_output;
  const simRows = useMemo(() => activeRun?.execution_output.simulated_rows ?? [], [activeRun]);
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState('ALL');

  const channels = useMemo(() => Array.from(new Set(simRows.map((r) => r.channel))), [simRows]);

  const dailyProgressRows = useMemo(() => {
    const byDate = new Map<
      string,
      { date: string; impressions: number; clicks: number; conversions: number; spend: number }
    >();
    for (const row of simRows) {
      const key = row.date || 'Day';
      const cur = byDate.get(key) ?? {
        date: key,
        impressions: 0,
        clicks: 0,
        conversions: 0,
        spend: 0,
      };
      cur.impressions += row.impressions ?? 0;
      cur.clicks += row.clicks ?? 0;
      cur.conversions += row.registrations ?? 0;
      cur.spend += row.spend ?? 0;
      byDate.set(key, cur);
    }
    return Array.from(byDate.values());
  }, [simRows]);

  const totalSimConversions = useMemo(
    () => simRows.reduce((sum, r) => sum + (r.registrations ?? 0), 0),
    [simRows],
  );
  const totalSimSpend = useMemo(
    () => simRows.reduce((sum, r) => sum + (r.spend ?? 0), 0),
    [simRows],
  );
  const calendarPhases = activeRun?.strategy_output?.calendar_phases ?? [];

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return simRows.filter((r) => {
      const matchesChannel = channelFilter === 'ALL' || r.channel === channelFilter;
      const matchesQuery =
        !q || r.channel.toLowerCase().includes(q) || r.ad_variant.toLowerCase().includes(q);
      return matchesChannel && matchesQuery;
    });
  }, [simRows, searchQuery, channelFilter]);

  const channelVariantSummary = useMemo(() => {
    const map = new Map<string, ApiSimulatedChannelRow>();
    for (const r of filteredRows) {
      const key = `${r.channel}::${r.ad_variant}`;
      const existing = map.get(key);
      if (!existing) {
        map.set(key, { ...r });
      } else {
        existing.impressions += r.impressions;
        existing.clicks += r.clicks;
        existing.landing_page_visitors += r.landing_page_visitors;
        existing.leads += r.leads;
        existing.registrations += r.registrations;
        existing.spend = Number((existing.spend + r.spend).toFixed(2));
      }
    }
    return Array.from(map.values());
  }, [filteredRows]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Campaigns"
        description="Review campaign planning readiness, audience focus, budget allocations, consent rules, and simulated channel projections."
        badge={
          <Badge variant="warning" size="md">
            Simulation Only
          </Badge>
        }
        actions={
          activeRun && (
            <Link to="/workflow">
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Strategy Workflow
              </Button>
            </Link>
          )
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No active campaign yet</CardTitle>
            <CardDescription>
              Create a campaign brief in Workspace to generate channel allocations and simulation
              plans.
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-2">
            <Link to="/workspace">
              <Button
                variant="primary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Create Campaign Brief
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* Campaign Summary Strip */}
          <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-surface">
            <div className="grid divide-y divide-deep-blue sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Campaign Status</span>
                <p className="mt-1.5 text-sm font-semibold text-text-primary">
                  {formatCampaignStatus(activeRun.campaign_status)}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Planning Readiness</span>
                <div className="mt-1.5">
                  <Badge variant={plan?.status === 'READY' ? 'emerald' : 'warning'} size="md">
                    {plan?.status === 'READY' ? 'Ready' : (plan?.status ?? 'Pending')}
                  </Badge>
                </div>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Budget Allocated</span>
                <p className="mt-1.5 font-mono text-lg font-semibold text-text-primary">
                  {formatInrCurrency(plan?.total_allocated_inr ?? activeRun.total_budget)}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">
                  Duration &amp; A/B Tests
                </span>
                <p className="mt-1.5 font-mono text-lg font-semibold text-text-primary">
                  {plan?.schedule_days ?? activeRun.campaign_duration_days} days ·{' '}
                  {plan?.ab_pair_count ?? 0} pairs
                </p>
              </div>
            </div>
          </div>

          {/* Goal, Audience & Simulation Disclosure */}
          <div className="grid gap-4 lg:grid-cols-3">
            <Card padding="sm" className="lg:col-span-2">
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Campaign Goal
                  </span>
                  <p className="mt-1 text-sm text-text-primary">{activeRun.campaign_goal}</p>
                </div>
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-text-muted">
                    Priority Audience
                  </span>
                  <p className="mt-1 text-sm text-text-primary">
                    {activeRun.customer_output.priority_segment ||
                      `Target market: ${activeRun.location}`}
                  </p>
                </div>
              </div>
            </Card>

            <div className="flex items-start gap-2.5 rounded-[6px] border border-amber/35 bg-[var(--mm-amber-soft)] p-4 text-xs text-[var(--mm-amber-text)]">
              <Info className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                <strong>Simulation boundary:</strong> Budget figures and metrics below are estimated
                forecasts only. No real Meta/Google ads are launched and no budget is spent.
              </span>
            </div>
          </div>

          {plan?.readiness_note && (
            <Card variant="navy" padding="sm">
              <p className="text-sm text-text-primary">{plan.readiness_note}</p>
              {plan.issues && plan.issues.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-[var(--mm-amber-text)]">
                  {plan.issues.map((i) => (
                    <li key={i}>{i}</li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {/* 30-Day Progress & Phased Schedule */}
          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-text-primary">
                {activeRun.campaign_duration_days}-Day Progress &amp; Schedule
              </h2>
              <Badge variant={simRows.length > 0 ? 'warning' : 'violet'}>
                {simRows.length > 0 ? 'SIMULATED FORECAST' : 'PLANNED SCHEDULE'}
              </Badge>
            </div>

            {calendarPhases.length > 0 && (
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                {calendarPhases.map((phase) => (
                  <div
                    key={`${phase.days}-${phase.focus}`}
                    className="rounded-[6px] border border-deep-blue bg-surface p-3.5 text-xs"
                  >
                    <span className="font-mono font-semibold text-cobalt">{phase.days}</span>
                    <p className="mt-1 font-semibold text-text-primary">{phase.focus}</p>
                    <p className="mt-0.5 text-text-secondary">{phase.content}</p>
                  </div>
                ))}
              </div>
            )}

            {simRows.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <CardTitle className="text-base">
                      Day-by-Day {activeRun.campaign_duration_days}-Day Forecast Progress
                    </CardTitle>
                    <span className="font-mono text-xs text-text-secondary">
                      {totalSimConversions.toLocaleString('en-IN')} /{' '}
                      {activeRun.target_registrations.toLocaleString('en-IN')} target conversions ·{' '}
                      {formatInrCurrency(totalSimSpend)} /{' '}
                      {formatInrCurrency(activeRun.total_budget)}
                    </span>
                  </div>
                </CardHeader>
                <CardContent>
                  <div className="max-h-72 overflow-y-auto rounded-[5px] border border-deep-blue">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead className="sticky top-0 border-b border-deep-blue bg-surface-elevated">
                        <tr>
                          <th className="px-3 py-2 font-semibold text-text-secondary">
                            Day / Date
                          </th>
                          <th className="px-3 py-2 text-right font-semibold text-text-secondary">
                            Impressions
                          </th>
                          <th className="px-3 py-2 text-right font-semibold text-text-secondary">
                            Clicks
                          </th>
                          <th className="px-3 py-2 text-right font-semibold text-text-secondary">
                            Conversions
                          </th>
                          <th className="px-3 py-2 text-right font-semibold text-text-secondary">
                            Spend (Simulated)
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-deep-blue/75 font-mono">
                        {dailyProgressRows.map((d) => (
                          <tr key={d.date}>
                            <td className="px-3 py-2 font-sans font-medium text-text-primary">
                              {d.date}
                            </td>
                            <td className="px-3 py-2 text-right text-text-primary">
                              {d.impressions.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2 text-right text-text-primary">
                              {d.clicks.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2 text-right font-semibold text-emerald">
                              {d.conversions.toLocaleString('en-IN')}
                            </td>
                            <td className="px-3 py-2 text-right text-text-primary">
                              {formatInrCurrency(d.spend)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </CardContent>
              </Card>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <h2 className="font-display text-lg font-semibold text-text-primary">
              Channel Budget Allocation
            </h2>
            <DataTable
              caption="Channel budget allocation"
              columns={channelColumns}
              data={activeRun.strategy_output.channel_split ?? []}
              getRowKey={(r) => r.channel}
              emptyTitle="No channel allocation yet"
              emptyDescription="Channel splits are generated by the Marketing Strategy step."
            />
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-text-primary">
                Simulated Channel Projections ({channelVariantSummary.length})
              </h2>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-text-muted" />
                  <input
                    id="campaigns-search"
                    name="campaigns-search"
                    type="search"
                    aria-label="Search simulated rows"
                    placeholder="Search channel or variant..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="h-9 w-full sm:w-52 rounded-[4px] border border-deep-blue bg-surface pr-3 pl-8 text-xs text-text-primary placeholder:text-text-muted focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20"
                  />
                </div>
                <div className="relative inline-flex items-center">
                  <select
                    id="campaigns-channel-filter"
                    name="campaigns-channel-filter"
                    aria-label="Filter simulated rows by channel"
                    value={channelFilter}
                    onChange={(e) => setChannelFilter(e.target.value)}
                    className="h-9 appearance-none rounded-[4px] border border-deep-blue bg-surface pl-3 pr-9 text-xs text-text-primary focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20 cursor-pointer"
                  >
                    <option value="ALL">All Channels</option>
                    {channels.map((ch) => (
                      <option key={ch} value={ch}>
                        {ch}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    className="pointer-events-none absolute right-2.5 h-3.5 w-3.5 text-text-secondary"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </div>

            <DataTable
              caption="Simulated campaign execution summary by channel and variant"
              columns={simColumns}
              data={channelVariantSummary}
              getRowKey={(r) => `${r.channel}-${r.ad_variant}`}
              emptyTitle="Simulation has not run yet"
              emptyDescription="Approve this campaign in Strategy Workflow to generate simulated channel projections. No real ads or emails are sent."
            />
          </section>
        </>
      )}
    </div>
  );
}
