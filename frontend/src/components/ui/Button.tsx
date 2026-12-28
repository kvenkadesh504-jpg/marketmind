import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '@/lib';

export type ButtonVariant = 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger';
export type ButtonSize = 'sm' | 'md' | 'lg';

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  isLoading?: boolean;
  leftIcon?: ReactNode;
  rightIcon?: ReactNode;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    'bg-cobalt text-[var(--mm-primary-fg)] font-semibold border border-cobalt hover:bg-[var(--mm-cobalt-hover)] hover:border-[var(--mm-cobalt-hover)]',
  secondary:
    'bg-surface text-text-primary border border-[var(--mm-border-strong)] hover:border-cobalt/50 hover:bg-surface-elevated',
  outline:
    'bg-transparent text-text-primary border border-[var(--mm-border-strong)] hover:bg-surface-elevated hover:border-cobalt/40',
  ghost:
    'bg-transparent text-text-secondary border border-transparent hover:bg-surface-elevated hover:text-text-primary',
  danger:
    'bg-[var(--mm-rose-soft)] text-[var(--mm-rose-text)] border border-rose/40 hover:border-rose',
};

const sizeClasses: Record<ButtonSize, string> = {
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-[4px]',
  md: 'h-9 px-4 text-sm gap-2 rounded-[4px]',
  lg: 'h-11 px-6 text-sm gap-2.5 rounded-[4px]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  isLoading = false,
  leftIcon,
  rightIcon,
  disabled,
  className,
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || isLoading;

  return (
    <button
      type={type}
      disabled={isDisabled}
      className={cn(
        'inline-flex items-center justify-center font-medium tracking-[0.01em] transition-colors duration-150',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mm-focus-ring)] focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
        'disabled:opacity-50 disabled:pointer-events-none cursor-pointer',
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    >
      {isLoading ? (
        <Loader2 className="h-3.5 w-3.5 animate-spin shrink-0" aria-hidden="true" />
      ) : (
        leftIcon && <span className="shrink-0 inline-flex items-center">{leftIcon}</span>
      )}
      <span>{children}</span>
      {!isLoading && rightIcon && (
        <span className="shrink-0 inline-flex items-center">{rightIcon}</span>
      )}
    </button>
  );
}
