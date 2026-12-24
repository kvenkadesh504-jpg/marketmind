import {
  MARKETMIND_AGENTS,
  type AgentDefinition,
  type AgentId,
  type AgentRun,
  type BusinessProfile,
  type CampaignApproval,
  type CampaignContent,
  type CampaignPerformanceMetric,
  type CustomerPersona,
  type DataStatus,
  type MarketingStrategy,
  type ProductInformation,
  type ResearchReport,
  type WorkflowRun,
} from '@/types';
import type {
  AgentRegistryService,
  AnalyticsService,
  BusinessContextService,
  ContentService,
  ResearchService,
  StrategyService,
} from '@/services/contracts';
import {
  CODEUP_BENCHMARK_ADS,
  CODEUP_BUSINESS_PROFILE,
  CODEUP_INITIAL_RESEARCH_REPORT,
  CODEUP_INITIAL_STRATEGY,
  CODEUP_PERSONAS_HYPOTHESES,
  CODEUP_PRODUCT_INFO,
} from './codeUpAcademyFixture';

export const mockBusinessContextService: BusinessContextService = {
  async getBusinessProfile(): Promise<BusinessProfile> {
    return CODEUP_BUSINESS_PROFILE;
  },
  async getProductInformation(): Promise<ProductInformation> {
    return CODEUP_PRODUCT_INFO;
  },
  async listCustomerPersonas(): Promise<readonly CustomerPersona[]> {
    return CODEUP_PERSONAS_HYPOTHESES;
  },
};

export const mockResearchService: ResearchService = {
  async listResearchReports(): Promise<readonly ResearchReport[]> {
    return [CODEUP_INITIAL_RESEARCH_REPORT];
  },
  async getResearchReportById(id: string): Promise<ResearchReport | undefined> {
    return id === CODEUP_INITIAL_RESEARCH_REPORT.id ? CODEUP_INITIAL_RESEARCH_REPORT : undefined;
  },
};

export const mockStrategyService: StrategyService = {
  async listStrategies(): Promise<readonly MarketingStrategy[]> {
    return [CODEUP_INITIAL_STRATEGY];
  },
  async getActiveStrategy(): Promise<MarketingStrategy | undefined> {
    return CODEUP_INITIAL_STRATEGY;
  },
};

export const mockContentService: ContentService = {
  async listCampaignContent(): Promise<readonly CampaignContent[]> {
    return CODEUP_BENCHMARK_ADS;
  },
  async listApprovals(): Promise<readonly CampaignApproval[]> {
    return [];
  },
};

export const mockAnalyticsService: AnalyticsService = {
  async listPerformanceMetrics(
    _dataStatus?: DataStatus,
  ): Promise<readonly CampaignPerformanceMetric[]> {
    return [];
  },
};

export const mockAgentRegistryService: AgentRegistryService = {
  async listAgents(): Promise<readonly AgentDefinition[]> {
    return MARKETMIND_AGENTS;
  },
  async getAgentById(id: AgentId): Promise<AgentDefinition | undefined> {
    return MARKETMIND_AGENTS.find((agent) => agent.id === id);
  },
  async listWorkflowRuns(): Promise<readonly WorkflowRun[]> {
    return [];
  },
  async listAgentRuns(_workflowRunId?: string): Promise<readonly AgentRun[]> {
    return [];
  },
};
