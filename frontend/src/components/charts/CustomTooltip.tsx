export interface ChartTooltipPayloadItem {
  name?: string;
  value?: number | string;
  color?: string;
}

export interface CustomTooltipProps {
  active?: boolean;
  payload?: ChartTooltipPayloadItem[];
  label?: string;
  valuePrefix?: string;
}

export function CustomTooltip({ active, payload, label, valuePrefix = '' }: CustomTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  return (
    <div className="rounded-lg border border-deep-blue bg-navy px-3 py-2 text-xs shadow-lg">
      {label && <p className="mb-1 font-semibold text-text-primary">{label}</p>}
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name ?? 'series'}-${idx}`} className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-full shrink-0"
              style={{ backgroundColor: entry.color ?? 'var(--mm-teal)' }}
              aria-hidden="true"
            />
            <span className="text-text-secondary">{entry.name}:</span>
            <span className="font-mono font-medium text-text-primary">
              {valuePrefix}
              {typeof entry.value === 'number'
                ? new Intl.NumberFormat('en-IN').format(entry.value)
                : entry.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
