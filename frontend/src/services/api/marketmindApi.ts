import { APP_ENV } from '@/lib/env';
import type {
  ActualPerformanceEntryPayload,
  ApiFinalMarketingReport,
  ApprovalActionRequest,
  BriefAnalyticsEvaluationResponse,
  BusinessGoalInputPayload,
  BusinessProfileDefaultResponse,
  CampaignBriefCreatePayload,
  CampaignBriefResponse,
  HealthResponse,
  IndustryAutocompleteResponse,
  LocationAutocompleteResponse,
  ReachOptimizationInputPayload,
  ReachOptimizationResponse,
  WorkflowAnalyticsResponse,
  WorkflowRunDetailResponse,
  WorkflowRunListResponse,
} from '@/types/api';
import { apiRequest } from './httpClient';

export const marketmindApi = {
  getHealth(signal?: AbortSignal): Promise<HealthResponse> {
    return apiRequest<HealthResponse>('/health', { signal });
  },

  getDefaultBusinessProfile(signal?: AbortSignal): Promise<BusinessProfileDefaultResponse> {
    return apiRequest<BusinessProfileDefaultResponse>('/business-profile/default', { signal });
  },

  runWorkflow(payload: BusinessGoalInputPayload): Promise<WorkflowRunDetailResponse> {
    return apiRequest<WorkflowRunDetailResponse>('/workflows/run', {
      method: 'POST',
      body: payload,
      timeoutMs: 45000,
    });
  },

  listWorkflowRuns(limit = 20, signal?: AbortSignal): Promise<WorkflowRunListResponse> {
    return apiRequest<WorkflowRunListResponse>(`/workflows?limit=${limit}`, { signal });
  },

  getWorkflowRun(runId: string, signal?: AbortSignal): Promise<WorkflowRunDetailResponse> {
    return apiRequest<WorkflowRunDetailResponse>(`/workflows/${encodeURIComponent(runId)}`, {
      signal,
    });
  },

  submitApproval(runId: string, body: ApprovalActionRequest): Promise<WorkflowRunDetailResponse> {
    return apiRequest<WorkflowRunDetailResponse>(
      `/workflows/${encodeURIComponent(runId)}/approval`,
      {
        method: 'POST',
        body,
        timeoutMs: 30000,
      },
    );
  },

  getWorkflowAnalytics(
    runId: string,
    dataStatus: 'SIMULATED' | 'REAL' = 'SIMULATED',
    signal?: AbortSignal,
  ): Promise<WorkflowAnalyticsResponse> {
    return apiRequest<WorkflowAnalyticsResponse>(
      `/workflows/${encodeURIComponent(runId)}/analytics?data_status=${dataStatus}`,
      { signal },
    );
  },

  getWorkflowReport(runId: string, signal?: AbortSignal): Promise<ApiFinalMarketingReport> {
    return apiRequest<ApiFinalMarketingReport>(`/workflows/${encodeURIComponent(runId)}/report`, {
      signal,
    });
  },

  async downloadWorkflowReportPdf(runId: string): Promise<Blob> {
    const response = await fetch(
      `${APP_ENV.apiBaseUrl}/workflows/${encodeURIComponent(runId)}/report.pdf`,
    );
    if (!response.ok) {
      throw new Error(`Failed to generate PDF report (HTTP ${response.status}).`);
    }
    return response.blob();
  },

  recordActualPerformance(
    runId: string,
    entry: ActualPerformanceEntryPayload,
  ): Promise<WorkflowAnalyticsResponse> {
    return apiRequest<WorkflowAnalyticsResponse>(
      `/workflows/${encodeURIComponent(runId)}/actuals`,
      {
        method: 'POST',
        body: entry,
      },
    );
  },

  iterateWorkflow(runId: string, feedbackOverride?: string): Promise<WorkflowRunDetailResponse> {
    return apiRequest<WorkflowRunDetailResponse>(
      `/workflows/${encodeURIComponent(runId)}/iterate`,
      {
        method: 'POST',
        body: feedbackOverride ? { feedback_override: feedbackOverride } : {},
        timeoutMs: 45000,
      },
    );
  },

  getLowReachDemoAnalytics(signal?: AbortSignal): Promise<ReachOptimizationResponse> {
    return apiRequest<ReachOptimizationResponse>('/workflows/analytics/low-reach-demo', { signal });
  },

  analyzeAndOptimizeReach(
    payload: ReachOptimizationInputPayload,
  ): Promise<ReachOptimizationResponse> {
    return apiRequest<ReachOptimizationResponse>('/workflows/analytics/optimize-reach', {
      method: 'POST',
      body: payload,
      timeoutMs: 30000,
    });
  },

  autocompleteIndustries(
    query: string,
    limit = 8,
    signal?: AbortSignal,
  ): Promise<IndustryAutocompleteResponse> {
    return apiRequest<IndustryAutocompleteResponse>(
      `/industries/autocomplete?query=${encodeURIComponent(query)}&limit=${limit}`,
      { signal, timeoutMs: 8000 },
    );
  },

  autocompleteLocations(
    query: string,
    limit = 6,
    signal?: AbortSignal,
  ): Promise<LocationAutocompleteResponse> {
    return apiRequest<LocationAutocompleteResponse>(
      `/locations/autocomplete?query=${encodeURIComponent(query)}&limit=${limit}`,
      { signal, timeoutMs: 10000 },
    );
  },

  listCampaignBriefs(limit = 25, signal?: AbortSignal): Promise<CampaignBriefResponse[]> {
    return apiRequest<CampaignBriefResponse[]>(`/campaign-brief?limit=${limit}`, { signal });
  },

  getLatestCampaignBrief(signal?: AbortSignal): Promise<CampaignBriefResponse | null> {
    return apiRequest<CampaignBriefResponse | null>('/campaign-brief/latest', { signal });
  },

  getCampaignBrief(campaignId: string, signal?: AbortSignal): Promise<CampaignBriefResponse> {
    return apiRequest<CampaignBriefResponse>(`/campaign-brief/${encodeURIComponent(campaignId)}`, {
      signal,
    });
  },

  createCampaignBrief(payload: CampaignBriefCreatePayload): Promise<CampaignBriefResponse> {
    return apiRequest<CampaignBriefResponse>('/campaign-brief', {
      method: 'POST',
      body: payload,
      timeoutMs: 45000,
    });
  },

  updateCampaignBrief(
    campaignId: string,
    payload: CampaignBriefCreatePayload,
  ): Promise<CampaignBriefResponse> {
    return apiRequest<CampaignBriefResponse>(`/campaign-brief/${encodeURIComponent(campaignId)}`, {
      method: 'PUT',
      body: payload,
      timeoutMs: 45000,
    });
  },

  retryCampaignBriefAnalysis(campaignId: string): Promise<CampaignBriefResponse> {
    return apiRequest<CampaignBriefResponse>(
      `/campaign-brief/${encodeURIComponent(campaignId)}/analyze`,
      {
        method: 'POST',
        timeoutMs: 45000,
      },
    );
  },

  getBriefAnalyticsEvaluation(
    campaignId: string,
    signal?: AbortSignal,
  ): Promise<BriefAnalyticsEvaluationResponse> {
    return apiRequest<BriefAnalyticsEvaluationResponse>(
      `/campaign-brief/${encodeURIComponent(campaignId)}/analytics-evaluation`,
      { signal },
    );
  },
};
