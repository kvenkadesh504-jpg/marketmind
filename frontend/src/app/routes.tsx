import { lazy, Suspense } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Skeleton } from '@/components/ui';

const CommandCenterPage = lazy(() =>
  import('@/features/dashboard/CommandCenterPage').then((m) => ({
    default: m.CommandCenterPage,
  })),
);
const AgentsWorkbenchPage = lazy(() =>
  import('@/features/agents/AgentsWorkbenchPage').then((m) => ({
    default: m.AgentsWorkbenchPage,
  })),
);
const AnalyticsPage = lazy(() =>
  import('@/features/analytics/AnalyticsPage').then((m) => ({
    default: m.AnalyticsPage,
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
        <Route path="/agents" element={<AgentsWorkbenchPage />} />
        <Route path="/analytics" element={<AnalyticsPage />} />
        <Route path="/reports" element={<ReportsHistoryPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
