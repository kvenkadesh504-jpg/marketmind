"""Agent 1: Market Research Agent."""

from __future__ import annotations

from typing import Any

from app.models.schemas import ResearchOutput
from app.services.llm_gateway import get_llm_gateway


def run_research_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Produce business-agnostic market & competitor research output via centralized LLMGateway."""
    business_name = str(state.get("business_name") or "the business").strip()
    industry = str(state.get("industry") or "General Business").strip()
    location = str(state.get("location") or "target market").strip()
    product = str(state.get("product_or_offer") or "core offering").strip()
    audience = str(state.get("target_audience") or "target customers").strip()

    def _offline_output() -> ResearchOutput:
        return ResearchOutput(
            data_label="Unverified Baseline",
            summary=(
                f"Initial market research scope prepared for {business_name} ({industry}) "
                f"offering '{product}' in {location} targeting '{audience}'. "
                "No live web or competitor citations were verified in offline mode."
            ),
            key_questions_to_validate=[
                f"Which segment within '{audience}' has the strongest demand for '{product}'?",
                "What primary objections, trust barriers, or switching costs affect buyer decisions?",
                f"Which local or category search terms do customers in {location} actually use?",
                "What verifiable competitor pricing, offers, and messaging exist in this category?",
                "Which channels deliver the highest qualified conversion intent within budget?",
            ],
            candidate_search_terms=[
                f"{product} in {location}",
                f"best {industry.lower()} options {location}",
                f"{product} near me",
                f"{product} pricing and reviews",
            ],
            competitors=[],
            notes=(
                "Live competitor data is not verified in offline mode. "
                "Connect a verified research source or run with live LLM enabled and confirm citations before publishing."
            ),
        )

    result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Market Research Agent for MarketMind AI. Analyze demand, search intent, "
            "validation questions, and competitor positioning strictly for the user's business, "
            "industry, offer, audience, and location. Never assume an EdTech/coding institute unless "
            "provided. Never fabricate pricing, ratings, statistics, or source URLs; if public "
            "competitor details cannot be verified, leave unavailable fields as 'not publicly stated' "
            "or return an empty competitors list. Use data_label='Unverified Baseline' unless live "
            "citations are confirmed."
        ),
        prompt=(
            f"Business name: {business_name}\n"
            f"Industry: {industry}\n"
            f"Location: {location}\n"
            f"Product / Offer: {product}\n"
            f"Target audience: {audience}\n"
            "Provide market research scope, validation questions, realistic search terms, and "
            "only honest/verifiable competitor considerations (mark unknown details as 'not publicly stated')."
        ),
        schema=ResearchOutput,
        offline_builder=_offline_output,
    )
    return result.data.model_dump()
