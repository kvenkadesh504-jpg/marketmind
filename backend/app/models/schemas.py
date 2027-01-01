"""Pydantic domain models for MarketMind AI Day 1 workflow and handoff rules."""

from __future__ import annotations

from typing import Any, Literal
from pydantic import BaseModel, Field, model_validator

DataLabel = Literal[
    "Sample Business Profile",
    "Unverified Baseline",
    "Forecast / Estimated Results",
    "Campaign Intelligence Report",
    "Verified Actuals",
]
BrandGuardDecision = Literal["PASS", "REVIEW", "REJECT"]
ApprovalDecision = Literal["PENDING", "APPROVED", "REVISION_REQUESTED", "REJECTED"]

MIN_CAMPAIGN_BUDGET = 1000.0
MAX_CAMPAIGN_BUDGET = 10_000_000.0


class BusinessGoalInput(BaseModel):
    """Input payload collected from the business goal form."""

    business_name: str = Field(min_length=1)
    industry: str = Field(min_length=1)
    product_or_offer: str = Field(min_length=1)
    location: str = Field(min_length=1)
    target_audience: str = Field(min_length=1)
    campaign_goal: str = Field(min_length=1)
    campaign_duration_days: int = Field(ge=1, le=365)
    total_budget: float = Field(ge=MIN_CAMPAIGN_BUDGET, le=MAX_CAMPAIGN_BUDGET)
    target_registrations: int = Field(ge=1)
    primary_conversion: str = Field(min_length=1)
    secondary_conversion: str = Field(min_length=1)
    brand_tone: str = Field(min_length=1)
    approved_claims: list[str]
    prohibited_claims: list[str]
    custom_brand_notes: str = ""
    prior_feedback: str = ""
    parent_run_id: str | None = None
    campaign_id: str | None = None
    business_analysis: dict[str, Any] | None = None
    human_approval_decision: ApprovalDecision = "PENDING"


class ActualPerformanceEntry(BaseModel):
    """Verified live campaign row entered by a user after external campaign execution."""

    channel: str = Field(min_length=1)
    ad_variant: str = Field(default="01-A", min_length=1)
    impressions: int = Field(ge=0)
    people_reached: int | None = Field(default=None, ge=0)
    clicks: int = Field(ge=0)
    landing_page_visitors: int = Field(ge=0)
    leads: int = Field(ge=0, default=0)
    registrations: int = Field(ge=0)
    spend: float = Field(ge=0.0)
    attributed_revenue: float | None = Field(default=None, ge=0.0)
    reporting_date: str = Field(default="")


class IterateWorkflowRequest(BaseModel):
    """Optional overrides when launching a closed-loop strategy iteration."""

    feedback_override: str | None = Field(default=None, max_length=2000)


class CompetitorProfile(BaseModel):
    competitor_name: str
    relevant_courses: str
    target_audience: str
    level_and_format: str
    public_price_or_offer: str
    content_themes: str
    value_proposition: str
    cta_or_signup_journey: str
    source_url: str
    date_checked: str


class ResearchOutput(BaseModel):
    agent_name: str = "Market Research Agent"
    data_label: DataLabel = "Sample Business Profile"
    summary: str
    key_questions_to_validate: list[str]
    candidate_search_terms: list[str]
    competitors: list[CompetitorProfile]
    notes: str


class PersonaProfile(BaseModel):
    persona: str
    age_range: str
    profile_and_need: str
    barrier_or_motivation: str
    message_direction: str
    validation_status: Literal["HYPOTHESIS", "VALIDATED"] = "HYPOTHESIS"


class RetrievedSourceItem(BaseModel):
    chunk_id: str
    doc_id: str
    category: str
    title: str
    source: str
    section: str
    owner: str
    is_approved_claim: bool
    score: float
    retrieval_mode: Literal["chroma", "offline"]


class CalendarPhaseItem(BaseModel):
    days: str
    focus: str
    content: str


class CustomerOutput(BaseModel):
    agent_name: str = "Customer Intelligence Agent"
    data_label: DataLabel = "Sample Business Profile"
    priority_segment: str
    personas: list[PersonaProfile]
    objections: list[str]
    messaging_guidelines: list[str]
    retrieved_sources: list[RetrievedSourceItem] = Field(default_factory=list)


