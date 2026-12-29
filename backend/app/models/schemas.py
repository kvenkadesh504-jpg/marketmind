"""Pydantic domain models for MarketMind AI Day 1 workflow and handoff rules."""

from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field

DataLabel = Literal[
    "Sample Business Profile",
    "Unverified Baseline",
    "Forecast / Estimated Results",
    "Campaign Intelligence Report",
    "Verified Actuals",
]
BrandGuardDecision = Literal["PASS", "REVIEW", "REJECT"]
ApprovalDecision = Literal["PENDING", "APPROVED", "REVISION_REQUESTED", "REJECTED"]


class BusinessGoalInput(BaseModel):
    """Input payload collected from the business goal form."""

    business_name: str = Field(min_length=1)
    industry: str = Field(min_length=1)
    product_or_offer: str = Field(min_length=1)
    location: str = Field(min_length=1)
    target_audience: str = Field(min_length=1)
    campaign_goal: str = Field(min_length=1)
    campaign_duration_days: int = Field(ge=1, le=365)
    total_budget: float = Field(ge=0)
    target_registrations: int = Field(ge=1)
    primary_conversion: str = Field(min_length=1)
    secondary_conversion: str = Field(min_length=1)
    brand_tone: str = Field(min_length=1)
    approved_claims: list[str]
    prohibited_claims: list[str]
    custom_brand_notes: str = ""
    prior_feedback: str = ""
    parent_run_id: str | None = None
    human_approval_decision: ApprovalDecision = "APPROVED"


class ActualPerformanceEntry(BaseModel):
    """Verified live campaign row entered by a user after external campaign execution."""

    channel: str = Field(min_length=1)
    ad_variant: str = Field(default="01-A", min_length=1)
    impressions: int = Field(ge=0)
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
    attributed_revenue: float | None = None
    data_status: Literal["SIMULATED", "REAL"] = "SIMULATED"
    reporting_period: str


class CampaignExecutionOutput(BaseModel):
    agent_name: str = "Campaign Execution Agent"
    data_label: DataLabel = "Forecast / Estimated Results"
    campaign_status: str
    signup_form_rules: dict[str, object]
    simulated_rows: list[SimulatedChannelRow]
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


class AnalyticsOutput(BaseModel):
    agent_name: str = "Analytics & Optimization Agent"
    data_label: DataLabel = "Forecast / Estimated Results"
    reporting_period: str
    forecast_rows_count: int = 0
    actual_rows_count: int = 0
    kpis: list[KpiSummaryItem]
    ab_test_assessment: str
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
    errors: list[str]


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
