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
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h2 className="text-lg font-medium text-text-primary">Campaign Performance</h2>
          <p className="text-xs text-text-secondary">{reportingPeriod} · Modeled forecast values</p>
        </div>
        <Badge variant="warning">Forecast / Simulated</Badge>
      </div>

      {kpis.length === 0 ? (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {CODEUP_KPI_DEFINITIONS.map((def) => (
            <Card key={def.id} padding="md" className="flex flex-col justify-between gap-3">
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-medium text-text-secondary">{def.label}</span>
                  <span className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                    Target
                  </span>
                </div>
                <p className="mt-2 font-mono text-xl font-semibold text-text-primary">
                  {def.id === 'roas' ? 'Not set' : 'Pending'}
                </p>
              </div>
              <div className="border-t border-deep-blue pt-2 text-[11px] text-text-muted">
                <span>Target: {def.demo_target_label}</span>
              </div>
            </Card>
          ))}
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {kpis.map((item) => {
            const isRoasUnset = item.kpi_name === 'ROAS' && item.numeric_value === null;
            return (
              <Card
                key={item.kpi_name}
                padding="md"
                className="flex flex-col justify-between gap-3"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-text-secondary">{item.kpi_name}</span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-text-muted">
                      {item.data_status}
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold tracking-tight text-text-primary tabular-nums">
                    {isRoasUnset ? 'Not set' : item.value_display}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-deep-blue pt-2 text-[11px] text-text-secondary">
                  <span className="font-mono text-text-muted">
                    {item.numerator !== null && item.denominator !== null
                      ? `${formatIndianNumber(item.numerator)} / ${formatIndianNumber(item.denominator)}`
                      : item.numerator !== null
                        ? `Count ${formatIndianNumber(item.numerator)}`
                        : 'Awaiting revenue'}
                  </span>
                  <span className="text-right text-text-muted">Goal: {item.target_display}</span>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </section>
  );
}