class ChannelSplitItem(BaseModel):
    channel: str
    budget_inr: float
    share_pct: float
    role: str


class StrategyOutput(BaseModel):
    agent_name: str = "Marketing Strategy Agent"
    data_label: DataLabel = "Sample Business Profile"
    positioning_statement: str
    channel_split: list[ChannelSplitItem]
    calendar_phases: list[CalendarPhaseItem]
    feasibility_warning: str
    retrieved_sources: list[RetrievedSourceItem] = Field(default_factory=list)


class ContentVariant(BaseModel):
    ad_id: str
    ad_variant: str
    angle: str
    target_persona: str
    channel: str
    headline: str
    body_copy: str
    cta: str
    ab_pair_id: str
    changed_variable: Literal["headline", "cta"]


class ContentOutput(BaseModel):
    agent_name: str = "Creative Content Agent"
    data_label: DataLabel = "Sample Business Profile"
    brand_tone_applied: str
    variants: list[ContentVariant]
    ab_test_rule_note: str
    retrieved_sources: list[RetrievedSourceItem] = Field(default_factory=list)


class BrandGuardCheckItem(BaseModel):
    ad_variant: str
    decision: BrandGuardDecision
    reasons: list[str]


class BrandGuardOutput(BaseModel):
    component_name: str = "Brand Guard Validator"
    overall_status: BrandGuardDecision
    passed_count: int
    review_count: int
    rejected_count: int
    checks: list[BrandGuardCheckItem]


class SimulatedChannelRow(BaseModel):
    channel: str
    ad_variant: str
    date: str
    impressions: int
    clicks: int
    landing_page_visitors: int
    leads: int
    registrations: int
    spend: float
    assumed_conversion_rate: float | None = None
    attributed_revenue: float | None = None
    data_status: Literal["SIMULATED", "REAL"] = "SIMULATED"
    reporting_period: str


class CampaignExecutionOutput(BaseModel):
    agent_name: str = "Campaign Execution Agent"
    data_label: DataLabel = "Forecast / Estimated Results"
    campaign_status: str
    signup_form_rules: dict[str, object]
    simulated_rows: list[SimulatedChannelRow]
    assumed_conversion_rates: dict[str, float] = Field(default_factory=dict)
    simulation_seed: int | None = None
    notes: str


class KpiSummaryItem(BaseModel):
    kpi_name: str
    value_display: str
    numeric_value: float | None
    numerator: float | None
    denominator: float | None
    formula: str
    target_display: str
    reporting_period: str
    data_status: Literal["SIMULATED", "REAL"] = "SIMULATED"


class ABTestResult(BaseModel):
    pair_id: str
    variant_a: str
    variant_b: str
    conversions_a: int
    conversions_b: int
    visitors_a: int
    visitors_b: int
    rate_a: float
    rate_b: float
    absolute_lift: float
    z_statistic: float | None = None
    p_value: float | None = None
    has_sufficient_data: bool
    winner: str | None = None
    evaluated_at: str = "END_OF_TEST_PERIOD"
    assessment: str


class AnalyticsOutput(BaseModel):
    agent_name: str = "Analytics & Optimization Agent"
    data_label: DataLabel = "Forecast / Estimated Results"
    reporting_period: str
    forecast_rows_count: int = 0
    actual_rows_count: int = 0
    kpis: list[KpiSummaryItem]
    ab_test_assessment: str
    ab_test_result: ABTestResult | None = None
    optimization_recommendations: list[str]
    feedback_to_strategy: str


class FinalMarketingReport(BaseModel):
    data_label: DataLabel = "Campaign Intelligence Report"
    business_name: str
    location: str
    campaign_goal: str
    campaign_duration_days: int
    total_budget: float
    workflow_status: str
    approval_status: ApprovalDecision
    brand_guard_status: BrandGuardDecision
    executive_summary: str
    kpis: list[KpiSummaryItem]
    recommendations: list[str]
    disclaimer: str


class ProviderStatusResponse(BaseModel):
    gemini_configured: bool
    groq_configured: bool


class HealthResponse(BaseModel):
    status: Literal["ok"]
    app_name: str
    app_env: str
    database_connected: bool
    providers: ProviderStatusResponse


