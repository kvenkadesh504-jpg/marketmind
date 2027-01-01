import { useCallback, useEffect, useState, type ReactNode } from 'react';
import {
  ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY,
  ACTIVE_CAMPAIGN_CHANGED_EVENT,
  getActiveCampaignId,
  setActiveCampaignId,
} from '@/lib';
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

const ACTIVE_RUN_STORAGE_KEY = 'marketmind-active-run-id';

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
  const [activeCampaignId, setActiveCampaignState] = useState<string | null>(() =>
    getActiveCampaignId(),
  );

  useEffect(() => {
    const handleCampaignChange = (event: Event) => {
      const custom = event as CustomEvent<{ campaignId?: string | null }>;
      const nextId =
        custom.detail && 'campaignId' in custom.detail
          ? (custom.detail.campaignId ?? null)
          : getActiveCampaignId();
      setActiveCampaignState(nextId);
      if (!nextId) {
        setActiveRun(null);
        window.localStorage.removeItem(ACTIVE_RUN_STORAGE_KEY);
      }
    };
    const handleStorage = (event: StorageEvent) => {
      if (event.key === ACTIVE_CAMPAIGN_BRIEF_STORAGE_KEY) {
        const nextId = getActiveCampaignId();
        setActiveCampaignState(nextId);
        if (!nextId) {
          setActiveRun(null);
          window.localStorage.removeItem(ACTIVE_RUN_STORAGE_KEY);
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

        const currentCampaignId = getActiveCampaignId();
        if (currentCampaignId) {
          const matching = runsRes.runs.find((r) => r.campaign_id === currentCampaignId);
          if (matching) {
            const detail = await marketmindApi.getWorkflowRun(matching.run_id, controller.signal);
            setActiveRun(detail);
            window.localStorage.setItem(ACTIVE_RUN_STORAGE_KEY, detail.run_id);
          } else {
            setActiveRun(null);
            window.localStorage.removeItem(ACTIVE_RUN_STORAGE_KEY);
          }
        } else {
          const savedRunId =
            typeof window !== 'undefined'
              ? window.localStorage.getItem(ACTIVE_RUN_STORAGE_KEY)
              : null;
          const preferred = savedRunId
            ? runsRes.runs.find((r) => r.run_id === savedRunId)
            : undefined;
          if (preferred) {
            const detail = await marketmindApi.getWorkflowRun(preferred.run_id, controller.signal);
            setActiveRun(detail);
          } else {
            setActiveRun(null);
          }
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

  useEffect(() => {
    if (isBootstrapping || !activeCampaignId) {
      return;
    }

    if (activeRun?.campaign_id === activeCampaignId) {
      return;
    }

    const matching = runs.find((r) => r.campaign_id === activeCampaignId);
    if (!matching) {
      return;
    }

    const controller = new AbortController();
    void marketmindApi
      .getWorkflowRun(matching.run_id, controller.signal)
      .then((detail) => {
        if (!controller.signal.aborted) {
          setActiveRun(detail);
          window.localStorage.setItem(ACTIVE_RUN_STORAGE_KEY, detail.run_id);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setActiveRun(null);
        }
      });
    return () => controller.abort();
  }, [activeCampaignId, activeRun?.campaign_id, isBootstrapping, runs]);

  const startWorkflow = useCallback(
    async (payload: BusinessGoalInputPayload): Promise<WorkflowRunDetailResponse | null> => {
      setIsRunningWorkflow(true);
      setApiError(null);
      try {
        const created = await marketmindApi.runWorkflow(payload);
        setActiveRun(created);
        window.localStorage.setItem(ACTIVE_RUN_STORAGE_KEY, created.run_id);
        if (created.campaign_id) {
          setActiveCampaignId(created.campaign_id);
        }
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
      window.localStorage.setItem(ACTIVE_RUN_STORAGE_KEY, detail.run_id);
      if (detail.campaign_id) {
        setActiveCampaignId(detail.campaign_id);
      }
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

  const scopedActiveRun = activeCampaignId
    ? activeRun?.campaign_id === activeCampaignId
      ? activeRun
      : null
    : activeRun;

  return (
    <WorkflowContext.Provider
      value={{
        health,
        defaultProfile,
        runs,
        activeRun: scopedActiveRun,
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
