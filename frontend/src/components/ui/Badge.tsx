import type { HTMLAttributes } from 'react';
import { cn } from '@/lib';

export type BadgeVariant = 'neutral' | 'violet' | 'emerald' | 'info' | 'warning' | 'danger';
export type BadgeSize = 'sm' | 'md';

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
  size?: BadgeSize;
}

const variantClasses: Record<BadgeVariant, string> = {
  neutral: 'bg-navy text-text-secondary border-deep-blue',
  violet: 'bg-violet/15 text-[#B9A7F5] border-violet/40',
  emerald: 'bg-emerald/15 text-[#5EE3C0] border-emerald/40',
  info: 'bg-deep-blue/45 text-text-primary border-[#324f84]',
  warning: 'bg-amber/15 text-[#F2C97D] border-amber/40',
  danger: 'bg-rose/15 text-[#F49AA6] border-rose/40',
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
