import {
  Activity,
  BarChart3,
  Bot,
  FileText,
  Layers,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { useWorkflow } from '@/app/useWorkflow';
import { Badge, Button, StatusIndicator } from '@/components/ui';
import { cn, formatInrCurrency } from '@/lib';

interface NavItem {
  to: string;
  label: string;
  icon: typeof Activity;
}

const NAV_ITEMS: readonly NavItem[] = [
  { to: '/', label: 'Command Center', icon: Activity },
  { to: '/agents', label: 'Six-Agent Workbench', icon: Bot },
  { to: '/analytics', label: 'Analytics & Data', icon: BarChart3 },
  { to: '/reports', label: 'Report & History', icon: FileText },
];

export function AppShell({ children }: { children: ReactNode }) {
  const { health, defaultProfile, activeRun, apiError, clearError, refreshHealth } = useWorkflow();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [isRefreshingHealth, setIsRefreshingHealth] = useState(false);

  const handleRefreshHealth = async () => {
    setIsRefreshingHealth(true);
    await refreshHealth();
    setIsRefreshingHealth(false);
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between gap-6 p-4">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3 px-2 pt-1">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-violet/40 bg-violet/15 text-violet">
            <Layers className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold tracking-tight text-text-primary">
              MarketMind AI
            </p>
            <p className="truncate text-xs text-text-secondary">AI Agent Command Center</p>
          </div>
        </div>

        <nav aria-label="Primary navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                onClick={() => setMobileNavOpen(false)}
                className={({ isActive }) =>
                  cn(
                    'flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors duration-150',
                    isActive
                      ? 'border border-violet/40 bg-violet/15 text-text-primary'
                      : 'border border-transparent text-text-secondary hover:bg-surface hover:text-text-primary',
                  )
                }
              >
                <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>

        <div className="rounded-xl border border-deep-blue bg-surface p-3.5">
          <p className="text-xs font-semibold uppercase tracking-wider text-text-secondary">
            Sample Business Profile
          </p>
          <p className="mt-1.5 text-sm font-semibold text-text-primary">
            {defaultProfile?.default_input.business_name ?? 'CodeUp Academy'}
          </p>
          <p className="mt-0.5 text-xs text-text-secondary">
            {defaultProfile?.default_input.location ?? 'Coimbatore, Tamil Nadu'}
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5">
            <Badge variant="info">
              {formatInrCurrency(defaultProfile?.default_input.total_budget ?? 10000)}
            </Badge>
            <Badge variant="neutral">
              {defaultProfile?.default_input.campaign_duration_days ?? 30}d
            </Badge>
            <Badge variant="emerald">
              {defaultProfile?.default_input.target_registrations ?? 200} target
            </Badge>
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-deep-blue bg-surface p-3.5">
        <div className="flex items-center gap-2 text-xs font-semibold text-text-primary">
          <ShieldCheck className="h-4 w-4 text-emerald shrink-0" aria-hidden="true" />
          <span>Backend Security &amp; State</span>
        </div>
        <div className="mt-2.5 flex flex-col gap-1.5 text-xs text-text-secondary">
          <div className="flex items-center justify-between">
            <span>FastAPI</span>
            <StatusIndicator
              status={health?.status === 'ok' ? 'active' : 'error'}
              label={health?.status === 'ok' ? 'Connected' : 'Offline'}
            />
          </div>
          <div className="flex items-center justify-between">
            <span>SQLite DB</span>
            <span className="font-mono text-text-primary">
              {health?.database_connected ? 'Ready' : 'Unavailable'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span>Gemini / Groq</span>
            <span className="font-mono text-text-primary">
              {health?.providers.gemini_configured || health?.providers.groq_configured
                ? 'Configured'
                : 'Offline Mode'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas text-text-primary flex">
      {/* Desktop Sidebar */}
      <aside className="hidden w-68 shrink-0 border-r border-deep-blue bg-navy lg:block">
        <div className="sticky top-0 h-screen overflow-y-auto">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-canvas/80"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 border-r border-deep-blue bg-navy">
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
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex flex-wrap items-center justify-between gap-3 border-b border-deep-blue bg-navy/95 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Button
              variant="outline"
              size="sm"
              className="lg:hidden"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Open navigation"
            >
              <Menu className="h-4 w-4" />
            </Button>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="violet" size="md">
                Sample Business Profile
              </Badge>
              <Badge variant="info" size="md">
                Forecast / Estimated Results
              </Badge>
              <Badge variant="emerald" size="md">
                Verified Actuals: 0
              </Badge>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {activeRun && (
              <span className="hidden font-mono text-xs text-text-secondary sm:inline">
                Run: <strong className="text-text-primary">{activeRun.run_id}</strong>
              </span>
            )}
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

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {apiError && (
            <div
              role="alert"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose/40 bg-rose/10 px-4 py-3 text-sm text-[#F49AA6]"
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
