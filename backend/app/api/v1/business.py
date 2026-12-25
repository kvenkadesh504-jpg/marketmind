"""Sample Business Profile & six-agent registry endpoints."""

from __future__ import annotations

from fastapi import APIRouter

from app.data.demo_data import (
    CODEUP_APPROVED_CTAS,
    CODEUP_BENCHMARK_ADS,
    CODEUP_COMPETITOR_BASELINES,
    CODEUP_DEFAULT_INPUT,
    CODEUP_PERSONAS,
)
from app.models.schemas import AgentMetadataItem, BusinessProfileDefaultResponse

router = APIRouter(prefix="/business-profile", tags=["business-profile"])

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
        domain="Positioning, Channel Split & 30-Day Calendar",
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
    """Return the CodeUp Academy Sample Business Profile and exact six-agent registry."""
    return BusinessProfileDefaultResponse(
        data_label="Sample Business Profile",
        default_input=CODEUP_DEFAULT_INPUT,
        personas=list(CODEUP_PERSONAS),
        competitors=list(CODEUP_COMPETITOR_BASELINES),
        benchmark_ads=list(CODEUP_BENCHMARK_ADS),
        approved_ctas=list(CODEUP_APPROVED_CTAS),
        agents=list(SIX_AGENTS_METADATA),
    )
