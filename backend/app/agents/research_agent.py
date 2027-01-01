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
    campaign_goal = str(state.get("campaign_goal") or "").strip()
    total_budget = float(state.get("total_budget") or 0.0)
    duration_days = int(state.get("campaign_duration_days") or 30)
    target_conversions = int(state.get("target_registrations") or 0)
    business_analysis = state.get("business_analysis") or {}
    analysis_context = ""
    if isinstance(business_analysis, dict) and business_analysis:
        overview = str(business_analysis.get("business_overview") or "").strip()
        problems = [
            str(p.get("problem") or "").strip()
            for p in (business_analysis.get("identified_problems") or [])
            if isinstance(p, dict) and p.get("problem")
        ]
        channels = [
            str(c.get("channel") or "").strip()
            for c in ((business_analysis.get("budget_analysis") or {}).get("channel_breakdown") or [])
            if isinstance(c, dict) and c.get("channel")
        ]
        analysis_parts = []
        if overview:
            analysis_parts.append(f"Business Analysis overview: {overview}")
        if problems:
            analysis_parts.append(f"Identified problems: {'; '.join(problems[:4])}")
        if channels:
            analysis_parts.append(f"Recommended channels: {', '.join(channels)}")
        if analysis_parts:
            analysis_context = "\n" + "\n".join(analysis_parts)

    def _offline_output() -> ResearchOutput:
        goal_clause = f" to achieve '{campaign_goal}'" if campaign_goal else ""
        budget_clause = (
            f" within a ₹{total_budget:,.0f} budget over {duration_days} days"
            if total_budget > 0
            else ""
        )
        return ResearchOutput(
            data_label="Unverified Baseline",
            summary=(
                f"Initial market research scope prepared for {business_name} ({industry}) "
                f"offering '{product}' in {location} targeting '{audience}'{goal_clause}{budget_clause}. "
                "No live web or competitor citations were verified in offline mode."
            ),
            key_questions_to_validate=[
                f"Which segment within '{audience}' in {location} has the strongest demand for '{product}'?",
                f"What primary objections, trust barriers, or switching costs affect {industry} buyers?",
                f"Which local or category search terms do customers in {location} actually use for {product}?",
                f"What verifiable {industry} competitor pricing, offers, and messaging exist in {location}?",
                (
                    f"Which channels deliver the highest qualified conversion intent toward "
                    f"{target_conversions or 'target'} conversions{budget_clause}?"
                ),
            ],
            candidate_search_terms=[
                f"{product} in {location}",
                f"best {industry.lower()} options {location}",
                f"{product} near {location}",
                f"{product} pricing and reviews",
            ],
            competitors=[],
            notes=(
                "Live competitor data is not verified in offline/fallback mode. "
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
            f"Campaign goal: {campaign_goal or 'Not specified'}\n"
            f"Total budget (INR): {total_budget:,.0f}\n"
            f"Campaign duration (days): {duration_days}\n"
            f"Target conversions: {target_conversions}"
            f"{analysis_context}\n"
            "Provide market research scope, validation questions, realistic search terms, and "
            "only honest/verifiable competitor considerations (mark unknown details as 'not publicly stated')."
        ),
        schema=ResearchOutput,
        offline_builder=_offline_output,
    )
    return result.data.model_dump()
