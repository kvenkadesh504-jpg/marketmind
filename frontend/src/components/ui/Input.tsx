import { useId, type InputHTMLAttributes, type ReactNode } from 'react';
import { cn } from '@/lib';

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  helperText?: string;
  error?: string;
  leftAddon?: ReactNode;
  rightAddon?: ReactNode;
  monospace?: boolean;
}

export function Input({
  label,
  helperText,
  error,
  leftAddon,
  rightAddon,
  monospace = false,
  id,
  className,
  ...props
}: InputProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helperId = `${inputId}-helper`;

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label && (
        <label htmlFor={inputId} className="text-sm font-medium text-text-primary">
          {label}
        </label>
      )}

      <div className="relative flex min-w-0 items-center">
        {leftAddon && (
          <span className="pointer-events-none absolute left-3 inline-flex items-center text-text-secondary">
            {leftAddon}
          </span>
        )}

        <input
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={helperText || error ? helperId : undefined}
          className={cn(
            'h-10 w-full rounded-[4px] border bg-surface-elevated px-3 text-sm text-text-primary placeholder:text-text-muted',
            'transition-colors duration-150',
            'focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            error ? 'border-rose focus:border-rose focus:ring-rose/25' : 'border-deep-blue',
            leftAddon && 'pl-9',
            rightAddon && 'pr-9',
            monospace && 'font-mono',
            className,
          )}
          {...props}
        />

        {rightAddon && (
          <span className="absolute right-3 inline-flex items-center text-text-secondary">
            {rightAddon}
          </span>
        )}
      </div>

      {(error || helperText) && (
        <p
          id={helperId}
          className={cn('text-xs', error ? 'text-[var(--mm-rose-text)]' : 'text-text-secondary')}
        >
          {error ?? helperText}
        </p>
      )}
    </div>
  );
}
