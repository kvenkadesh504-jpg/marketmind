import {
  BarChart3,
  ChevronDown,
  FileText,
  Layers,
  LayoutDashboard,
  Megaphone,
  Menu,
  Moon,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  PlusCircle,
  Settings,
  Sun,
  X,
} from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { THEME_OPTIONS, type ThemeMode } from '@/app/themeContextDef';
import { useTheme } from '@/app/useTheme';
import { useWorkflow } from '@/app/useWorkflow';
import { Button } from '@/components/ui';
import {
  ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY,
  ACTIVE_CAMPAIGN_CHANGED_EVENT,
  clearActiveCampaignId,
  cn,
  formatInrCurrency,
  getActiveCampaignId,
} from '@/lib';
import { ApiError, marketmindApi } from '@/services/api';

interface NavItem {
  to: string;
  label: string;
  icon: typeof LayoutDashboard;
  secondaryPaths?: readonly string[];
}

const PRIMARY_NAV_ITEMS: ReadonlyArray<NavItem> = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  {
    to: '/new-campaign',
    label: 'New Campaign',
    icon: PlusCircle,
    secondaryPaths: ['/workspace'],
  },
  {
    to: '/business-analysis',
    label: 'Business Analysis',
    icon: BarChart3,
  },
  {
    to: '/campaigns',
    label: 'Campaigns',
    icon: Megaphone,
    secondaryPaths: ['/workflow', '/agents', '/content', '/analytics', '/optimization'],
  },
  { to: '/reports', label: 'Reports', icon: FileText },
  {
    to: '/settings',
    label: 'Settings',
    icon: Settings,
    secondaryPaths: ['/integrations'],
  },
];

const SECONDARY_ROUTE_LABELS: ReadonlyArray<{ prefix: string; label: string }> = [
  { prefix: '/workspace', label: 'New Campaign' },
  { prefix: '/workflow', label: 'Campaigns' },
  { prefix: '/agents', label: 'Campaigns' },
  { prefix: '/content', label: 'Campaigns' },
  { prefix: '/analytics', label: 'Campaigns' },
  { prefix: '/optimization', label: 'Campaigns' },
  { prefix: '/integrations', label: 'Settings' },
];

const SIDEBAR_STORAGE_KEY = 'marketmind-sidebar-collapsed';

