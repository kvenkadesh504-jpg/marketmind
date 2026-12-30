import { useId, type SelectHTMLAttributes } from 'react';
import { ChevronDown } from 'lucide-react';
import { cn } from '@/lib';

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  options: readonly SelectOption[];
  placeholder?: string;
  helperText?: string;
  error?: string;
}

export function Select({
  label,
  options,
  placeholder,
  helperText,
  error,
  id,
  className,
  ...props
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helperId = `${selectId}-helper`;

  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      {label && (
        <label htmlFor={selectId} className="text-sm font-medium text-text-primary">
          {label}
        </label>
      )}

      <div className="relative flex min-w-0 items-center">
        <select
          id={selectId}
          aria-invalid={error ? true : undefined}
          aria-describedby={helperText || error ? helperId : undefined}
          className={cn(
            'h-10 w-full appearance-none rounded-[4px] border bg-surface-elevated pl-3 pr-9 text-sm text-text-primary',
            'transition-colors duration-150 cursor-pointer',
            'focus:outline-none focus:border-cobalt focus:ring-2 focus:ring-cobalt/20',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            error ? 'border-rose focus:border-rose focus:ring-rose/25' : 'border-deep-blue',
            className,
          )}
          {...props}
        >
          {placeholder && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>

        <ChevronDown
          className="pointer-events-none absolute right-3 h-4 w-4 text-text-secondary"
          aria-hidden="true"
        />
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