class AgentMetadataItem(BaseModel):
    order: int
    id: str
    name: str
    domain: str


class BusinessGoalTemplate(BaseModel):
    """Blank generic template returned by /business-profile/default without prefilled client data."""

    business_name: str = ""
    industry: str = ""
    product_or_offer: str = ""
    location: str = ""
    target_audience: str = ""
    campaign_goal: str = ""
    campaign_duration_days: int = 30
    total_budget: float = 0.0
    target_registrations: int = 100
    primary_conversion: str = "Completed sign-up or lead form"
    secondary_conversion: str = "General enquiry"
    brand_tone: str = "Professional, clear, helpful, honest"
    approved_claims: list[str] = Field(default_factory=list)
    prohibited_claims: list[str] = Field(default_factory=list)
    custom_brand_notes: str = ""
    prior_feedback: str = ""
    parent_run_id: str | None = None
    campaign_id: str | None = None
    business_analysis: dict[str, Any] | None = None
    human_approval_decision: ApprovalDecision = "PENDING"


class BusinessProfileDefaultResponse(BaseModel):
    data_label: DataLabel = "Unverified Baseline"
    default_input: BusinessGoalTemplate
    personas: list[PersonaProfile]
    competitors: list[CompetitorProfile]
    benchmark_ads: list[dict[str, str]]
    approved_ctas: list[str]
    agents: list[AgentMetadataItem]


class ApprovalActionRequest(BaseModel):
    decision: ApprovalDecision
    feedback_note: str | None = Field(default=None, max_length=1000)


class WorkflowRunSummary(BaseModel):
    run_id: str
    created_at: str
    business_name: str
    campaign_goal: str
    total_budget: float
    campaign_duration_days: int
    approval_status: ApprovalDecision
    workflow_status: str
    data_status: Literal["SIMULATED", "REAL"]
    campaign_id: str | None = None


class WorkflowRunListResponse(BaseModel):
    runs: list[WorkflowRunSummary]
    total: int


class WorkflowRunDetailResponse(BaseModel):
    run_id: str
    business_name: str
    location: str
    campaign_goal: str
    campaign_duration_days: int
    total_budget: float
    target_registrations: int
    approval_status: ApprovalDecision
    workflow_status: str
    campaign_status: str
    data_status: Literal["SIMULATED", "REAL"] = "SIMULATED"
    execution_trace: list[dict[str, object]]
    research_output: dict[str, object]
    customer_output: dict[str, object]
    strategy_output: dict[str, object]
    content_output: dict[str, object]
    campaign_plan_output: dict[str, object] = Field(default_factory=dict)
    brand_guard_output: dict[str, object]
    execution_output: dict[str, object]
    analytics_output: dict[str, object]
    feedback_to_strategy: str
    final_report: dict[str, object]
    actual_rows: list[dict[str, object]] = Field(default_factory=list)
    parent_run_id: str | None = None
    campaign_id: str | None = None
    business_analysis: dict[str, object] | None = None
    errors: list[str]


class CampaignReachOverview(BaseModel):
    target_audience_label: str
    target_audience_size: int
    people_reached: int | None = None
    target_reach_pct: float | None = None
    remaining_target_audience: int | None = None
    reach_available: bool
    data_status: Literal["SIMULATED", "REAL"]
    data_label: str
    status_message: str


class WorkflowAnalyticsResponse(BaseModel):
    run_id: str
    data_status: Literal["SIMULATED", "REAL"]
    data_label: DataLabel
    reporting_period: str
    forecast_rows_count: int
    actual_rows_count: int
    kpis: list[KpiSummaryItem]
    ab_test_assessment: str
    optimization_recommendations: list[str]
    feedback_to_strategy: str
    reach_overview: CampaignReachOverview | None = None


