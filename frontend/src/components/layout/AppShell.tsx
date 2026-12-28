import {
  Activity,
  BarChart3,
  Bot,
  Briefcase,
  ChevronDown,
  FileText,
  GitBranch,
  Layers,
  Megaphone,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Plug,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTheme } from '@/app/useTheme';
import { useWorkflow } from '@/app/useWorkflow';
import { Button } from '@/components/ui';
import { cn, formatInrCurrency } from '@/lib';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Activity;
}

const NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: '/', label: 'Dashboard', icon: Activity },
  { to: '/workspace', label: 'Workspace', icon: Briefcase },
  { to: '/workflow', label: 'Workflow', icon: GitBranch },
  { to: '/agents', label: 'Agents', icon: Bot },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/content', label: 'Content', icon: Palette },
  { to: '/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/optimization', label: 'Optimization', icon: Sparkles },
  { to: '/integrations', label: 'Integrations', icon: Plug },
  { to: '/reports', label: 'Reports', icon: FileText },
];

const SIDEBAR_STORAGE_KEY = 'marketmind-sidebar-collapsed';

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { activeRun, apiError, clearError } = useWorkflow();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });

  const activeNavItem =
    NAV_ITEMS.find((item) => (item.to === '/' ? pathname === '/' : pathname.startsWith(item.to))) ??
    NAV_ITEMS[0]!;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  };

  const renderSidebar = (isCompact: boolean, onCloseMobile?: () => void) => (
    <div className="flex h-full flex-col justify-between gap-4 p-3.5 text-[var(--mm-sidebar-text)]">
      <div className="flex flex-col gap-5">
        <div
          className={cn(
            'flex items-center gap-2.5',
            isCompact ? 'justify-center' : 'justify-between px-1.5',
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border border-[#D98B68]/40 bg-cobalt text-[#F5F0E7]">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            {!isCompact && (
              <p className="font-display truncate text-[17px] font-semibold leading-tight tracking-[-0.02em] text-[var(--mm-sidebar-text)]">
                MarketMind AI
              </p>
            )}
          </div>
          {onCloseMobile && (
            <button
              type="button"
              onClick={onCloseMobile}
              aria-label="Close navigation"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-[var(--mm-sidebar-border)] text-[var(--mm-sidebar-secondary)] hover:bg-[var(--mm-sidebar-hover)] hover:text-[var(--mm-sidebar-text)] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                title={isCompact ? item.label : undefined}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center rounded-[5px] py-2 text-[13.5px] font-medium transition-colors duration-150',
                    isCompact ? 'justify-center px-2' : 'justify-between gap-2.5 px-2.5',
                    isActive
                      ? 'bg-[var(--mm-sidebar-active)] text-[var(--mm-sidebar-text)] border border-[#B65338]/60'
                      : 'border border-transparent text-[var(--mm-sidebar-secondary)] hover:bg-[var(--mm-sidebar-hover)] hover:text-[var(--mm-sidebar-text)]',
                  )
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex min-w-0 items-center gap-2.5">
                      <Icon
                        className={cn(
                          'h-4 w-4 shrink-0',
                          isActive ? 'text-[#D98B68]' : 'text-[var(--mm-sidebar-muted)]',
                        )}
                        aria-hidden="true"
                      />
                      {!isCompact && <span className="truncate">{item.label}</span>}
                    </span>
                    {!isCompact && isActive && (
                      <span
                        className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#D98B68]"
                        aria-hidden="true"
                      />
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="flex flex-col gap-2">
        {!isCompact && (
          <div className="rounded-[5px] border border-[var(--mm-sidebar-border)] bg-[var(--mm-sidebar-surface)]">
            <button
              type="button"
              onClick={() => setProfileOpen((prev) => !prev)}
              aria-expanded={profileOpen}
              className="flex w-full items-center justify-between px-3 py-2 text-left text-xs font-medium text-[var(--mm-sidebar-secondary)] hover:text-[var(--mm-sidebar-text)] cursor-pointer"
            >
              <span className="truncate">{activeRun?.business_name ?? 'Workspace Profile'}</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 shrink-0 text-[var(--mm-sidebar-muted)] transition-transform duration-150',
                  profileOpen && 'rotate-180',
                )}
                aria-hidden="true"
              />
            </button>
            {profileOpen && (
              <div className="border-t border-[var(--mm-sidebar-border)] px-3 py-2 text-[11.5px] text-[var(--mm-sidebar-secondary)]">
                {activeRun ? (
                  <>
                    <p>{activeRun.location}</p>
                    <p className="mt-1 font-mono text-[#D98B68]">
                      {formatInrCurrency(activeRun.total_budget)} ·{' '}
                      {activeRun.campaign_duration_days}d
                    </p>
                  </>
                ) : (
                  <p className="text-[var(--mm-sidebar-muted)]">
                    Enter your business details in Campaign Brief to begin.
                  </p>
                )}
              </div>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex items-center justify-center gap-2 rounded-[5px] border border-[var(--mm-sidebar-border)] bg-[var(--mm-sidebar-surface)] px-2.5 py-1.5 text-xs font-medium text-[var(--mm-sidebar-secondary)] hover:bg-[var(--mm-sidebar-hover)] hover:text-[var(--mm-sidebar-text)] cursor-pointer"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen w-full bg-canvas text-text-primary">
      {/* Desktop Fixed Collapsible Ink Black Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-[var(--mm-sidebar-border)] bg-[var(--mm-sidebar-bg)] transition-[width] duration-200 lg:block',
          collapsed ? 'w-[68px]' : 'w-56',
        )}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebar(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#202124]/60"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-64 overflow-y-auto border-r border-[var(--mm-sidebar-border)] bg-[var(--mm-sidebar-bg)]">
            {renderSidebar(false, () => setMobileNavOpen(false))}
          </aside>
        </div>
      )}

      {/* Main Content Area — Minimal Global Bar */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-13 items-center justify-between gap-3 border-b border-deep-blue bg-surface px-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <span className="truncate text-sm font-medium text-text-primary lg:hidden">
              {activeNavItem.label}
            </span>
          </div>

          <button
            type="button"
            onClick={toggleTheme}
            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-deep-blue bg-surface text-text-secondary transition-colors duration-150 hover:border-lilac hover:bg-surface-elevated hover:text-text-primary cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4" aria-hidden="true" />
            ) : (
              <Moon className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </header>

        <main className="w-full min-w-0 flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {apiError && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[6px] border border-rose/40 bg-[var(--mm-rose-soft)] px-4 py-2.5 text-sm text-[var(--mm-rose-text)]"
            >
              <span>{apiError}</span>
              <Button variant="ghost" size="sm" onClick={clearError}>
                Dismiss
              </Button>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
