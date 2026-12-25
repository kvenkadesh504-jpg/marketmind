import { lazy, Suspense } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Badge, Button, Skeleton } from '@/components/ui';
import { CampaignBriefForm } from './components/CampaignBriefForm';
import { ExecutionTimelineCard } from './components/ExecutionTimelineCard';
import { KpiScorecardGrid } from './components/KpiScorecardGrid';
import { SixAgentGrid } from './components/SixAgentGrid';

const BudgetAndChannelCharts = lazy(() =>
  import('./components/BudgetAndChannelCharts').then((m) => ({
    default: m.BudgetAndChannelCharts,
  })),
);

function formatCampaignStatus(status: string): string {
  const mapped: Record<string, string> = {
    SIMULATED_COMPLETED: 'Simulation completed',
    PAUSED_PENDING: 'Paused — pending approval',
    PAUSED_REJECTED: 'Paused — rejected',
    ACTIVE_SIMULATED: 'Simulation active',
  };
  return (
    mapped[status] ??
    status
      .replaceAll('_', ' ')
      .toLowerCase()
      .replace(/^\w/, (c) => c.toUpperCase())
  );
}

export function CommandCenterPage() {
  const { activeRun, isBootstrapping } = useWorkflow();

  return (
    <div className="flex flex-col gap-7">
      <PageHeader
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-text-muted">
            Overview
          </span>
        }
        title="Dashboard"
        description="Monitor campaign forecasts, governance status, and agent execution across the active workflow run."
        badge={
          activeRun ? (
            <Badge
              variant={
                activeRun.workflow_status === 'COMPLETED'
                  ? 'teal'
                  : activeRun.workflow_status === 'FAILED'
                    ? 'danger'
                    : 'warning'
              }
              size="md"
            >
              {activeRun.workflow_status}
            </Badge>
          ) : (
            <Badge variant="neutral" size="md">
              Ready
            </Badge>
          )
        }
        meta={
          activeRun ? (
            <>
              <span>
                Run <strong className="font-mono text-text-primary">{activeRun.run_id}</strong>
              </span>
              <span>{activeRun.business_name}</span>
              <span className="text-text-muted">
                {formatCampaignStatus(activeRun.campaign_status)}
              </span>
            </>
          ) : (
            <span>Launch a campaign brief below or open Reports &amp; History.</span>
          )
        }
        actions={
          activeRun && (
            <Link to="/workflow">
              <Button
                variant="secondary"
                size="sm"
                rightIcon={<ArrowRight className="h-3.5 w-3.5" />}
              >
                Open Workflow
              </Button>
            </Link>
          )
        }
      />

      {isBootstrapping ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
      ) : activeRun ? (
        <>
          <KpiScorecardGrid />
          <Suspense fallback={<Skeleton className="h-60" />}>
            <BudgetAndChannelCharts />
          </Suspense>
          <SixAgentGrid />
          <CampaignBriefForm />
          <ExecutionTimelineCard />
        </>
      ) : (
        <>
          <CampaignBriefForm />
          <SixAgentGrid />
          <KpiScorecardGrid />
        </>
      )}
    </div>
  );
}
