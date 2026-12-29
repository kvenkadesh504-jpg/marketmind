export type ApiDataLabel =
  | 'Sample Business Profile'
  | 'Unverified Baseline'
  | 'Forecast / Estimated Results'
  | 'Campaign Intelligence Report'
  | 'Verified Actuals';

export type ApprovalDecision = 'PENDING' | 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED';
export type ApiBrandGuardDecision = 'PASS' | 'REVIEW' | 'REJECT';

export interface ProviderStatusResponse {
  gemini_configured: boolean;
  groq_configured: boolean;
}

export interface HealthResponse {
  status: 'ok';
  app_name: string;
  app_env: string;
  database_connected: boolean;
  providers: ProviderStatusResponse;
}

export interface AgentMetadataItem {
  order: number;
  id: string;
  name: string;
  domain: string;
}

export interface BusinessGoalInputPayload {
  business_name: string;
  industry: string;
  product_or_offer: string;
  location: string;
  target_audience: string;
  campaign_goal: string;
  campaign_duration_days: number;
  total_budget: number;
  target_registrations: number;
  primary_conversion: string;
  secondary_conversion: string;
  brand_tone: string;
  approved_claims: string[];
  prohibited_claims: string[];
  custom_brand_notes?: string;
  prior_feedback?: string;
  parent_run_id?: string | null;
  human_approval_decision: ApprovalDecision;
}

export interface ActualPerformanceEntryPayload {
  channel: string;
  ad_variant: string;
  impressions: number;
  clicks: number;
  landing_page_visitors: number;
  leads: number;
  registrations: number;
  spend: number;
  attributed_revenue?: number | null;
  reporting_date?: string;
}

export interface ApiPersonaProfile {
  persona: string;
  age_range: string;
  profile_and_need: string;
  barrier_or_motivation: string;
  message_direction: string;
  validation_status: 'HYPOTHESIS' | 'VALIDATED';
}

export interface ApiCompetitorProfile {
  competitor_name: string;
  relevant_courses: string;
  target_audience: string;
  level_and_format: string;
  public_price_or_offer: string;
  content_themes: string;
  value_proposition: string;
  cta_or_signup_journey: string;
  source_url: string;
  date_checked: string;
}

export interface BusinessProfileDefaultResponse {
  data_label: ApiDataLabel;
  default_input: BusinessGoalInputPayload;
  personas: ApiPersonaProfile[];
  competitors: ApiCompetitorProfile[];
  benchmark_ads: Array<Record<string, string>>;
  approved_ctas: string[];
  agents: AgentMetadataItem[];
}

export interface ApiResearchOutput {
  agent_name?: string;
  data_label?: ApiDataLabel;
  summary?: string;
  key_questions_to_validate?: string[];
  candidate_search_terms?: string[];
  competitors?: ApiCompetitorProfile[];
  notes?: string;
}

export interface ApiCustomerOutput {
  agent_name?: string;
  data_label?: ApiDataLabel;
  priority_segment?: string;
  personas?: ApiPersonaProfile[];
  objections?: string[];
  messaging_guidelines?: string[];
  retrieved_sources?: Array<Record<string, unknown>>;
}

export interface ApiChannelSplitItem {
  channel: string;
  budget_inr: number;
  share_pct: number;
  role: string;
}

export interface ApiStrategyOutput {
  agent_name?: string;
  data_label?: ApiDataLabel;
  positioning_statement?: string;
  channel_split?: ApiChannelSplitItem[];
  calendar_phases?: Array<{ days: string; focus: string; content: string }>;
  feasibility_warning?: string;
  retrieved_sources?: Array<Record<string, unknown>>;
}

export interface ApiContentVariant {
  ad_id: string;
  ad_variant: string;
  angle: string;
  target_persona: string;
  channel: string;
  headline: string;
  body_copy: string;
  cta: string;
  ab_pair_id: string;
  changed_variable: 'headline' | 'cta';
}

export interface ApiContentOutput {
  agent_name?: string;
  data_label?: ApiDataLabel;
  brand_tone_applied?: string;
  variants?: ApiContentVariant[];
  ab_test_rule_note?: string;
  retrieved_sources?: Array<Record<string, unknown>>;
}

export interface ApiBrandGuardCheckItem {
  ad_variant: string;
  decision: ApiBrandGuardDecision;
  reasons: string[];
}

