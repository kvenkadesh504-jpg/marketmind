import type { DataStatus, SharedCampaignSchema } from './business';
import type { BrandGuardDecision } from './campaign';

export type AgentId =
  | 'market-research'
  | 'customer-intelligence'
  | 'marketing-strategy'
  | 'creative-content'
  | 'campaign-execution'
  | 'analytics-optimization';

export type AgentStatus = 'idle' | 'active' | 'queued' | 'completed' | 'warning' | 'error';

export interface AgentDefinition {
  id: AgentId;
  order: 1 | 2 | 3 | 4 | 5 | 6;
  name: string;
  shortName: string;
  domain: string;
  handoffOwner: string;
  description: string;
}

export type WorkflowRunStatus =
  'IDLE' | 'RUNNING' | 'AWAITING_HUMAN_APPROVAL' | 'COMPLETED' | 'FAILED';

export interface WorkflowRun {
  run_id: string;
  workflow_name: string;
  status: WorkflowRunStatus;
  current_stage: AgentId;
  data_status: DataStatus;
  requires_human_approval: boolean;
  started_at: string;
  completed_at: string | null;
  shared_context: SharedCampaignSchema;
}

export interface AgentRun {
  run_id: string;
  workflow_run_id: string;
  agent_id: AgentId;
  status: AgentStatus;
  input_summary: string;
  output_summary: string;
  brand_guard_status: BrandGuardDecision | null;
  started_at: string;
  completed_at: string | null;
  error_message: string | null;
}

export const MARKETMIND_AGENTS: readonly AgentDefinition[] = [
  {
    id: 'market-research',
    order: 1,
    name: 'Market Research Agent',
    shortName: 'Market Research',
    domain: 'Competitive & Category Intelligence',
    handoffOwner: 'G2',
    description:
      'Monitors competitor offerings, messaging, CTAs, and target market trends with cited sources.',
  },
  {
    id: 'customer-intelligence',
    order: 2,
    name: 'Customer Intelligence Agent',
    shortName: 'Customer Intel',
    domain: 'Audience & Persona Synthesis',
    handoffOwner: 'G2 / M1',
    description:
      'Synthesizes customer personas, shopping preferences, purchase objections, and RAG-grounded messaging.',
  },
  {
    id: 'marketing-strategy',
    order: 3,
    name: 'Marketing Strategy Agent',
    shortName: 'Strategy',
    domain: 'Positioning & Channel Architecture',
    handoffOwner: 'M1 / G1',
    description:
      'Designs channel split, budget allocation, campaign roadmap, and feasibility checks.',
  },
  {
    id: 'creative-content',
    order: 4,
    name: 'Creative Content Agent',
    shortName: 'Creative Content',
    domain: 'Generative Copy & Brand Guard',
    handoffOwner: 'G3 / M2',
    description:
      'Generates brand-compliant copy and single-variable A/B variants checked against Brand Guard.',
  },
  {
    id: 'campaign-execution',
    order: 5,
    name: 'Campaign Execution Agent',
    shortName: 'Execution',
    domain: 'Orchestration, Forms & Consent',
    handoffOwner: 'M3 / C1',
    description:
      'Manages 30-day launch schedule, consented sign-up tracking, and real vs. simulated separation.',
  },
  {
    id: 'analytics-optimization',
    order: 6,
    name: 'Analytics & Optimization Agent',
    shortName: 'Analytics',
    domain: 'KPI Formulas, Attribution & ROI',
    handoffOwner: 'G4 / M4',
    description:
      'Computes transparent KPIs (CTR, CVR, CPL, ROAS) with numerator, denominator, and period.',
  },
] as const;
