import { createContext, useContext, useId, useState, type ReactNode } from 'react';
import { cn } from '@/lib';

export type TabsVariant = 'pill' | 'underline';

interface TabsContextValue {
  activeValue: string;
  onSelect: (value: string) => void;
  variant: TabsVariant;
  baseId: string;
}

const TabsContext = createContext<TabsContextValue | null>(null);

function useTabsContext(): TabsContextValue {
  const ctx = useContext(TabsContext);
  if (!ctx) {
    throw new Error('Tabs subcomponents must be rendered inside <Tabs>.');
  }
  return ctx;
}

export interface TabsProps {
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  variant?: TabsVariant;
  className?: string;
  children: ReactNode;
}

export function Tabs({
  defaultValue = '',
  value,
  onValueChange,
  variant = 'pill',
  className,
  children,
}: TabsProps) {
  const [internalValue, setInternalValue] = useState(defaultValue);
  const baseId = useId();
  const activeValue = value !== undefined ? value : internalValue;

  const handleSelect = (nextValue: string) => {
    if (value === undefined) {
      setInternalValue(nextValue);
    }
    onValueChange?.(nextValue);
  };

  return (
    <TabsContext.Provider value={{ activeValue, onSelect: handleSelect, variant, baseId }}>
      <div className={cn('w-full', className)}>{children}</div>
    </TabsContext.Provider>
  );
}

export interface TabsListProps {
  className?: string;
  children: ReactNode;
  'aria-label'?: string;
}

export function TabsList({ className, children, 'aria-label': ariaLabel }: TabsListProps) {
  const { variant } = useTabsContext();

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={cn(
        variant === 'pill'
          ? 'inline-flex items-center gap-1 rounded-[5px] border border-deep-blue bg-surface-elevated/70 p-1'
          : 'flex items-center gap-6 overflow-x-auto overflow-y-hidden border-b border-deep-blue pb-px',
        className,
      )}
    >
      {children}
    </div>
  );
}

export interface TabsTriggerProps {
  value: string;
  disabled?: boolean;
  className?: string;
  children: ReactNode;
}

export function TabsTrigger({ value, disabled = false, className, children }: TabsTriggerProps) {
  const { activeValue, onSelect, variant, baseId } = useTabsContext();
  const isActive = activeValue === value;

  return (
    <button
      type="button"
      role="tab"
      id={`${baseId}-tab-${value}`}
      aria-selected={isActive}
      aria-controls={`${baseId}-panel-${value}`}
      disabled={disabled}
      onClick={() => onSelect(value)}
      className={cn(
        'inline-flex items-center justify-center text-sm font-medium transition-colors duration-150 cursor-pointer',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--mm-focus-ring)]',
        'disabled:opacity-50 disabled:pointer-events-none',
        variant === 'pill'
          ? cn(
              'rounded-[4px] px-3 py-1.5 whitespace-nowrap',
              isActive
                ? 'bg-cobalt text-[var(--mm-primary-fg)]'
                : 'text-text-secondary hover:text-text-primary',
            )
          : cn(
              '-mb-px border-b-2 pb-2.5 pt-1 whitespace-nowrap',
              isActive
                ? 'border-cobalt text-text-primary font-semibold'
                : 'border-transparent text-text-secondary hover:text-text-primary',
            ),
        className,
      )}
    >
      {children}
    </button>
  );
}

export interface TabsContentProps {
  value: string;
  className?: string;
  children: ReactNode;
}

export function TabsContent({ value, className, children }: TabsContentProps) {
  const { activeValue, baseId } = useTabsContext();

  if (activeValue !== value) {
    return null;
  }

  return (
    <div
      role="tabpanel"
      id={`${baseId}-panel-${value}`}
      aria-labelledby={`${baseId}-tab-${value}`}
      className={cn('pt-4 focus:outline-none', className)}
    >
      {children}
    </div>
  );
}
