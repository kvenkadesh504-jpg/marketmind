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
    <div className="rounded-[4px] border border-[#3E4046] bg-[var(--mm-tooltip-bg)] px-3 py-2 text-xs text-[var(--mm-tooltip-fg)] shadow-md">
      {label && <p className="mb-1.5 font-semibold text-[#F5F0E7]">{label}</p>}
      <div className="flex flex-col gap-1">
        {payload.map((entry, idx) => (
          <div key={`${entry.name ?? 'series'}-${idx}`} className="flex items-center gap-2">
            <span
              className="h-2 w-2 rounded-[2px] shrink-0"
              style={{ backgroundColor: entry.color ?? '#D98B68' }}
              aria-hidden="true"
            />
            <span className="text-[#D8D1C7]">{entry.name}:</span>
            <span className="font-mono font-medium text-[#F5F0E7]">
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
