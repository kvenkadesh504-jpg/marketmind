import { ArrowLeft, Cloud, Database, Lock, Plug, RefreshCw, Server } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useToast } from '@/app/useToast';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Button, StatusIndicator } from '@/components/ui';

export function IntegrationsPage() {
  const { notify } = useToast();
  const { health, refreshHealth } = useWorkflow();
  const [isRefreshing, setIsRefreshing] = useState(false);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refreshHealth();
    setIsRefreshing(false);
    notify({
      title: 'Status refreshed',
      description: 'Updated backend, database, and provider readiness.',
      variant: 'info',
    });
  };

  const integrations = [
    {
      name: 'FastAPI Orchestration API',
      category: 'Backend Service',
      status: health?.status === 'ok' ? 'active' : 'error',
      label: health?.status === 'ok' ? 'Connected' : 'Offline',
      detail: 'Serves /api/v1/health, /business-profile/default, and /workflows endpoints.',
      icon: Server,
    },
    {
      name: 'Google Gemini API (Primary LLM)',
      category: 'LLM Gateway',
      status: health?.providers.gemini_configured ? 'active' : 'idle',
      label: health?.providers.gemini_configured ? 'Configured' : 'Offline Mode',
      detail: 'Key stored exclusively in backend/.env. Never exposed to browser or logs.',
      icon: Cloud,
    },
    {
      name: 'Groq API (Optional Fallback)',
      category: 'LLM Gateway',
      status: health?.providers.groq_configured ? 'active' : 'idle',
      label: health?.providers.groq_configured ? 'Configured' : 'Not Configured',
      detail:
        'Optional backup provider triggered automatically on transient/permanent Gemini errors.',
      icon: Plug,
    },
    {
      name: 'SQLite (WAL Mode) & ChromaDB RAG',
      category: 'Storage & Retrieval',
      status: health?.database_connected ? 'active' : 'error',
      label: health?.database_connected ? 'Ready' : 'Unavailable',
      detail: 'Persistent local workflow history and deterministic 256-dim hash RAG guidelines.',
      icon: Database,
    },
    {
      name: 'Ad Platforms (Meta / Google Ads / Email)',
      category: 'Execution Boundary',
      status: 'warning',
      label: 'Simulation Only',
      detail:
        'Live external ad accounts are intentionally disconnected. Zero real ad spend or automated emails occur.',
      icon: Lock,
    },
  ] as const;

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Integration Center"
        description="Live backend service and provider readiness flags. Credentials remain strictly server-side."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Link to="/">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<ArrowLeft className="h-3.5 w-3.5" />}
              >
                Back to Overview
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              isLoading={isRefreshing}
              leftIcon={<RefreshCw className="h-3.5 w-3.5" />}
              onClick={() => void handleRefresh()}
            >
              Check Status
            </Button>
          </div>
        }
      />

      <div className="overflow-hidden rounded-[6px] border border-deep-blue bg-deep-blue">
        <div className="grid gap-px md:grid-cols-2 lg:grid-cols-3">
          {integrations.map((item) => {
            const Icon = item.icon;
            return (
              <div
                key={item.name}
                className="flex flex-col justify-between gap-3 bg-surface p-5 transition-colors duration-150 hover:bg-canvas/75"
              >
                <div className="flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex h-9 w-9 items-center justify-center rounded-[5px] border border-deep-blue bg-surface-elevated text-lilac">
                      <Icon className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <StatusIndicator status={item.status} label={item.label} />
                  </div>
                  <div>
                    <h3 className="font-display text-base font-semibold text-text-primary">
                      {item.name}
                    </h3>
                    <p className="text-[11px] font-medium uppercase tracking-[0.06em] text-text-muted">
                      {item.category}
                    </p>
                  </div>
                </div>
                <p className="text-xs leading-relaxed text-text-secondary">{item.detail}</p>
              </div>
            );
          })}
          <div className="hidden bg-canvas/60 lg:block" aria-hidden="true" />
        </div>
      </div>
    </div>
  );
}
