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

export function BudgetAndChannelCharts() {
  const { activeRun } = useWorkflow();
  const channelSplit = activeRun?.strategy_output?.channel_split ?? [];
  const simulatedRows = activeRun?.execution_output?.simulated_rows ?? [];

  if (!activeRun || (channelSplit.length === 0 && simulatedRows.length === 0)) {
    return null;
  }

  return (
    <section className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Proposed Campaign Budget Split</CardTitle>
              <CardDescription>Strategy Agent channel allocation in INR (₹)</CardDescription>
            </div>
            <Badge variant="violet">Sample Business Profile</Badge>
          </div>
        </CardHeader>
        <CardContent>
          <div className="h-60 w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={channelSplit}
                layout="vertical"
                margin={{ top: 8, right: 20, left: 16, bottom: 8 }}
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
                  width={150}
                  stroke={CHART_THEME.colors.axisText}
                  tick={{ fill: CHART_THEME.colors.axisText, fontSize: 12 }}
                />
                <Tooltip content={<CustomTooltip valuePrefix="₹" />} />
                <Bar
                  dataKey="budget_inr"
                  name="Proposed Budget"
                  fill={CHART_THEME.colors.primary}
                  radius={[0, 3, 3, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Forecast Registrations &amp; Leads by Channel</CardTitle>
              <CardDescription>Simulated campaign output (not real client results)</CardDescription>
            </div>
            <Badge variant="info">Forecast / Estimated Results</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {simulatedRows.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-lg border border-deep-blue bg-navy px-4 text-center text-sm text-text-secondary">
              Simulated channel metrics will appear here once Human Approval is set to APPROVED.
            </div>
          ) : (
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={simulatedRows} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke={CHART_THEME.colors.grid} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="channel"
                    interval={0}
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                    tickFormatter={(val: string) =>
                      val.length > 20 ? `${val.slice(0, 18)}…` : val
                    }
                  />
                  <YAxis
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 12 }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12, color: CHART_THEME.colors.axisText }} />
                  <Bar
                    dataKey="registrations"
                    name="Simulated Registrations"
                    fill={CHART_THEME.colors.secondary}
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar
                    dataKey="leads"
                    name="Simulated Leads"
                    fill={CHART_THEME.colors.primary}
                    radius={[3, 3, 0, 0]}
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
