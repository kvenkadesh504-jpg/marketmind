import type { HTMLAttributes } from 'react';
import { cn } from '@/lib';

export type BadgeVariant =
  'neutral' | 'teal' | 'violet' | 'emerald' | 'info' | 'warning' | 'danger' | 'lime';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-elevated text-text-secondary border-deep-blue',
  teal: 'bg-[var(--mm-sage-soft)] text-[var(--mm-sage-text)] border-emerald/35',
  violet: 'bg-[var(--mm-violet-soft)] text-[var(--mm-violet-text)] border-[#D98B68]/50',
  emerald: 'bg-[var(--mm-sage-soft)] text-[var(--mm-sage-text)] border-emerald/35',
  info: 'bg-[var(--mm-teal-soft)] text-[var(--mm-teal-text)] border-cobalt/35',
  warning: 'bg-[var(--mm-amber-soft)] text-[var(--mm-amber-text)] border-amber/35',
  danger: 'bg-[var(--mm-rose-soft)] text-[var(--mm-rose-text)] border-rose/35',
  lime: 'bg-[var(--mm-cobalt)] text-[var(--mm-primary-fg)] border-cobalt',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[10.5px] rounded-[3px] tracking-[0.04em] uppercase',
  md: 'px-2.5 py-1 text-[11px] rounded-[3px] tracking-[0.04em] uppercase',
};

export function Badge({
  variant = 'neutral',
  size = 'sm',
  className,
  children,
  ...props
}: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 border font-medium leading-none whitespace-nowrap',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {children}
    </span>
  );
}
