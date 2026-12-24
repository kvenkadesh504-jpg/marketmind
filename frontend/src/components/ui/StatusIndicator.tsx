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
    textClass: 'text-[#5EE3C0]',
  },
  completed: {
    defaultLabel: 'Completed',
    dotClass: 'bg-emerald',
    textClass: 'text-[#5EE3C0]',
  },
  queued: {
    defaultLabel: 'Queued',
    dotClass: 'bg-violet',
    textClass: 'text-[#B9A7F5]',
  },
  idle: {
    defaultLabel: 'Idle',
    dotClass: 'bg-text-muted',
    textClass: 'text-text-secondary',
  },
  warning: {
    defaultLabel: 'Attention',
    dotClass: 'bg-amber',
    textClass: 'text-[#F2C97D]',
  },
  error: {
    defaultLabel: 'Error',
    dotClass: 'bg-rose',
    textClass: 'text-[#F49AA6]',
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
