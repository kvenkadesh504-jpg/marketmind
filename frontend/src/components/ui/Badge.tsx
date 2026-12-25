import type { HTMLAttributes } from 'react';
import { cn } from '@/lib';

export type BadgeVariant =
  'neutral' | 'teal' | 'violet' | 'emerald' | 'info' | 'warning' | 'danger';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-surface-elevated text-text-secondary border-deep-blue',
  teal: 'bg-[var(--mm-teal-soft)] text-[var(--mm-teal-text)] border-teal/40',
  violet: 'bg-[var(--mm-violet-soft)] text-[var(--mm-violet-text)] border-violet/40',
  emerald: 'bg-[var(--mm-teal-soft)] text-[var(--mm-teal-text)] border-teal/40',
  info: 'bg-surface-elevated text-text-primary border-[var(--mm-border-strong)]',
  warning: 'bg-[var(--mm-amber-soft)] text-[var(--mm-amber-text)] border-amber/40',
  danger: 'bg-[var(--mm-rose-soft)] text-[var(--mm-rose-text)] border-rose/40',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-xs rounded-md',
  md: 'px-2.5 py-1 text-xs rounded-md',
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
