import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useWorkflow } from '@/app/useWorkflow';
import { CHART_THEME, CustomTooltip } from '@/components/charts';
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui';

import type { WorkflowRunDetailResponse } from '@/types';

function compactChannelLabel(value: string): string {
  const lower = value.toLowerCase();
  if (lower.includes('instagram') && lower.includes('facebook')) return 'IG & FB';
  if (lower.includes('google search')) return 'Google Search';
  if (lower.includes('community')) return 'Community';
  return value.length > 16 ? `${value.slice(0, 14)}…` : value;
}

export function DashboardCharts({ run }: { run?: WorkflowRunDetailResponse | null }) {
  const { activeRun } = useWorkflow();
  const targetRun = run ?? activeRun;
  const rawSimRows = targetRun?.execution_output?.simulated_rows ?? [];
  const channelSplit = targetRun?.strategy_output?.channel_split ?? [];

  // Aggregate daily conversions from simulated_rows
  const dailyMap = new Map<string, { date: string; conversions: number; clicks: number }>();
  for (const row of rawSimRows) {
    const key = row.date || 'Day';
    const existing = dailyMap.get(key) ?? { date: key, conversions: 0, clicks: 0 };
    existing.conversions += row.registrations ?? 0;
    existing.clicks += row.clicks ?? 0;
    dailyMap.set(key, existing);
  }
  const dailyData = Array.from(dailyMap.values());

  const totalSimConversions = dailyData.reduce((sum, d) => sum + d.conversions, 0);

  // Channel comparison: prefer simulated conversions & clicks; fall back to planned budget split
  const channelMap = new Map<
    string,
    { channel: string; conversions: number; clicks: number; spend: number; plannedBudget: number }
  >();
  for (const ch of channelSplit) {
    channelMap.set(ch.channel, {
      channel: ch.channel,
      conversions: 0,
      clicks: 0,
      spend: 0,
      plannedBudget: ch.budget_inr ?? 0,
    });
  }
  for (const row of rawSimRows) {
    const existing = channelMap.get(row.channel) ?? {
      channel: row.channel,
      conversions: 0,
      clicks: 0,
      spend: 0,
      plannedBudget: 0,
    };
    existing.conversions += row.registrations ?? 0;
    existing.clicks += row.clicks ?? 0;
    existing.spend += row.spend ?? 0;
    channelMap.set(row.channel, existing);
  }
  const channelData = Array.from(channelMap.values());
  const hasSimData = rawSimRows.length > 0;

  return (
    <div className="grid min-w-0 gap-5 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Daily Conversions</CardTitle>
              <CardDescription>
                Day-by-day simulated conversion trend (not real ad platform results)
              </CardDescription>
            </div>
            <Badge variant="warning">SIMULATED</Badge>
          </div>
        </CardHeader>
        <CardContent>
          {!hasSimData ? (
            <div className="flex h-60 items-center justify-center rounded-[5px] border border-deep-blue bg-surface-elevated/60 px-4 text-center text-sm text-text-secondary">
              Daily conversion trend will appear here after Human Approval and simulated execution.
            </div>
          ) : (
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <LineChart data={dailyData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke={CHART_THEME.colors.grid} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="date"
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                  />
                  <YAxis
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                  />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <Line
                    type="monotone"
                    dataKey="conversions"
                    name="Conversions"
                    stroke={CHART_THEME.colors.primary}
                    strokeWidth={2.5}
                    dot={{ r: 2.5 }}
                    isAnimationActive={false}
                  />
                  {totalSimConversions === 0 && (
                    <Line
                      type="monotone"
                      dataKey="clicks"
                      name="Clicks (Simulated)"
                      stroke={CHART_THEME.colors.secondary}
                      strokeWidth={2}
                      dot={{ r: 2 }}
                      isAnimationActive={false}
                    />
                  )}
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle>Channel Comparison</CardTitle>
              <CardDescription>
                {hasSimData
                  ? 'Simulated conversions & spend by channel'
                  : 'Planned budget allocation by channel (awaiting simulation)'}
              </CardDescription>
            </div>
            <Badge variant={hasSimData ? 'warning' : 'violet'}>
              {hasSimData ? 'SIMULATED' : 'PLANNED'}
            </Badge>
          </div>
        </CardHeader>
        <CardContent>
          {channelData.length === 0 ? (
            <div className="flex h-60 items-center justify-center rounded-[5px] border border-deep-blue bg-surface-elevated/60 px-4 text-center text-sm text-text-secondary">
              No channel allocation data available for this run yet.
            </div>
          ) : (
            <div className="h-60 w-full min-w-0">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <BarChart data={channelData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid stroke={CHART_THEME.colors.grid} strokeDasharray="3 3" />
                  <XAxis
                    dataKey="channel"
                    tickFormatter={compactChannelLabel}
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                  />
                  <YAxis
                    stroke={CHART_THEME.colors.axisText}
                    tick={{ fill: CHART_THEME.colors.axisText, fontSize: 11 }}
                  />
                  <Tooltip content={<CustomTooltip valuePrefix={hasSimData ? '' : '₹'} />} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {hasSimData ? (
                    <>
                      <Bar
                        dataKey="conversions"
                        name="Conversions"
                        fill={CHART_THEME.colors.primary}
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      />
                      <Bar
                        dataKey="clicks"
                        name="Clicks"
                        fill={CHART_THEME.colors.secondary}
                        radius={[4, 4, 0, 0]}
                        isAnimationActive={false}
                      />
                    </>
                  ) : (
                    <Bar
                      dataKey="plannedBudget"
                      name="Planned Budget (₹)"
                      fill={CHART_THEME.colors.secondary}
                      radius={[4, 4, 0, 0]}
                      isAnimationActive={false}
                    />
                  )}
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
