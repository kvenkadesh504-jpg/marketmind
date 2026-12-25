import { useWorkflow } from '@/app/useWorkflow';
import { Badge, Card } from '@/components/ui';
import { CODEUP_KPI_DEFINITIONS, formatIndianNumber } from '@/lib';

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
            Numerator, denominator, and formula displayed for every metric.
          </p>
        </div>
        <Badge variant="info">Forecast / Estimated Results (SIMULATED)</Badge>
      </div>

      {kpis.length === 0 ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {CODEUP_KPI_DEFINITIONS.map((def) => (
            <Card key={def.id} padding="sm" className="flex flex-col justify-between gap-2">
              <div>
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-medium text-text-secondary">{def.label}</span>
                  <Badge variant="neutral">Target</Badge>
                </div>
                <p className="mt-2 font-mono text-xl font-semibold text-text-primary">
                  {def.id === 'roas' ? 'Not set' : 'Awaiting approval'}
                </p>
              </div>
              <div className="border-t border-deep-blue pt-2 text-xs text-text-secondary">
                <p>Target: {def.demo_target_label}</p>
                <p className="mt-0.5 font-mono text-[12px]">{def.formula}</p>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {kpis.map((item) => {
            const isRoasUnset = item.kpi_name === 'ROAS' && item.numeric_value === null;
            return (
              <Card
                key={item.kpi_name}
                padding="sm"
                className="flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-text-secondary">{item.kpi_name}</span>
                    <Badge variant={item.data_status === 'REAL' ? 'emerald' : 'info'}>
                      {item.data_status}
                    </Badge>
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-text-primary tabular-nums">
                    {isRoasUnset ? 'Not set' : item.value_display}
                  </p>
                </div>

                <div className="border-t border-deep-blue pt-2.5 text-xs text-text-secondary flex flex-col gap-1">
                  {item.numerator !== null && item.denominator !== null ? (
                    <span className="font-mono">
                      {formatIndianNumber(item.numerator)} / {formatIndianNumber(item.denominator)}
                    </span>
                  ) : item.numerator !== null ? (
                    <span className="font-mono">Count: {formatIndianNumber(item.numerator)}</span>
                  ) : (
                    <span>Not set until revenue data exists</span>
                  )}
                  <span>Target: {item.target_display}</span>
                  <span className="font-mono text-text-muted">{item.formula}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
