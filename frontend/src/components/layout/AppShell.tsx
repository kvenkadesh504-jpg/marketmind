import {
  Activity,
  BarChart3,
  Bot,
  Briefcase,
  ChevronRight,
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
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sun,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { useTheme } from '@/app/useTheme';
import { useToast } from '@/app/useToast';
import { useWorkflow } from '@/app/useWorkflow';
import { Badge, Button, StatusIndicator } from '@/components/ui';
import { cn, formatInrCurrency } from '@/lib';

interface NavItem {
  to: string;
  label: string;
  group: string;
  icon: typeof Activity;
}

const NAV_GROUPS: ReadonlyArray<{
  label: string;
  items: ReadonlyArray<NavItem>;
}> = [
  {
    label: 'Overview',
    items: [
      { to: '/', label: 'Dashboard', group: 'Overview', icon: Activity },
      { to: '/workspace', label: 'Workspace', group: 'Overview', icon: Briefcase },
      { to: '/workflow', label: 'Workflow', group: 'Overview', icon: GitBranch },
    ],
  },
  {
    label: 'Execution & Studio',
    items: [
      { to: '/agents', label: 'Agents', group: 'Execution & Studio', icon: Bot },
      { to: '/campaigns', label: 'Campaigns', group: 'Execution & Studio', icon: Megaphone },
      { to: '/content', label: 'Content Studio', group: 'Execution & Studio', icon: Palette },
    ],
  },
  {
    label: 'Intelligence & Ops',
    items: [
      { to: '/analytics', label: 'Analytics', group: 'Intelligence & Ops', icon: BarChart3 },
      { to: '/optimization', label: 'Optimization', group: 'Intelligence & Ops', icon: Sparkles },
      { to: '/integrations', label: 'Integrations', group: 'Intelligence & Ops', icon: Plug },
      { to: '/reports', label: 'Reports & History', group: 'Intelligence & Ops', icon: FileText },
    ],
  },
];

const ALL_NAV_ITEMS: readonly NavItem[] = NAV_GROUPS.flatMap((g) => g.items);
const SIDEBAR_STORAGE_KEY = 'marketmind-sidebar-collapsed';

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { theme, toggleTheme } = useTheme();
  const { notify } = useToast();
  const { health, defaultProfile, activeRun, apiError, clearError, refreshHealth } = useWorkflow();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });
  const [isRefreshingHealth, setIsRefreshingHealth] = useState(false);

  const activeNavItem =
    ALL_NAV_ITEMS.find((item) =>
      item.to === '/' ? pathname === '/' : pathname.startsWith(item.to),
    ) ?? ALL_NAV_ITEMS[0]!;

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      return next;
    });
  };

  const handleRefreshHealth = async () => {
    setIsRefreshingHealth(true);
    await refreshHealth();
    setIsRefreshingHealth(false);
    notify({
      title: 'Backend health refreshed',
      description: 'Checked FastAPI connectivity, SQLite readiness, and provider flags.',
      variant: 'info',
    });
  };

  const renderSidebar = (isCompact: boolean) => (
    <div className="flex h-full flex-col justify-between gap-5 p-3">
      <div className="flex flex-col gap-5">
        <div className={cn('flex items-center gap-3 pt-1', isCompact ? 'justify-center' : 'px-2')}>
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-cobalt bg-cobalt text-[var(--mm-primary-fg)]">
            <Layers className="h-4.5 w-4.5" aria-hidden="true" />
          </div>
          {!isCompact && (
            <div className="min-w-0">
              <p className="font-display truncate text-base font-medium tracking-tight text-text-primary">
                MarketMind AI
              </p>
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.1em] text-text-muted">
                Neo-Luxury Intel
              </p>
            </div>
          )}
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-4">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="flex flex-col gap-1">
              {!isCompact && (
                <p className="px-3 text-[11px] font-semibold uppercase tracking-wider text-text-muted">
                  {group.label}
                </p>
              )}
              {group.items.map((item) => {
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
                        'flex items-center rounded-[3px] py-2 text-sm font-medium transition-colors duration-150',
                        isCompact ? 'justify-center px-2' : 'gap-2.5 px-3',
                        isActive
                          ? 'border border-deep-blue border-l-2 border-l-cobalt bg-surface text-text-primary'
                          : 'border border-transparent text-text-secondary hover:bg-surface/70 hover:text-text-primary',
                      )
                    }
                  >
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                    {!isCompact && <span className="truncate">{item.label}</span>}
                  </NavLink>
                );
              })}
            </div>
          ))}
        </nav>

        {!isCompact && (
          <div className="rounded-xl border border-deep-blue bg-surface p-3.5">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-text-muted">
              Sample Profile
            </p>
            <p className="mt-1 text-sm font-semibold text-text-primary">
              {defaultProfile?.default_input.business_name ?? 'CodeUp Academy'}
            </p>
            <p className="mt-0.5 text-xs text-text-secondary">
              {defaultProfile?.default_input.location ?? 'Coimbatore, Tamil Nadu'}
            </p>
            <div className="mt-2.5 flex flex-wrap gap-1.5">
              <Badge variant="teal">
                {formatInrCurrency(defaultProfile?.default_input.total_budget ?? 10000)}
              </Badge>
              <Badge variant="violet">
                {defaultProfile?.default_input.target_registrations ?? 200} target
              </Badge>
            </div>
          </div>
        )}
      </div>

      <div className="flex flex-col gap-2">
        {!isCompact && (
          <div className="rounded-xl border border-deep-blue bg-surface p-3">
            <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-teal" aria-hidden="true" />
              <span>System Status</span>
            </div>
            <div className="mt-2 flex flex-col gap-1.5 text-xs text-text-secondary">
              <div className="flex items-center justify-between">
                <span>FastAPI</span>
                <StatusIndicator
                  status={health?.status === 'ok' ? 'active' : 'error'}
                  label={health?.status === 'ok' ? 'Online' : 'Offline'}
                />
              </div>
              <div className="flex items-center justify-between">
                <span>SQLite</span>
                <span className="font-mono text-text-primary">
                  {health?.database_connected ? 'Ready' : 'Down'}
                </span>
              </div>
            </div>
          </div>
        )}

        <button
          type="button"
          onClick={toggleCollapsed}
          aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          className="hidden lg:flex items-center justify-center gap-2 rounded-lg border border-deep-blue bg-surface px-2.5 py-2 text-xs font-medium text-text-secondary hover:bg-surface-elevated hover:text-text-primary cursor-pointer"
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
              <span>Collapse Sidebar</span>
            </>
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-canvas text-text-primary">
      {/* Desktop Fixed Collapsible Sidebar */}
      <aside
        className={cn(
          'hidden shrink-0 border-r border-deep-blue bg-navy transition-[width] duration-200 lg:block',
          collapsed ? 'w-[72px]' : 'w-64',
        )}
      >
        <div className="sticky top-0 h-screen overflow-y-auto">{renderSidebar(collapsed)}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-canvas/80"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 overflow-y-auto border-r border-deep-blue bg-navy">
            <div className="flex justify-end p-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setMobileNavOpen(false)}
                aria-label="Close navigation"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            {renderSidebar(false)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-deep-blue bg-navy px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3 min-w-0">
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>

            {/* Breadcrumb Trail */}
            <nav
              aria-label="Breadcrumb"
              className="flex items-center gap-1.5 text-xs text-text-secondary"
            >
              <span className="hidden sm:inline font-medium text-text-muted">MarketMind AI</span>
              <ChevronRight
                className="hidden sm:inline h-3.5 w-3.5 text-text-muted"
                aria-hidden="true"
              />
              <span className="hidden md:inline text-text-muted">{activeNavItem.group}</span>
              <ChevronRight
                className="hidden md:inline h-3.5 w-3.5 text-text-muted"
                aria-hidden="true"
              />
              <span className="font-semibold text-text-primary">{activeNavItem.label}</span>
            </nav>

            <div className="hidden xl:flex items-center gap-1.5 pl-2">
              <Badge variant="warning" size="sm">
                Simulation Mode
              </Badge>
              <Badge variant="teal" size="sm">
                Verified Actuals: 0
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {activeRun && (
              <span className="hidden rounded-md border border-deep-blue bg-surface px-2.5 py-1 font-mono text-xs text-text-secondary sm:inline">
                Run: <strong className="text-text-primary">{activeRun.run_id}</strong>
              </span>
            )}
            <Button
              variant="outline"
              size="sm"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              leftIcon={
                theme === 'dark' ? (
                  <Sun className="h-3.5 w-3.5" />
                ) : (
                  <Moon className="h-3.5 w-3.5" />
                )
              }
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </Button>
            <Button
              variant="secondary"
              size="sm"
              onClick={() => void handleRefreshHealth()}
              isLoading={isRefreshingHealth}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
            >
              API Status
            </Button>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {apiError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose/40 bg-[var(--mm-rose-soft)] px-4 py-3 text-sm text-[var(--mm-rose-text)]"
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
