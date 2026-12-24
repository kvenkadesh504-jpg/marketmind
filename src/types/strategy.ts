import type { DataStatus } from './business';

export interface ChannelAllocation {
  channel: string;
  budget_amount: number;
  budget_share_pct: number;
  rationale: string;
  status: 'PROPOSED' | 'APPROVED';
}

export interface CampaignCalendarPhase {
  day_range: string;
  focus: string;
  content: string;
}

export interface FeasibilityAssessment {
  target_registrations: number;
  assumed_conversion_rate_pct: number;
  assumed_ctr_pct: number;
  required_clicks: number;
  required_impressions: number;
  max_cpc_at_budget: number;
  risk_level: 'HIGH' | 'MEDIUM' | 'LOW';
  mitigation_note: string;
}

export interface MarketingStrategy {
  id: string;
  strategy_name: string;
  campaign_goal: string;
  campaign_duration_days: number;
  total_budget: number;
  data_status: DataStatus;
  is_demo_assumption: boolean;
  channel_split_status: 'PENDING_STRATEGY_AGENT' | 'PROPOSED' | 'APPROVED';
  channel_allocations: readonly ChannelAllocation[];
  calendar_outline: readonly CampaignCalendarPhase[];
  feasibility_assessment: FeasibilityAssessment;
}
