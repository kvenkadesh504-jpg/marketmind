import type {
  AgentDefinition,
  AgentId,
  AgentRun,
  BusinessProfile,
  CampaignApproval,
  CampaignContent,
  CampaignPerformanceMetric,
  CustomerPersona,
  DataStatus,
  MarketingStrategy,
  ProductInformation,
  ResearchReport,
  WorkflowRun,
} from '@/types';

export interface BusinessContextService {
  getBusinessProfile(): Promise<BusinessProfile>;
  getProductInformation(): Promise<ProductInformation>;
  listCustomerPersonas(): Promise<readonly CustomerPersona[]>;
}

export interface ResearchService {
  listResearchReports(): Promise<readonly ResearchReport[]>;
  getResearchReportById(id: string): Promise<ResearchReport | undefined>;
}

export interface StrategyService {
  listStrategies(): Promise<readonly MarketingStrategy[]>;
  getActiveStrategy(): Promise<MarketingStrategy | undefined>;
}

export interface ContentService {
  listCampaignContent(): Promise<readonly CampaignContent[]>;
  listApprovals(): Promise<readonly CampaignApproval[]>;
}

export interface AnalyticsService {
  listPerformanceMetrics(dataStatus?: DataStatus): Promise<readonly CampaignPerformanceMetric[]>;
}

export interface AgentRegistryService {
  listAgents(): Promise<readonly AgentDefinition[]>;
  getAgentById(id: AgentId): Promise<AgentDefinition | undefined>;
  listWorkflowRuns(): Promise<readonly WorkflowRun[]>;
  listAgentRuns(workflowRunId?: string): Promise<readonly AgentRun[]>;
}
