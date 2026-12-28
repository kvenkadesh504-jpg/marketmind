import {
  BarChart3,
  Briefcase,
  ChevronDown,
  FileText,
  GitBranch,
  Layers,
  LayoutDashboard,
  Megaphone,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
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
  icon: typeof LayoutDashboard;
  secondaryPaths?: readonly string[];
}

const PRIMARY_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: '/', label: 'Overview', icon: LayoutDashboard },
  { to: '/workspace', label: 'Workspace', icon: Briefcase },
  {
    to: '/workflow',
    label: 'Strategy Workflow',
    icon: GitBranch,
    secondaryPaths: ['/agents'],
  },
  { to: '/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/content', label: 'Content Studio', icon: Palette },
  {
    to: '/analytics',
    label: 'Performance',
    icon: BarChart3,
    secondaryPaths: ['/optimization'],
  },
  { to: '/reports', label: 'Reports', icon: FileText },
];

const SECONDARY_ROUTE_LABELS: ReadonlyArray<{ prefix: string; label: string }> = [
  { prefix: '/agents', label: 'Agent Details' },
  { prefix: '/optimization', label: 'Optimization' },
  { prefix: '/integrations', label: 'Integrations' },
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

  const activeMobileLabel =
    SECONDARY_ROUTE_LABELS.find((entry) => pathname.startsWith(entry.prefix))?.label ??
    PRIMARY_NAV_ITEMS.find((item) =>
      item.to === '/' ? pathname === '/' : pathname.startsWith(item.to),
    )?.label ??
    'Overview';

  const renderNavLink = (item: NavItem, isCompact: boolean) => {
    const Icon = item.icon;
    const isSecondaryActive =
      item.secondaryPaths?.some((prefix) => pathname.startsWith(prefix)) ?? false;

    return (
      <NavLink
        key={item.to}
        to={item.to}
        end={item.to === '/'}
        title={isCompact ? item.label : undefined}
        onClick={() => setMobileNavOpen(false)}
        className={({ isActive }) => {
          const active = isActive || isSecondaryActive;
          return cn(
            'group relative flex items-center rounded-[5px] py-2 text-[13.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D98B68]/60',
            isCompact ? 'justify-center px-2' : 'gap-3 px-3',
            active
              ? 'bg-[var(--mm-sidebar-active)] text-[var(--mm-sidebar-text)]'
              : 'text-[var(--mm-sidebar-secondary)] hover:bg-[var(--mm-sidebar-hover)] hover:text-[var(--mm-sidebar-text)]',
          );
        }}
      >
        {({ isActive }) => {
          const active = isActive || isSecondaryActive;
          return (
            <>
              {active && !isCompact && (
                <span
                  className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-[#B65338]"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors duration-150',
                  active
                    ? 'text-[#D98B68]'
                    : 'text-[var(--mm-sidebar-muted)] group-hover:text-[var(--mm-sidebar-secondary)]',
                )}
                aria-hidden="true"
              />
              {!isCompact && <span className="truncate tracking-[-0.005em]">{item.label}</span>}
            </>
          );
        }}
      </NavLink>
    );
  };

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  };

  const renderSidebar = (isCompact: boolean, onCloseMobile?: () => void) => (
    <div className="flex h-full flex-col justify-between gap-4 px-3 py-4 text-[var(--mm-sidebar-text)]">
      <div className="flex flex-col gap-5">
        <div
          className={cn(
            'flex items-center gap-2.5 border-b border-[var(--mm-sidebar-border)] pb-4',
            isCompact ? 'justify-center' : 'justify-between px-1.5',
          )}
        >
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border border-[#D98B68]/35 bg-cobalt text-[#F5F0E7]">
              <Layers className="h-4 w-4" aria-hidden="true" />
            </div>
            {!isCompact && (
              <p className="font-display truncate text-[16.5px] font-semibold leading-tight tracking-[-0.02em] text-[var(--mm-sidebar-text)]">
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
          {PRIMARY_NAV_ITEMS.map((item) => renderNavLink(item, isCompact))}
        </nav>
      </div>

      <div className="flex flex-col gap-2 border-t border-[var(--mm-sidebar-border)] pt-3">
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
          collapsed ? 'w-[68px]' : 'w-60',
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
              {activeMobileLabel}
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
