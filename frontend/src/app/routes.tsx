import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Skeleton } from '@/components/ui';

const CommandCenterPage = lazy(() =>
  import('@/features/dashboard/CommandCenterPage').then((m) => ({
    default: m.CommandCenterPage,
  })),
);
const WorkspacePage = lazy(() =>
  import('@/features/workspace/WorkspacePage').then((m) => ({
    default: m.WorkspacePage,
  })),
);
const BusinessAnalysisPage = lazy(() =>
  import('@/features/workspace/BusinessAnalysisPage').then((m) => ({
    default: m.BusinessAnalysisPage,
  })),
);
const WorkflowPage = lazy(() =>
  import('@/features/workflow/WorkflowPage').then((m) => ({
    default: m.WorkflowPage,
  })),
);
const AgentsWorkbenchPage = lazy(() =>
  import('@/features/agents/AgentsWorkbenchPage').then((m) => ({
    default: m.AgentsWorkbenchPage,
  })),
);
const CampaignsPage = lazy(() =>
  import('@/features/campaigns/CampaignsPage').then((m) => ({
    default: m.CampaignsPage,
  })),
);
const ContentStudioPage = lazy(() =>
  import('@/features/content/ContentStudioPage').then((m) => ({
    default: m.ContentStudioPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({
    default: m.AnalyticsPage,
  })),
);
const OptimizationPage = lazy(() =>
  import('@/features/optimization/OptimizationPage').then((m) => ({
    default: m.OptimizationPage,
  })),
);
const IntegrationsPage = lazy(() =>
  import('@/features/integrations/IntegrationsPage').then((m) => ({
    default: m.IntegrationsPage,
  })),
);
const ReportsHistoryPage = lazy(() =>
  import('@/features/reports/ReportsHistoryPage').then((m) => ({
    default: m.ReportsHistoryPage,
  })),
);

function RouteLoadingFallback() {
  return (
    <div className="flex flex-col gap-6" aria-label="Loading view">
      <Skeleton className="h-24" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
        <Skeleton className="h-36" />
      </div>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <Routes>
        <Route path="/" element={<CommandCenterPage />} />
        <Route path="/new-campaign" element={<WorkspacePage />} />
        <Route path="/workspace" element={<WorkspacePage />} />
        <Route path="/business-analysis" element={<BusinessAnalysisPage />} />
        <Route path="/workflow" element={<WorkflowPage />} />
        <Route path="/agents" element={<AgentsWorkbenchPage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/content" element={<ContentStudioPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/optimization" element={<OptimizationPage />} />
        <Route path="/settings" element={<IntegrationsPage />} />
        <Route path="/integrations" element={<IntegrationsPage />} />
        <Route path="/reports" element={<ReportsHistoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
