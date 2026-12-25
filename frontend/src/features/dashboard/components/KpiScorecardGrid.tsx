import { DollarSign, MousePointerClick, Percent, Target, TrendingUp, Users } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { Badge, Card } from '@/components/ui';
import { CODEUP_KPI_DEFINITIONS, formatIndianNumber } from '@/lib';

function kpiIcon(name: string) {
  const low = name.toLowerCase();
  if (low.includes('registration')) return Users;
  if (low.includes('ctr')) return MousePointerClick;
  if (low.includes('cpc')) return DollarSign;
  if (low.includes('conversion')) return Percent;
  if (low.includes('roas')) return TrendingUp;
  return Target;
}

export function KpiScorecardGrid() {
  const { activeRun } = useWorkflow();
  const kpis = activeRun?.analytics_output?.kpis ?? [];
  const reportingPeriod =
    activeRun?.analytics_output?.reporting_period ??
    `Forecast Period (Day 1–${activeRun?.campaign_duration_days ?? 30})`;

  return (
    <section className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-lg font-semibold text-text-primary">Campaign KPI Scorecard</h2>
          <p className="text-xs text-text-secondary">
            Reporting period: <strong className="text-text-primary">{reportingPeriod}</strong> ·
            Numerator, denominator, and formula shown for every metric.
          </p>
        </div>
        <Badge variant="warning">Forecast / Estimated Results (SIMULATED)</Badge>
      </div>

      {kpis.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CODEUP_KPI_DEFINITIONS.map((def) => {
            const Icon = kpiIcon(def.label);
            return (
              <Card
                key={def.id}
                padding="md"
                className="flex flex-col justify-between gap-3 border-t-2 border-t-violet/60"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-text-secondary">
                      <Icon className="h-3.5 w-3.5 text-violet" aria-hidden="true" />
                      {def.label}
                    </span>
                    <Badge variant="neutral">Target</Badge>
                  </div>
                  <p className="mt-2.5 font-mono text-xl font-semibold text-text-primary">
                    {def.id === 'roas' ? 'Not set' : 'Awaiting approval'}
                  </p>
                </div>
                <div className="border-t border-deep-blue pt-2.5 text-xs text-text-secondary">
                  <p>Target: {def.demo_target_label}</p>
                  <p className="mt-0.5 font-mono text-[11px] text-text-muted">{def.formula}</p>
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((item) => {
            const isRoasUnset = item.kpi_name === 'ROAS' && item.numeric_value === null;
            const Icon = kpiIcon(item.kpi_name);
            return (
              <Card
                key={item.kpi_name}
                padding="md"
                className={`flex flex-col justify-between gap-3 border-t-2 ${
                  isRoasUnset
                    ? 'border-t-amber/70'
                    : item.data_status === 'REAL'
                      ? 'border-t-teal'
                      : 'border-t-violet'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 text-xs font-medium text-text-secondary">
                      <Icon
                        className={`h-3.5 w-3.5 ${isRoasUnset ? 'text-amber' : 'text-teal'}`}
                        aria-hidden="true"
                      />
                      {item.kpi_name}
                    </span>
                    <Badge variant={item.data_status === 'REAL' ? 'teal' : 'info'}>
                      {item.data_status}
                    </Badge>
                  </div>
                  <p className="mt-2.5 font-mono text-2xl font-semibold tracking-tight text-text-primary tabular-nums">
                    {isRoasUnset ? 'Not set' : item.value_display}
                  </p>
                </div>

                <div className="flex flex-col gap-1 border-t border-deep-blue pt-2.5 text-xs text-text-secondary">
                  {item.numerator !== null && item.denominator !== null ? (
                    <span className="font-mono text-text-primary">
                      {formatIndianNumber(item.numerator)} / {formatIndianNumber(item.denominator)}
                    </span>
                  ) : item.numerator !== null ? (
                    <span className="font-mono text-text-primary">
                      Count: {formatIndianNumber(item.numerator)}
                    </span>
                  ) : (
                    <span>Not set until revenue data exists</span>
                  )}
                  <span>Target: {item.target_display}</span>
                  <span className="font-mono text-[11px] text-text-muted">{item.formula}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
