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
  campaign_id?: string | null;
  business_analysis?: BusinessAnalysisReport | null;
  human_approval_decision: ApprovalDecision;
}

export interface ActualPerformanceEntryPayload {
  channel: string;
  ad_variant: string;
  impressions: number;
  people_reached?: number | null;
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
  people_reached?: number | null;
  clicks: number;
  landing_page_visitors: number;
  leads: number;
  registrations: number;
  spend: number;
  assumed_conversion_rate?: number | null;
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
  assumed_conversion_rates?: Record<string, number>;
  simulation_seed?: number | null;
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

export interface ApiABTestResult {
  pair_id: string;
  variant_a: string;
  variant_b: string;
  conversions_a: number;
  conversions_b: number;
  visitors_a: number;
  visitors_b: number;
  rate_a: number;
  rate_b: number;
  absolute_lift: number;
  z_statistic: number | null;
  p_value: number | null;
  has_sufficient_data: boolean;
  winner: string | null;
  evaluated_at: string;
  assessment: string;
}

export interface ApiAnalyticsOutput {
  agent_name?: string;
  data_label?: ApiDataLabel;
  reporting_period?: string;
  forecast_rows_count?: number;
  actual_rows_count?: number;
  kpis?: ApiKpiSummaryItem[];
  ab_test_assessment?: string;
  ab_test_result?: ApiABTestResult | null;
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
  campaign_id?: string | null;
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
  actual_rows?: ApiSimulatedChannelRow[];
  analytics_output: ApiAnalyticsOutput;
  feedback_to_strategy: string;
  final_report: Partial<ApiFinalMarketingReport>;
  campaign_id?: string | null;
  business_analysis?: BusinessAnalysisReport | null;
  errors: string[];
}

export interface ApprovalActionRequest {
  decision: ApprovalDecision;
  feedback_note?: string;
}

export interface CampaignReachOverview {
  target_audience_label: string;
  target_audience_size: number;
  people_reached: number | null;
  target_reach_pct: number | null;
  remaining_target_audience: number | null;
  reach_available: boolean;
  data_status: 'SIMULATED' | 'REAL';
  data_label: string;
  status_message: string;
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
  reach_overview?: CampaignReachOverview | null;
}

export interface ReachOptimizationInputPayload {
  business_name?: string;
  industry?: string;
  location?: string;
  products?: string;
  target_audience?: string;
  campaign_goal?: string;
  campaign_duration_days?: number;
  total_budget: number;
  budget_spent: number;
  target_audience_size: number;
  audience_reached: number;
  target_reach_pct?: number;
  impressions: number;
  target_impressions?: number;
  clicks: number;
  target_clicks?: number;
  target_ctr_pct?: number;
  customer_enquiries: number;
  target_enquiries: number;
}

export interface ReachMetricStatus {
  metric_key: string;
  label: string;
  current_value: number;
  current_display: string;
  target_value: number;
  target_display: string;
  progress_pct: number;
  status: 'ON_TRACK' | 'WARNING' | 'CRITICAL';
  warning_message: string | null;
}

export interface OptimizationRecommendationItem {
  id: string;
  detected_problem: string;
  suggested_improvement: string;
  reason: string;
  expected_impact: string;
}

export interface BeforeAfterMetricRow {
  metric: string;
  before_value: string;
  before_numeric: number;
  after_projected_value: string;
  after_projected_numeric: number;
  delta_display: string;
  data_label: string;
}

export interface ReachOptimizationResponse {
  data_label: string;
  projection_label: string;
  generation_source: 'llm' | 'rule_based_fallback';
  generation_note: string;
  business_profile: Record<string, unknown>;
  metrics: ReachMetricStatus[];
  detected_problems: string[];
  root_cause_summary: string;
  recommendations: OptimizationRecommendationItem[];
  before_after_comparison: BeforeAfterMetricRow[];
}

export const MIN_CAMPAIGN_BUDGET = 1000;
export const MAX_CAMPAIGN_BUDGET = 10000000;

export interface LocationSuggestion {
  place_id: string;
  display_name: string;
  name: string;
  city?: string | null;
  state?: string | null;
  country?: string | null;
  latitude?: number | null;
  longitude?: number | null;
  source: 'google_places' | 'nominatim';
}

export interface LocationAutocompleteResponse {
  query: string;
  provider: 'google_places' | 'nominatim';
  suggestions: LocationSuggestion[];
}

export interface IndustrySuggestion {
  id: string;
  name: string;
  category: string;
  keywords: string[];
}

export interface IndustryAutocompleteResponse {
  query: string;
  suggestions: IndustrySuggestion[];
}

export interface CampaignBriefCreatePayload {
  business_name: string;
  industry: string;
  location: string;
  location_metadata?: LocationSuggestion | null;
  product_or_offer: string;
  target_audience: string;
  campaign_goal: string;
  total_budget: number;
  campaign_duration_days: number;
  target_conversions: number;
  brand_tone: string;
  primary_conversion: string;
  secondary_conversion: string;
  approved_claims: string[];
  prohibited_claims: string[];
  custom_brand_notes: string;
  auto_analyze?: boolean;
}

export interface ChannelBudgetAllocationItem {
  channel: string;
  share_pct: number;
  allocated_budget: number;
  rationale: string;
}

export interface IdentifiedMarketingProblem {
  problem: string;
  severity: 'High' | 'Medium' | 'Low';
  evidence: string;
}

export interface BusinessAIRecommendation {
  area: string;
  problem_addressed: string;
  recommendation: string;
  why_suggested: string;
}

export interface BusinessAnalysisReport {
  analysis_source: 'llm' | 'rule_based_fallback';
  analysis_note: string;
  generated_at: string;
  business_overview: {
    business_type: string;
    products_or_services: string;
    business_location: string;
    target_customers: string;
    campaign_objective: string;
    business_positioning: string;
    assumptions_and_missing_info: string[];
  };
  target_audience_analysis: {
    is_audience_clearly_defined: boolean;
    definition_assessment: string;
    suitability_for_product: string;
    missing_demographic_or_behavioural_info: string[];
    potential_audience_segments: string[];
    geographic_targeting_opportunities: string[];
    customer_interests_and_buying_behaviour: string;
    improvement_suggestions: string[];
  };
  market_and_competition_analysis: {
    industry_trends: string[];
    potential_competitors: string[];
    market_opportunities: string[];
    competitive_positioning: string;
    potential_market_challenges: string[];
    product_differentiation_opportunities: string[];
    verified_vs_assumptions_note: string;
  };
  budget_analysis: {
    total_campaign_budget: number;
    daily_campaign_budget: number;
    budget_suitability: string;
    channel_allocations: ChannelBudgetAllocationItem[];
    budget_optimization_suggestions: string[];
  };
  campaign_goal_analysis: {
    campaign_objective: string;
    target_conversions: number;
    required_daily_conversions: number;
    campaign_duration_days: number;
    budget_feasibility: string;
    missing_performance_assumptions: string[];
    potential_campaign_challenges: string[];
    feasibility_disclaimer: string;
  };
  identified_marketing_problems: IdentifiedMarketingProblem[];
  ai_recommendations: BusinessAIRecommendation[];
  suggested_campaign_strategy: {
    campaign_positioning: string;
    recommended_platforms: string[];
    audience_targeting_approach: string;
    content_strategy: string;
    advertising_approach: string;
    budget_allocation_summary: string;
    lead_generation_strategy: string;
    execution_phases: string[];
  };
}

export interface CampaignBriefResponse {
  campaign_id: string;
  created_at: string;
  updated_at: string;
  business_name: string;
  industry: string;
  location: string;
  location_metadata?: LocationSuggestion | null;
  product_or_offer: string;
  target_audience: string;
  campaign_goal: string;
  total_budget: number;
  campaign_duration_days: number;
  target_conversions: number;
  brand_tone: string;
  primary_conversion: string;
  secondary_conversion: string;
  approved_claims: string[];
  prohibited_claims: string[];
  custom_brand_notes: string;
  analysis: BusinessAnalysisReport | null;
  analysis_source: 'llm' | 'rule_based_fallback' | null;
  analysis_error: string | null;
}

export interface BriefAnalyticsEvaluationResponse {
  campaign_id: string;
  business_name: string;
  has_actual_performance_data: boolean;
  actual_performance_status: string;
  missing_performance_metrics: string[];
  campaign_targets: {
    total_budget: number;
    daily_budget: number;
    campaign_duration_days: number;
    target_conversions: number;
    required_daily_conversions: number;
    recommended_platforms: string[];
  };
  audience_context?: string;
  optimization_recommendations: string[];
  data_distinction_note: string;
}
