import type { HTMLAttributes } from 'react';
import { cn } from '@/lib';

export type SkeletonVariant = 'text' | 'rectangular' | 'circular';

export interface SkeletonProps extends HTMLAttributes<HTMLDivElement> {
  variant?: SkeletonVariant;
}

const variantClasses: Record<SkeletonVariant, string> = {
  text: 'h-4 w-full rounded-[3px]',
  rectangular: 'h-24 w-full rounded-[6px]',
  circular: 'h-10 w-10 rounded-full',
};

export function Skeleton({ variant = 'rectangular', className, ...props }: SkeletonProps) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        'bg-surface-elevated border border-deep-blue/60',
        variantClasses[variant],
        className,
      )}
      {...props}
    />
  );
}