class ReachOptimizationInput(BaseModel):
    """Input metrics for low target audience reach diagnosis and AI optimization."""

    business_name: str = Field(default="Hari T-Shirt Store", min_length=1, max_length=160)
    industry: str = Field(default="Fashion & Apparel", min_length=1, max_length=120)
    location: str = Field(default="Coimbatore, Tamil Nadu", min_length=1, max_length=160)
    products: str = Field(
        default="Men's T-shirts, printed T-shirts, casual wear and combo offers",
        min_length=1,
        max_length=300,
    )
    target_audience: str = Field(
        default="College students and working professionals",
        min_length=1,
        max_length=240,
    )
    campaign_goal: str = Field(
        default="200 customer enquiries within 30 days",
        min_length=1,
        max_length=240,
    )
    campaign_duration_days: int = Field(default=30, ge=1, le=365)
    total_budget: float = Field(default=10000.0, gt=0)
    budget_spent: float = Field(default=3000.0, ge=0)
    target_audience_size: int = Field(default=20000, gt=0)
    audience_reached: int = Field(default=7000, ge=0)
    target_reach_pct: float = Field(default=80.0, gt=0, le=100)
    impressions: int = Field(default=10000, gt=0)
    target_impressions: int = Field(default=25000, gt=0)
    clicks: int = Field(default=250, ge=0)
    target_clicks: int = Field(default=1000, gt=0)
    target_ctr_pct: float = Field(default=4.0, gt=0, le=100)
    customer_enquiries: int = Field(default=40, ge=0)
    target_enquiries: int = Field(default=200, gt=0)

    @model_validator(mode="after")
    def _validate_metric_consistency(self) -> "ReachOptimizationInput":
        if self.clicks > self.impressions:
            raise ValueError("clicks cannot exceed impressions.")
        if self.audience_reached > self.impressions:
            raise ValueError("audience_reached (unique users) cannot exceed total impressions.")
        if self.audience_reached > self.target_audience_size:
            raise ValueError("audience_reached cannot exceed target_audience_size.")
        if self.budget_spent > self.total_budget:
            raise ValueError("budget_spent cannot exceed total_budget.")
        return self


class ReachMetricStatus(BaseModel):
    metric_key: str
    label: str
    current_value: float
    current_display: str
    target_value: float
    target_display: str
    progress_pct: float
    status: Literal["ON_TRACK", "WARNING", "CRITICAL"]
    warning_message: str | None = None


class OptimizationRecommendationItem(BaseModel):
    id: str
    detected_problem: str
    suggested_improvement: str
    reason: str
    expected_impact: str


class BeforeAfterMetricRow(BaseModel):
    metric: str
    before_value: str
    before_numeric: float
    after_projected_value: str
    after_projected_numeric: float
    delta_display: str
    data_label: str = "SIMULATED PROJECTION – NOT ACTUAL RESULTS"


class ReachOptimizationResponse(BaseModel):
    data_label: str = "SIMULATED CAMPAIGN DATA – NOT REAL AD PLATFORM RESULTS"
    projection_label: str = "SIMULATED PROJECTION – NOT ACTUAL RESULTS"
    generation_source: Literal["llm", "rule_based_fallback"]
    generation_note: str
    business_profile: dict[str, Any]
    metrics: list[ReachMetricStatus]
    detected_problems: list[str]
    root_cause_summary: str
    recommendations: list[OptimizationRecommendationItem]
    before_after_comparison: list[BeforeAfterMetricRow]


class CampaignBriefCreateRequest(BaseModel):
    """Persistent Campaign Brief payload (9 core fields + optional brand rules)."""

    business_name: str = Field(min_length=1, max_length=200)
    industry: str = Field(min_length=1, max_length=160)
    location: str = Field(min_length=1, max_length=200)
    location_metadata: dict[str, Any] | None = None
    product_or_offer: str = Field(min_length=1, max_length=300)
    target_audience: str = Field(min_length=1, max_length=300)
    campaign_goal: str = Field(min_length=1, max_length=300)
    total_budget: float = Field(ge=MIN_CAMPAIGN_BUDGET, le=MAX_CAMPAIGN_BUDGET)
    campaign_duration_days: int = Field(ge=1, le=365)
    target_conversions: int = Field(ge=1, le=1_000_000)
    brand_tone: str = Field(default="Professional, clear, helpful, honest", min_length=1)
    primary_conversion: str = Field(default="Completed sign-up or lead form", min_length=1)
    secondary_conversion: str = Field(default="General enquiry", min_length=1)
    approved_claims: list[str] = Field(default_factory=list)
    prohibited_claims: list[str] = Field(default_factory=list)
    custom_brand_notes: str = Field(default="", max_length=4000)
    auto_analyze: bool = True


