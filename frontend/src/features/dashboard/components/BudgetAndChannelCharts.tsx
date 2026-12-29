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
import { useWorkflow } from '@/app/useWorkflow';
import { CHART_THEME, CustomTooltip } from '@/components/charts';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';

function compactChannelAxisLabel(value: string): string {
  const lower = value.toLowerCase();
  if (lower.includes('instagram') && lower.includes('facebook')) return 'IG & FB Paid Ads';
  if (lower.includes('google search')) return 'Google Search';
  if (lower.includes('community outreach')) return 'Community Groups';
  return value.length > 18 ? `${value.slice(0, 16)}…` : value;
}

export function BudgetAndChannelCharts() {
  const { activeRun } = useWorkflow();
  const channelSplit = activeRun?.strategy_output?.channel_split ?? [];
  const rawSimulatedRows = activeRun?.execution_output?.simulated_rows ?? [];

  const simulatedRows = Object.values(
    rawSimulatedRows.reduce<
      Record<string, { channel: string; registrations: number; leads: number }>
    >((acc, row) => {
      const existing = acc[row.channel] ?? {
        channel: row.channel,
        registrations: 0,
        leads: 0,
      };
      existing.registrations += row.registrations;
      existing.leads += row.leads;
      acc[row.channel] = existing;
      return acc;
    }, {}),
  );

  if (!activeRun || (channelSplit.length === 0 && simulatedRows.length === 0)) {
    return null;
  }

  return (
    <section className="grid w-full min-w-0 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <CardTitle>Proposed Campaign Budget Split</CardTitle>
              <CardDescription>Strategy Agent channel allocation in INR (₹)</CardDescription>
            </div>
            <Badge variant="violet">Business Input</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart
                data={channelSplit}
                layout="vertical"
                margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
              >
                <CartesianGrid stroke={CHART_THEME.colors.grid} strokeDasharray="3 3" />
                <XAxis
                  type="number"
                  stroke={CHART_THEME.colors.axisText}
                  tick={{ fill: CHART_THEME.colors.axisText, fontSize: 12 }}
                />
                <YAxis
                  type="category"
                  dataKey="channel"
                  width={118}
                  stroke={CHART_THEME.colors.axisText}
                  tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11.5 }}
                  tickFormatter={compactChannelAxisLabel}
                />
                <Tooltip content={<CustomTooltip valuePrefix="₹" />} />
                <Bar
                  dataKey="budget_inr"
                  name="Proposed Budget"
                  fill={CHART_THEME.colors.primary}
                  radius={[0, 4, 4, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <CardTitle>Forecast Registrations &amp; Leads</CardTitle>
              <CardDescription>Simulated channel output (not real client results)</CardDescription>
            </div>
            <Badge variant="lime">Forecast / Estimated Results</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {simulatedRows.length === 0 ? (
            <div className="flex h-60 w-full min-w-0 items-center justify-center rounded-[4px] border border-deep-blue bg-surface-elevated/60 px-4 text-center text-sm text-text-secondary">
              Simulated channel metrics will appear here once Human Approval is set to APPROVED.
            </div>
          ) : (
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={simulatedRows} margin={{ top: 8, right: 12, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke={CHART_THEME.colors.grid} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="channel"
                    interval={0}
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11.5 }}
                    tickFormatter={compactChannelAxisLabel}
                  />
                  <YAxis
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 12 }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend
                    wrapperStyle={{ fontSize: 12 }}
                    formatter={(value) => (
                      <span style={{ color: 'var(--mm-text-secondary)' }}>{value}</span>
                    )}
                  />
                  <Bar
                    dataKey="registrations"
                    name="Simulated Registrations"
                    fill={CHART_THEME.colors.secondary}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="leads"
                    name="Simulated Leads"
                    fill={CHART_THEME.colors.primary}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </section>
  );
}
