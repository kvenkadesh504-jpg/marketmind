import { Database, Lock, Plug, Server, Sparkles } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import {
  Badge,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  StatusIndicator,
} from '@/components/ui';

export function IntegrationsPage() {
  const { health } = useWorkflow();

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
      icon: Sparkles,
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
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            Connectivity &amp; Boundaries
          </span>
        }
        title="Integration Center"
        description="Live backend integration flags fetched from GET /api/v1/health. API credentials remain exclusively on the server and are never exposed here."
        badge={
          <Badge variant="teal" size="md">
            Zero Client Secrets
          </Badge>
        }
      />

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {integrations.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.name} variant="interactive">
              <CardHeader>
                <div className="flex items-center justify-between gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-deep-blue bg-navy text-teal">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <StatusIndicator status={item.status} label={item.label} />
                </div>
                <CardTitle className="mt-2 text-base">{item.name}</CardTitle>
                <CardDescription>{item.category}</CardDescription>
              </CardHeader>
              <CardContent className="pt-2">
                <p className="text-xs text-text-secondary">{item.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
