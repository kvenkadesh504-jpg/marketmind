import { lazy, Suspense } from 'react';
import { useWorkflow } from '@/app/useWorkflow';
import { PageHeader } from '@/components/layout';
import { Badge, Skeleton } from '@/components/ui';
import { CampaignBriefForm } from './components/CampaignBriefForm';
import { ExecutionTimelineCard } from './components/ExecutionTimelineCard';
import { KpiScorecardGrid } from './components/KpiScorecardGrid';
import { SixAgentGrid } from './components/SixAgentGrid';

const BudgetAndChannelCharts = lazy(() =>
  import('./components/BudgetAndChannelCharts').then((m) => ({
    default: m.BudgetAndChannelCharts,
  })),
);

export function CommandCenterPage() {
  const { activeRun, isBootstrapping } = useWorkflow();

  return (
    <div className="flex flex-col gap-8">
      <PageHeader
        eyebrow={
          <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-cobalt">
            Neo-Luxury Intelligence · Executive Overview
          </span>
        }
        title="Enterprise Dashboard"
        description="Orchestrate MarketMind AI's six specialized LangGraph agents, Campaign Planning Service, Brand Guard, and Human Approval checkpoints with strict Forecast vs. Actuals separation."
        badge={
          activeRun ? (
            <Badge
              variant={
                activeRun.workflow_status === 'COMPLETED'
                  ? 'emerald'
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
                Active Run:{' '}
                <strong className="font-mono text-text-primary">{activeRun.run_id}</strong>
              </span>
              <span>Business: {activeRun.business_name}</span>
              <span>Campaign Status: {activeRun.campaign_status}</span>
            </>
          ) : (
            <span>Submit the brief below or select a saved run from Report &amp; History.</span>
          )
        }
      />

      {isBootstrapping ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
          <Skeleton className="h-36" />
        </div>
      ) : (
        <>
          <CampaignBriefForm />
          <SixAgentGrid />
          <KpiScorecardGrid />
          <Suspense fallback={<Skeleton className="h-80" />}>
            <BudgetAndChannelCharts />
          </Suspense>
          <ExecutionTimelineCard />
        </>
      )}
    </div>
  );
}
