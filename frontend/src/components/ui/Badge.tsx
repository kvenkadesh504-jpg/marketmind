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
  teal: 'bg-[var(--mm-sage-soft)] text-[var(--mm-sage-text)] border-sage/60',
  violet: 'bg-[var(--mm-violet-soft)] text-[var(--mm-violet-text)] border-violet/40',
  emerald: 'bg-[var(--mm-sage-soft)] text-[var(--mm-sage-text)] border-sage/60',
  info: 'bg-[var(--mm-teal-soft)] text-[var(--mm-teal-text)] border-cobalt/35',
  warning: 'bg-[var(--mm-amber-soft)] text-[var(--mm-amber-text)] border-terracotta/50',
  danger: 'bg-[var(--mm-rose-soft)] text-[var(--mm-rose-text)] border-rose/45',
};

const sizeClasses: Record<BadgeSize, string> = {
  sm: 'px-2 py-0.5 text-[11px] rounded-[2px] tracking-wide uppercase',
  md: 'px-2.5 py-1 text-[11px] rounded-[2px] tracking-wide uppercase',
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
