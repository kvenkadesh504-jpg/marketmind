import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { ApiError, marketmindApi } from '@/services/api';
import type {
  ApprovalDecision,
  BusinessGoalInputPayload,
  BusinessProfileDefaultResponse,
  HealthResponse,
  WorkflowRunDetailResponse,
  WorkflowRunSummary,
} from '@/types';
import { WorkflowContext } from './useWorkflow';

function formatError(err: unknown): string {
  if (err instanceof ApiError) {
    return err.detail;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Unexpected API error occurred.';
}

export function WorkflowProvider({ children }: { children: ReactNode }) {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [defaultProfile, setDefaultProfile] = useState<BusinessProfileDefaultResponse | null>(null);
  const [runs, setRuns] = useState<WorkflowRunSummary[]>([]);
  const [activeRun, setActiveRun] = useState<WorkflowRunDetailResponse | null>(null);
  const [isBootstrapping, setIsBootstrapping] = useState(true);
  const [isRunningWorkflow, setIsRunningWorkflow] = useState(false);
  const [isSubmittingApproval, setIsSubmittingApproval] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);

  const refreshHealth = useCallback(async () => {
    try {
      const nextHealth = await marketmindApi.getHealth();
      setHealth(nextHealth);
    } catch (err) {
      setHealth(null);
      setApiError(formatError(err));
    }
  }, []);

  const refreshRuns = useCallback(async () => {
    try {
      const list = await marketmindApi.listWorkflowRuns(25);
      setRuns(list.runs);
    } catch (err) {
      setApiError(formatError(err));
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function bootstrap() {
      setIsBootstrapping(true);
      setApiError(null);
      try {
        const [healthRes, profileRes, runsRes] = await Promise.all([
          marketmindApi.getHealth(controller.signal),
          marketmindApi.getDefaultBusinessProfile(controller.signal),
          marketmindApi.listWorkflowRuns(25, controller.signal),
        ]);
        setHealth(healthRes);
        setDefaultProfile(profileRes);
        setRuns(runsRes.runs);

        if (runsRes.runs[0]) {
          const latest = await marketmindApi.getWorkflowRun(
            runsRes.runs[0].run_id,
            controller.signal,
          );
          setActiveRun(latest);
        }
      } catch (err) {
        if (!controller.signal.aborted) {
          setApiError(formatError(err));
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsBootstrapping(false);
        }
      }
    }

    void bootstrap();
    return () => controller.abort();
  }, []);

  const startWorkflow = useCallback(
    async (payload: BusinessGoalInputPayload): Promise<WorkflowRunDetailResponse | null> => {
      setIsRunningWorkflow(true);
      setApiError(null);
      try {
        const created = await marketmindApi.runWorkflow(payload);
        setActiveRun(created);
        const list = await marketmindApi.listWorkflowRuns(25);
        setRuns(list.runs);
        return created;
      } catch (err) {
        setApiError(formatError(err));
        return null;
      } finally {
        setIsRunningWorkflow(false);
      }
    },
    [],
  );

  const loadRun = useCallback(async (runId: string): Promise<WorkflowRunDetailResponse | null> => {
    setApiError(null);
    try {
      const detail = await marketmindApi.getWorkflowRun(runId);
      setActiveRun(detail);
      return detail;
    } catch (err) {
      setApiError(formatError(err));
      return null;
    }
  }, []);

  const submitApproval = useCallback(
    async (
      runId: string,
      decision: ApprovalDecision,
      feedbackNote?: string,
    ): Promise<WorkflowRunDetailResponse | null> => {
      setIsSubmittingApproval(true);
      setApiError(null);
      try {
        const updated = await marketmindApi.submitApproval(runId, {
          decision,
          feedback_note: feedbackNote?.trim() ? feedbackNote.trim() : undefined,
        });
        setActiveRun(updated);
        const list = await marketmindApi.listWorkflowRuns(25);
        setRuns(list.runs);
        return updated;
      } catch (err) {
        setApiError(formatError(err));
        return null;
      } finally {
        setIsSubmittingApproval(false);
      }
    },
    [],
  );

  const iterateWorkflow = useCallback(
    async (runId: string, feedbackOverride?: string): Promise<WorkflowRunDetailResponse | null> => {
      setIsRunningWorkflow(true);
      setApiError(null);
      try {
        const created = await marketmindApi.iterateWorkflow(runId, feedbackOverride);
        setActiveRun(created);
        const list = await marketmindApi.listWorkflowRuns(25);
        setRuns(list.runs);
        return created;
      } catch (err) {
        setApiError(formatError(err));
        return null;
      } finally {
        setIsRunningWorkflow(false);
      }
    },
    [],
  );

  const clearError = useCallback(() => setApiError(null), []);

  return (
    <WorkflowContext.Provider
      value={{
        health,
        defaultProfile,
        runs,
        activeRun,
        isBootstrapping,
        isRunningWorkflow,
        isSubmittingApproval,
        apiError,
        refreshHealth,
        refreshRuns,
        startWorkflow,
        loadRun,
        submitApproval,
        iterateWorkflow,
        clearError,
      }}
    >
      {children}
    </WorkflowContext.Provider>
  );
}
