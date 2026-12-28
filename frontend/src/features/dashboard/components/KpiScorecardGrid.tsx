import { useWorkflow } from '@/app/useWorkflow';
import { Badge } from '@/components/ui';
import { DEFAULT_KPI_DEFINITIONS, formatIndianNumber } from '@/lib';

export function KpiScorecardGrid() {
  const { activeRun } = useWorkflow();
  const kpis = activeRun?.analytics_output?.kpis ?? [];
  const reportingPeriod =
    activeRun?.analytics_output?.reporting_period ??
    `Forecast Period (Day 1–${activeRun?.campaign_duration_days ?? 30})`;

  return (
    <section className="flex w-full min-w-0 flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="min-w-0">
          <h2 className="font-display text-lg font-semibold tracking-[-0.02em] text-text-primary">
            Campaign Performance
          </h2>
          <p className="text-xs text-text-secondary">{reportingPeriod} · Modeled forecast values</p>
        </div>
        <Badge variant="violet">Forecast / Simulated</Badge>
      </div>

      <div className="w-full min-w-0 rounded-[6px] border border-deep-blue bg-deep-blue">
        {kpis.length === 0 ? (
          <div className="grid w-full min-w-0 gap-px rounded-[5px] sm:grid-cols-2 lg:grid-cols-3">
            {DEFAULT_KPI_DEFINITIONS.map((def) => (
              <div
                key={def.id}
                className="flex min-w-0 flex-col justify-between gap-3 bg-surface p-5 first:rounded-t-[5px] last:rounded-b-[5px] sm:first:rounded-tr-none sm:last:rounded-bl-none"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 text-xs font-medium text-text-secondary">
                      {def.label}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-text-muted">
                      Target
                    </span>
                  </div>
                  <p className="mt-2 font-mono text-2xl font-semibold text-text-primary">
                    {def.id === 'roas' ? 'Not set' : 'Pending'}
                  </p>
                </div>
                <div className="border-t border-deep-blue/70 pt-2 text-[11px] text-text-muted">
                  <span>{def.formula}</span>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid w-full min-w-0 gap-px rounded-[5px] sm:grid-cols-2 lg:grid-cols-3">
            {kpis.map((item) => {
              const isRoasUnset = item.kpi_name === 'ROAS' && item.numeric_value === null;
              const isPrimary = item.kpi_name === 'Registrations';

              return (
                <div
                  key={item.kpi_name}
                  className={`flex min-w-0 flex-col justify-between gap-3 px-5 py-4 transition-colors duration-150 hover:bg-canvas/75 ${
                    isPrimary ? 'bg-surface-elevated/60' : 'bg-surface'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="min-w-0 text-xs font-semibold text-text-secondary">
                        {item.kpi_name}
                      </span>
                      {isPrimary ? (
                        <Badge variant="lime" size="sm">
                          Primary Goal
                        </Badge>
                      ) : (
                        <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-text-muted">
                          {item.data_status}
                        </span>
                      )}
                    </div>
                    <p className="mt-2 break-words font-mono text-[1.7rem] font-semibold leading-none tracking-[-0.03em] text-text-primary tabular-nums">
                      {isRoasUnset ? 'Not set' : item.value_display}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 border-t border-deep-blue/65 pt-2 text-[11px] text-text-secondary">
                    <span className="font-mono text-text-muted">
                      {item.numerator !== null && item.denominator !== null
                        ? `${formatIndianNumber(item.numerator)} / ${formatIndianNumber(item.denominator)}`
                        : item.numerator !== null
                          ? `Count ${formatIndianNumber(item.numerator)}`
                          : 'Awaiting revenue'}
                    </span>
                    <span className="min-w-0 break-words text-right text-text-muted">
                      Goal: {item.target_display}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}