class BusinessOverviewSection(BaseModel):
    business_type: str
    products_or_services: str
    business_location: str
    target_customers: str
    campaign_objective: str
    business_positioning: str
    assumptions_and_missing_info: list[str]


class TargetAudienceAnalysisSection(BaseModel):
    is_audience_clearly_defined: bool
    definition_assessment: str
    suitability_for_product: str
    missing_demographic_or_behavioural_info: list[str]
    potential_audience_segments: list[str]
    geographic_targeting_opportunities: list[str]
    customer_interests_and_buying_behaviour: str
    improvement_suggestions: list[str]


class MarketAndCompetitionSection(BaseModel):
    industry_trends: list[str]
    potential_competitors: list[str]
    market_opportunities: list[str]
    competitive_positioning: str
    potential_market_challenges: list[str]
    product_differentiation_opportunities: list[str]
    verified_vs_assumptions_note: str


class ChannelBudgetAllocationItem(BaseModel):
    channel: str
    share_pct: float
    allocated_budget: float
    rationale: str


class BudgetAnalysisSection(BaseModel):
    total_campaign_budget: float
    daily_campaign_budget: float
    budget_suitability: str
    channel_allocations: list[ChannelBudgetAllocationItem]
    budget_optimization_suggestions: list[str]


class CampaignGoalAnalysisSection(BaseModel):
    campaign_objective: str
    target_conversions: int
    required_daily_conversions: float
    campaign_duration_days: int
    budget_feasibility: str
    missing_performance_assumptions: list[str]
    potential_campaign_challenges: list[str]
    feasibility_disclaimer: str


class IdentifiedMarketingProblem(BaseModel):
    problem: str
    severity: Literal["High", "Medium", "Low"]
    evidence: str


class BusinessAIRecommendation(BaseModel):
    area: str
    problem_addressed: str
    recommendation: str
    why_suggested: str


class SuggestedCampaignStrategySection(BaseModel):
    campaign_positioning: str
    recommended_platforms: list[str]
    audience_targeting_approach: str
    content_strategy: str
    advertising_approach: str
    budget_allocation_summary: str
    lead_generation_strategy: str
    execution_phases: list[str]


class BusinessAnalysisReport(BaseModel):
    analysis_source: Literal["llm", "rule_based_fallback"]
    analysis_note: str
    generated_at: str
    business_overview: BusinessOverviewSection
    target_audience_analysis: TargetAudienceAnalysisSection
    market_and_competition_analysis: MarketAndCompetitionSection
    budget_analysis: BudgetAnalysisSection
    campaign_goal_analysis: CampaignGoalAnalysisSection
    identified_marketing_problems: list[IdentifiedMarketingProblem]
    ai_recommendations: list[BusinessAIRecommendation]
    suggested_campaign_strategy: SuggestedCampaignStrategySection


class CampaignBriefResponse(BaseModel):
    campaign_id: str
    created_at: str
    updated_at: str
    business_name: str
    industry: str
    location: str
    location_metadata: dict[str, Any] | None = None
    product_or_offer: str
    target_audience: str
    campaign_goal: str
    total_budget: float
    campaign_duration_days: int
    target_conversions: int
    brand_tone: str
    primary_conversion: str
    secondary_conversion: str
    approved_claims: list[str]
    prohibited_claims: list[str]
    custom_brand_notes: str
    analysis: BusinessAnalysisReport | None = None
    analysis_source: Literal["llm", "rule_based_fallback"] | None = None
    analysis_error: str | None = None


class LocationSuggestion(BaseModel):
    place_id: str
    display_name: str
    name: str
    city: str | None = None
    state: str | None = None
    country: str | None = None
    latitude: float | None = None
    longitude: float | None = None
    source: Literal["google_places", "nominatim"]


class LocationAutocompleteResponse(BaseModel):
    query: str
    provider: Literal["google_places", "nominatim"]
    suggestions: list[LocationSuggestion]


class IndustrySuggestion(BaseModel):
    id: str
    name: str
    category: str
    keywords: list[str] = Field(default_factory=list)


class IndustryAutocompleteResponse(BaseModel):
    query: str
    suggestions: list[IndustrySuggestion]
