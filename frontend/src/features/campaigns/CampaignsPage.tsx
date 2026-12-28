import { ChevronDown, Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  DataTable,
  type DataTableColumn,
} from '@/components/ui';
import { formatInrCurrency } from '@/lib';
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
  { key: 'role', header: 'Role', render: (r) => r.role },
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
    header: 'Registrations',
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
    header: 'Mode',
    render: (r) => <Badge variant="warning">{r.data_status}</Badge>,
  },
];

export function CampaignsPage() {
  const { activeRun } = useWorkflow();
  const plan = activeRun?.campaign_plan_output;
  const simRows = useMemo(() => activeRun?.execution_output.simulated_rows ?? [], [activeRun]);
  const [searchQuery, setSearchQuery] = useState('');
  const [channelFilter, setChannelFilter] = useState('ALL');

  const channels = useMemo(() => Array.from(new Set(simRows.map((r) => r.channel))), [simRows]);

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return simRows.filter((r) => {
      const matchesChannel = channelFilter === 'ALL' || r.channel === channelFilter;
      const matchesQuery =
        !q || r.channel.toLowerCase().includes(q) || r.ad_variant.toLowerCase().includes(q);
      return matchesChannel && matchesQuery;
    });
  }, [simRows, searchQuery, channelFilter]);

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Campaign Management"
        description="Inspect Campaign Planning Service checks, channel budget allocations, sign-up form consent rules, and searchable SIMULATION MODE execution rows."
        badge={
          <Badge variant="lime" size="md">
            Simulation Mode Only
          </Badge>
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No active campaign</CardTitle>
            <CardDescription>Run a workflow from the Dashboard or Workspace.</CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-surface">
            <div className="grid divide-y divide-deep-blue sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Campaign Status</span>
                <p className="mt-1.5 font-mono text-sm font-semibold text-text-primary">
                  {activeRun.campaign_status}
                </p>
              </div>
              <div className="p-4">
                <span className="text-xs font-medium text-text-secondary">Planning Service</span>
                <div className="mt-1.5">
                  <Badge variant={plan?.status === 'READY' ? 'lime' : 'warning'} size="md">
                    {plan?.status ?? 'PENDING'}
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
                  Schedule &amp; Pairs
                </span>
                <p className="mt-1.5 font-mono text-lg font-semibold text-text-primary">
                  {plan?.schedule_days ?? activeRun.campaign_duration_days}d ·{' '}
                  {plan?.ab_pair_count ?? 0} A/B
                </p>
              </div>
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

          <DataTable
            caption="Channel budget allocation"
            columns={channelColumns}
            data={activeRun.strategy_output.channel_split ?? []}
            getRowKey={(r) => r.channel}
          />

          <section className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-text-primary">
                Simulated Channel Execution ({filteredRows.length})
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
              caption="Simulated campaign execution rows"
              columns={simColumns}
              data={filteredRows}
              getRowKey={(r) => `${r.channel}-${r.ad_variant}`}
              emptyTitle="Execution simulation has not run"
              emptyDescription="Approve this campaign at the Human Approval checkpoint to run SIMULATION MODE execution. No real ads or emails are ever sent."
            />
          </section>

          {activeRun.execution_output.signup_form_rules && (
            <Card variant="navy">
              <CardHeader>
                <CardTitle className="text-sm">Consented Sign-Up Form Rules</CardTitle>
                <CardDescription>
                  Email consent defaults to unchecked (false); one registration per unique email.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="overflow-x-auto rounded-[4px] border border-deep-blue bg-surface p-3.5 font-mono text-xs text-text-secondary">
                  {JSON.stringify(activeRun.execution_output.signup_form_rules, null, 2)}
                </pre>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </div>
  );
}
