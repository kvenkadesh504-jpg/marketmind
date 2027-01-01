"""Shared LangGraph workflow state schema for MarketMind AI."""

from __future__ import annotations

from typing import Any, TypedDict


class MarketingWorkflowState(TypedDict, total=False):
    # Business & campaign brief fields (Day 1 Handoff shared schema)
    run_id: str
    business_name: str
    industry: str
    product_or_offer: str
    location: str
    target_audience: str
    personas: list[dict[str, Any]]
    campaign_goal: str
    campaign_duration_days: int
    total_budget: float
    target_registrations: int
    primary_conversion: str
    secondary_conversion: str
    brand_tone: str
    approved_claims: list[str]
    prohibited_claims: list[str]
    custom_brand_notes: str
    prior_feedback: str
    parent_run_id: str | None
    campaign_id: str | None
    business_analysis: dict[str, Any] | None

    # Six-agent & validation checkpoint outputs
    research_output: dict[str, Any]
    customer_output: dict[str, Any]
    strategy_output: dict[str, Any]
    content_output: dict[str, Any]
    campaign_plan_output: dict[str, Any]
    brand_guard_output: dict[str, Any]
    campaign_status: str
    execution_output: dict[str, Any]
    analytics_output: dict[str, Any]
    actual_rows: list[dict[str, Any]]
    feedback_to_strategy: str
    final_report: dict[str, Any]

    # Workflow governance & observability
    approval_status: str
    approval_feedback_note: str
    review_reasons: list[str]
    review_override_acknowledged: bool
    workflow_status: str
    execution_trace: list[dict[str, Any]]
    errors: list[str]
