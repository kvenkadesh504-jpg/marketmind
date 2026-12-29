import { createContext, useContext } from 'react';
import type {
  ApprovalDecision,
  BusinessGoalInputPayload,
  BusinessProfileDefaultResponse,
  HealthResponse,
  WorkflowRunDetailResponse,
  WorkflowRunSummary,
} from '@/types';

export interface WorkflowContextValue {
  health: HealthResponse | null;
  defaultProfile: BusinessProfileDefaultResponse | null;
  runs: WorkflowRunSummary[];
  activeRun: WorkflowRunDetailResponse | null;
  isBootstrapping: boolean;
  isRunningWorkflow: boolean;
  isSubmittingApproval: boolean;
  apiError: string | null;
  refreshHealth: () => Promise<void>;
  refreshRuns: () => Promise<void>;
  startWorkflow: (payload: BusinessGoalInputPayload) => Promise<WorkflowRunDetailResponse | null>;
  loadRun: (runId: string) => Promise<WorkflowRunDetailResponse | null>;
  submitApproval: (
    runId: string,
    decision: ApprovalDecision,
    feedbackNote?: string,
  ) => Promise<WorkflowRunDetailResponse | null>;
  iterateWorkflow: (
    runId: string,
    feedbackOverride?: string,
  ) => Promise<WorkflowRunDetailResponse | null>;
  clearError: () => void;
}

export const WorkflowContext = createContext<WorkflowContextValue | null>(null);

export function useWorkflow(): WorkflowContextValue {
  const ctx = useContext(WorkflowContext);
  if (!ctx) {
    throw new Error('useWorkflow must be used inside <WorkflowProvider>.');
  }
  return ctx;
}
