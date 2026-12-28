import type { ReactNode } from 'react';
import { cn } from '@/lib';

export interface PageHeaderProps {
  title: string;
  description?: string;
  eyebrow?: ReactNode;
  badge?: ReactNode;
  meta?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  badge,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex w-full min-w-0 flex-col gap-3 border-b border-deep-blue pb-4 md:flex-row md:items-end md:justify-between',
        className,
      )}
    >
      <div className="flex min-w-0 flex-col gap-1">
        <div className="flex flex-wrap items-center gap-2.5">
          <h1 className="font-display text-2xl font-semibold tracking-[-0.025em] text-text-primary sm:text-[1.85rem] sm:leading-tight">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="max-w-2xl text-sm text-text-secondary">{description}</p>}
        {meta && (
          <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
            {meta}
          </div>
        )}
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </header>
  );
}