export interface ApiBrandGuardOutput {
  component_name?: string;
  overall_status?: ApiBrandGuardDecision;
  passed_count?: number;
  review_count?: number;
  rejected_count?: number;
  checks?: ApiBrandGuardCheckItem[];
}

export interface ApiSimulatedChannelRow {
  channel: string;
  ad_variant: string;
  date: string;
  impressions: number;
  clicks: number;
  landing_page_visitors: number;
  leads: number;
  registrations: number;
  spend: number;
  attributed_revenue: number | null;
  data_status: 'SIMULATED' | 'REAL';
  reporting_period: string;
}

export interface ApiCampaignExecutionOutput {
  agent_name?: string;
  data_label?: ApiDataLabel;
  campaign_status?: string;
  signup_form_rules?: Record<string, unknown>;
  simulated_rows?: ApiSimulatedChannelRow[];
  notes?: string;
}

export interface ApiKpiSummaryItem {
  kpi_name: string;
  value_display: string;
  numeric_value: number | null;
  numerator: number | null;
  denominator: number | null;
  formula: string;
  target_display: string;
  reporting_period: string;
  data_status: 'SIMULATED' | 'REAL';
}

export interface ApiAnalyticsOutput {
  agent_name?: string;
  data_label?: ApiDataLabel;
  reporting_period?: string;
  forecast_rows_count?: number;
  actual_rows_count?: number;
  kpis?: ApiKpiSummaryItem[];
  ab_test_assessment?: string;
  optimization_recommendations?: string[];
  feedback_to_strategy?: string;
}

export interface ApiFinalMarketingReport {
  data_label: ApiDataLabel;
  business_name: string;
  location: string;
  campaign_goal: string;
  campaign_duration_days: number;
  total_budget: number;
  workflow_status: string;
  approval_status: ApprovalDecision;
  brand_guard_status: ApiBrandGuardDecision;
  executive_summary: string;
  kpis: ApiKpiSummaryItem[];
  recommendations: string[];
  disclaimer: string;
}

export interface ApiCampaignPlanOutput {
  component_name?: string;
  status?: 'READY' | 'REVIEW_REQUIRED';
  budget_valid?: boolean;
  proposed_budget_inr?: number;
  total_allocated_inr?: number;
  budget_delta_inr?: number;
  schedule_days?: number;
  target_registrations?: number;
  channel_count?: number;
  calendar_phase_count?: number;
  variant_count?: number;
  ab_pair_count?: number;
  issues?: string[];
  readiness_note?: string;
  execution_mode?: string;
}

export interface ExecutionTraceEntry {
  stage: string;
  status: string;
  timestamp: string;
  duration_ms?: number;
  detail?: string;
}

export interface WorkflowRunSummary {
  run_id: string;
  created_at: string;
  business_name: string;
  campaign_goal: string;
  total_budget: number;
  campaign_duration_days: number;
  approval_status: ApprovalDecision;
  workflow_status: string;
  data_status: 'SIMULATED' | 'REAL';
}

export interface WorkflowRunListResponse {
  runs: WorkflowRunSummary[];
  total: number;
}

export interface WorkflowRunDetailResponse {
  run_id: string;
  business_name: string;
  location: string;
  campaign_goal: string;
  campaign_duration_days: number;
  total_budget: number;
  target_registrations: number;
  approval_status: ApprovalDecision;
  workflow_status: string;
  campaign_status: string;
  data_status: 'SIMULATED' | 'REAL';
  execution_trace: ExecutionTraceEntry[];
  research_output: ApiResearchOutput;
  customer_output: ApiCustomerOutput;
  strategy_output: ApiStrategyOutput;
  content_output: ApiContentOutput;
  campaign_plan_output?: ApiCampaignPlanOutput;
  brand_guard_output: ApiBrandGuardOutput;
  execution_output: ApiCampaignExecutionOutput;
  analytics_output: ApiAnalyticsOutput;
  feedback_to_strategy: string;
  final_report: Partial<ApiFinalMarketingReport>;
  errors: string[];
}

export interface ApprovalActionRequest {
  decision: ApprovalDecision;
  feedback_note?: string;
}

export interface WorkflowAnalyticsResponse {
  run_id: string;
  data_status: 'SIMULATED' | 'REAL';
  data_label: ApiDataLabel;
  reporting_period: string;
  forecast_rows_count: number;
  actual_rows_count: number;
  kpis: ApiKpiSummaryItem[];
  ab_test_assessment: string;
  optimization_recommendations: string[];
  feedback_to_strategy: string;
}
