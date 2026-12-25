import type { HTMLAttributes } from 'react';
import { cn } from '@/lib';
import type { AgentStatus } from '@/types';

export type StatusState = AgentStatus;

export interface StatusIndicatorProps extends HTMLAttributes<HTMLDivElement> {
  status: StatusState;
  label?: string;
  showLabel?: boolean;
}

const statusConfig: Record<
  StatusState,
  { defaultLabel: string; dotClass: string; textClass: string }
> = {
  active: {
    defaultLabel: 'Active',
    dotClass: 'bg-emerald',
    textClass: 'text-[var(--mm-sage-text)]',
  },
  completed: {
    defaultLabel: 'Completed',
    dotClass: 'bg-emerald',
    textClass: 'text-[var(--mm-sage-text)]',
  },
  queued: {
    defaultLabel: 'Queued',
    dotClass: 'bg-violet',
    textClass: 'text-[var(--mm-violet-text)]',
  },
  idle: {
    defaultLabel: 'Idle',
    dotClass: 'bg-text-muted',
    textClass: 'text-text-secondary',
  },
  warning: {
    defaultLabel: 'Attention',
    dotClass: 'bg-terracotta',
    textClass: 'text-[var(--mm-amber-text)]',
  },
  error: {
    defaultLabel: 'Error',
    dotClass: 'bg-rose',
    textClass: 'text-[var(--mm-rose-text)]',
  },
};

export function StatusIndicator({
  status,
  label,
  showLabel = true,
  className,
  ...props
}: StatusIndicatorProps) {
  const config = statusConfig[status];
  const displayLabel = label ?? config.defaultLabel;

  return (
    <div
      className={cn('inline-flex items-center gap-2 text-xs font-medium', className)}
      role="status"
      aria-label={displayLabel}
      {...props}
    >
      <span className={cn('h-2 w-2 rounded-full shrink-0', config.dotClass)} aria-hidden="true" />
      {showLabel && <span className={config.textClass}>{displayLabel}</span>}
    </div>
  );
}
