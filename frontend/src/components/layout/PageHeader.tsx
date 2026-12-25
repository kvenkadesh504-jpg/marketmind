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
  eyebrow,
  badge,
  meta,
  actions,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        'flex flex-col gap-4 border-b border-deep-blue pb-6 md:flex-row md:items-start md:justify-between',
        className,
      )}
    >
      <div className="flex flex-col gap-1.5 min-w-0">
        {eyebrow && (
          <div className="flex items-center gap-2 text-xs font-medium text-text-secondary">
            {eyebrow}
          </div>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="font-display text-3xl font-medium tracking-[-0.02em] text-text-primary sm:text-[2.1rem] sm:leading-tight">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="max-w-3xl text-sm text-text-secondary">{description}</p>}
        {meta && (
          <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-text-secondary">
            {meta}
          </div>
        )}
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  );
}
