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

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Campaign Management"
        description="Inspect Campaign Planning Service checks, channel budget allocations, sign-up form consent rules, and SIMULATION MODE execution records."
        badge={
          <Badge variant="warning" size="md">
            Simulation Mode Only
          </Badge>
        }
      />

      {!activeRun ? (
        <Card>
          <CardHeader>
            <CardTitle>No active campaign</CardTitle>
            <CardDescription>
              Run a workflow from the Enterprise Dashboard or AI Marketing Workspace.
            </CardDescription>
          </CardHeader>
        </Card>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Campaign Status</span>
              <p className="mt-2 font-mono text-sm font-semibold text-text-primary">
                {activeRun.campaign_status}
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Planning Service</span>
              <div className="mt-2">
                <Badge variant={plan?.status === 'READY' ? 'teal' : 'warning'} size="md">
                  {plan?.status ?? 'PENDING'}
                </Badge>
              </div>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Budget Allocated</span>
              <p className="mt-2 font-mono text-lg font-semibold text-text-primary">
                {formatInrCurrency(plan?.total_allocated_inr ?? activeRun.total_budget)}
              </p>
            </Card>
            <Card padding="sm">
              <span className="text-xs text-text-secondary">Schedule &amp; Pairs</span>
              <p className="mt-2 font-mono text-lg font-semibold text-teal">
                {plan?.schedule_days ?? activeRun.campaign_duration_days}d ·{' '}
                {plan?.ab_pair_count ?? 0} A/B
              </p>
            </Card>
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

          <DataTable
            caption="Simulated campaign execution rows"
            columns={simColumns}
            data={activeRun.execution_output.simulated_rows ?? []}
            getRowKey={(r) => `${r.channel}-${r.ad_variant}`}
            emptyTitle="Execution simulation has not run"
            emptyDescription="Approve this campaign at the Human Approval checkpoint to run SIMULATION MODE execution. No real ads or emails are ever sent."
          />

          {activeRun.execution_output.signup_form_rules && (
            <Card variant="navy">
              <CardHeader>
                <CardTitle className="text-sm">Consented Sign-Up Form Rules</CardTitle>
                <CardDescription>
                  Email consent defaults to unchecked (false); one registration per unique email.
                </CardDescription>
              </CardHeader>
              <CardContent>
                <pre className="overflow-x-auto rounded-lg border border-deep-blue bg-canvas p-3.5 font-mono text-xs text-text-secondary">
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
