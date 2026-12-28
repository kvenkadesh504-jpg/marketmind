"""Blank generic Business Profile template & six-agent registry endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.models.schemas import (
    AgentMetadataItem,
    BusinessGoalTemplate,
    BusinessProfileDefaultResponse,
)
from app.services.brand_guard import DEFAULT_APPROVED_CTAS

router = APIRouter(prefix="/business-profile", tags=["business-profile"])

DEFAULT_PROHIBITED_CLAIMS: tuple[str, ...] = (
    "Guaranteed jobs, placements, income, or outcomes",
    "Unverified certifications or accreditations",
    "Invented testimonials, ratings, partnerships, or discounts",
    "Invented statistics, unsupported superlatives, or false urgency",
)

SIX_AGENTS_METADATA: tuple[AgentMetadataItem, ...] = (
    AgentMetadataItem(
        order=1,
        id="market_research_agent",
        name="Market Research Agent",
        domain="Competitive & Category Intelligence",
    ),
    AgentMetadataItem(
        order=2,
        id="customer_intelligence_agent",
        name="Customer Intelligence Agent",
        domain="Audience & Persona Synthesis",
    ),
    AgentMetadataItem(
        order=3,
        id="marketing_strategy_agent",
        name="Marketing Strategy Agent",
        domain="Positioning, Channel Split & Campaign Roadmap",
    ),
    AgentMetadataItem(
        order=4,
        id="creative_content_agent",
        name="Creative Content Agent",
        domain="Brand-Aligned Copy & Single-Variable A/B Variants",
    ),
    AgentMetadataItem(
        order=5,
        id="campaign_execution_agent",
        name="Campaign Execution Agent",
        domain="Consented Form Governance & Campaign Preview Forecasting",
    ),
    AgentMetadataItem(
        order=6,
        id="analytics_optimization_agent",
        name="Analytics & Optimization Agent",
        domain="KPI Formulas, A/B Guardrails & Strategy Feedback",
    ),
)


@router.get("/default", response_model=BusinessProfileDefaultResponse)
def get_default_business_profile() -> BusinessProfileDefaultResponse:
    """Return a blank business-agnostic template, generic CTAs, and the six-agent registry."""
    return BusinessProfileDefaultResponse(
        data_label="Unverified Baseline",
        default_input=BusinessGoalTemplate(
            prohibited_claims=list(DEFAULT_PROHIBITED_CLAIMS),
        ),
        personas=[],
        competitors=[],
        benchmark_ads=[],
        approved_ctas=list(DEFAULT_APPROVED_CTAS),
        agents=list(SIX_AGENTS_METADATA),
    )