export function AppShell({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const { theme, toggleTheme, setTheme } = useTheme();
  const isDarkTheme = THEME_OPTIONS.find((opt) => opt.id === theme)?.isDark ?? false;
  const { activeRun, apiError, clearError } = useWorkflow();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === 'true';
  });
  const [candidateCampaignId, setCandidateCampaignId] = useState<string | null>(() =>
    getActiveCampaignId(),
  );
  const [verifiedCampaignId, setVerifiedCampaignId] = useState<string | null>(null);

  useEffect(() => {
    const handleCampaignChange = (event: Event) => {
      const custom = event as CustomEvent<{ campaignId?: string | null }>;
      const nextId =
        custom.detail && 'campaignId' in custom.detail
          ? (custom.detail.campaignId ?? null)
          : getActiveCampaignId();
      setCandidateCampaignId(nextId);
      if (!nextId) {
        setVerifiedCampaignId(null);
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY) {
        const nextId = getActiveCampaignId();
        setCandidateCampaignId(nextId);
        if (!nextId) {
          setVerifiedCampaignId(null);
        }
      }
    };
    window.addEventListener(ACTIVE_CAMPAIGN_CHANGED_EVENT, handleCampaignChange);
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener(ACTIVE_CAMPAIGN_CHANGED_EVENT, handleCampaignChange);
      window.removeEventListener('storage', handleStorage);
    };
  }, []);

  useEffect(() => {
    if (!candidateCampaignId) {
      return;
    }
    const controller = new AbortController();
    void marketmindApi
      .getCampaignBrief(candidateCampaignId, controller.signal)
      .then((brief) => {
        if (controller.signal.aborted) return;
        if (brief && brief.campaign_id === candidateCampaignId) {
          setVerifiedCampaignId(brief.campaign_id);
        } else {
          clearActiveCampaignId();
          setVerifiedCampaignId(null);
        }
      })
      .catch((err) => {
        if (!controller.signal.aborted && err instanceof ApiError && err.status === 404) {
          clearActiveCampaignId();
          setVerifiedCampaignId(null);
        }
      });
    return () => controller.abort();
  }, [candidateCampaignId]);

  const activeCampaignId =
    candidateCampaignId && verifiedCampaignId === candidateCampaignId ? verifiedCampaignId : null;

  const visibleNavItems = PRIMARY_NAV_ITEMS.filter(
    (item) => item.to !== '/business-analysis' || Boolean(activeCampaignId),
  ).map((item) =>
    item.to === '/business-analysis' && activeCampaignId
      ? { ...item, to: `/business-analysis?campaignId=${encodeURIComponent(activeCampaignId)}` }
      : item,
  );

  const activeMobileLabel =
    SECONDARY_ROUTE_LABELS.find((entry) => pathname.startsWith(entry.prefix))?.label ??
    visibleNavItems.find((item) => {
      const baseTo = item.to.split('?')[0] || item.to;
      return baseTo === '/' ? pathname === '/' : pathname.startsWith(baseTo);
    })?.label ??
    'Dashboard';

  const renderNavLink = (item: NavItem, isCompact: boolean) => {
    const Icon = item.icon;
    const baseTo = item.to.split('?')[0] || item.to;
    const isSecondaryActive =
      (item.secondaryPaths?.some((prefix) => pathname.startsWith(prefix)) ?? false) ||
      (baseTo === '/business-analysis' && pathname.startsWith('/business-analysis'));

    return (
      <NavLink
        key={baseTo}
        to={item.to}
        end={baseTo === '/'}
        title={isCompact ? item.label : undefined}
        onClick={() => setMobileNavOpen(false)}
        className={({ isActive }) => {
          const active = isActive || isSecondaryActive;
          return cn(
            'group relative flex items-center rounded-[5px] py-2 text-[13.5px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-lilac/60',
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
                  className="absolute left-0 top-2 bottom-2 w-[2.5px] rounded-r-full bg-lilac"
                  aria-hidden="true"
                />
              )}
              <Icon
                className={cn(
                  'h-4 w-4 shrink-0 transition-colors duration-150',
                  active
                    ? 'text-lilac'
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
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[5px] border border-lilac/40 bg-cobalt text-[var(--mm-primary-fg)]">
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
          {visibleNavItems.map((item) => renderNavLink(item, isCompact))}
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
                    <p className="mt-1 font-mono text-lilac">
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
            className="fixed inset-0 bg-black/60"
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

          <div className="flex items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-[4px] border border-deep-blue bg-surface px-2 py-1 text-xs text-text-secondary">
              <Palette className="h-3.5 w-3.5 text-cobalt" aria-hidden="true" />
              <select
                aria-label="Select colour theme"
                value={theme}
                onChange={(e) => setTheme(e.target.value as ThemeMode)}
                className="bg-transparent text-xs font-medium text-text-primary focus:outline-none cursor-pointer"
              >
                {THEME_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id} className="bg-surface text-text-primary">
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={toggleTheme}
              title={`Switch to ${isDarkTheme ? 'light' : 'dark'} mode`}
              aria-label={`Switch to ${isDarkTheme ? 'light' : 'dark'} mode`}
              className="inline-flex h-8 w-8 items-center justify-center rounded-[4px] border border-deep-blue bg-surface text-text-secondary transition-colors duration-150 hover:border-lilac hover:bg-surface-elevated hover:text-text-primary cursor-pointer"
            >
              {isDarkTheme ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>
          </div>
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
