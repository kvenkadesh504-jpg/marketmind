"""Agent 3: Marketing Strategy Agent."""

from __future__ import annotations

from typing import Any

from app.models.schemas import CalendarPhaseItem, ChannelSplitItem, RetrievedSourceItem, StrategyOutput
from app.rag import format_retrieved_context, get_brand_knowledge_store
from app.services.llm_gateway import get_llm_gateway


def run_strategy_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Recommend channel split, 30-day calendar, and feasibility risk check via RAG + LLMGateway."""
    total_budget = float(state.get("total_budget", 10000.0))
    duration_days = int(state.get("campaign_duration_days", 30))
    target_registrations = int(state.get("target_registrations", 200))
    location = str(state.get("location", "Coimbatore, Tamil Nadu"))
    goal = str(state.get("campaign_goal", "200 registrations"))
    research_output = state.get("research_output") or {}
    customer_output = state.get("customer_output") or {}
    search_terms = [str(t) for t in (research_output.get("candidate_search_terms") or [])][:6]
    priority_segment = str(customer_output.get("priority_segment") or "").strip()
    persona_names = [
        str(p.get("persona"))
        for p in (customer_output.get("personas") or state.get("personas") or [])
        if isinstance(p, dict) and p.get("persona")
    ]
    objections = [str(o) for o in (customer_output.get("objections") or [])][:5]
    upstream_context = ""
    if search_terms or priority_segment or persona_names or objections:
        upstream_context = (
            f"\nUpstream Search Terms: {', '.join(search_terms) or 'N/A'}"
            f"\nPriority Segment: {priority_segment or 'N/A'}"
            f"\nPersonas: {', '.join(persona_names) or 'N/A'}"
            f"\nKey Objections: {'; '.join(objections) or 'N/A'}"
        )

    retrieval = get_brand_knowledge_store().retrieve(
        f"campaign restrictions A/B testing budget consent for {goal}",
        top_k=4,
        categories=("campaign_restrictions", "approved_claims", "brand_voice"),
    )
    retrieved_context = format_retrieved_context(retrieval)
    retrieved_sources = [
        RetrievedSourceItem(**chunk.to_source_metadata()) for chunk in retrieval.results
    ]

    def _offline_output() -> StrategyOutput:
        channel_split = [
            ChannelSplitItem(
                channel="Meta (Instagram & Facebook Local)",
                budget_inr=round(total_budget * 0.45, 2),
                share_pct=45.0,
                role="Awareness and beginner reassurance ads targeting Coimbatore students.",
            ),
            ChannelSplitItem(
                channel="Google Search (Local Intent)",
                budget_inr=round(total_budget * 0.35, 2),
                share_pct=35.0,
                role="Capture high-intent Python, Java, and Web Development searches.",
            ),
            ChannelSplitItem(
                channel="Campus Community & Consented Email",
                budget_inr=round(total_budget * 0.20, 2),
                share_pct=20.0,
                role="Low-cost organic/community amplification & consented follow-up.",
            ),
        ]

        calendar_phases = [
            CalendarPhaseItem(days="Days 1–7", focus="Awareness", content="Beginner and curiosity ads"),
            CalendarPhaseItem(
                days="Days 8–14",
                focus="Course interest",
                content="Python, Java and Web Development ads",
            ),
            CalendarPhaseItem(
                days="Days 15–21",
                focus="Test",
                content="Single-variable A and B versions",
            ),
            CalendarPhaseItem(
                days=f"Days 22–{duration_days}",
                focus="Sign-ups",
                content="Free introductory session reminders",
            ),
        ]

        required_clicks = target_registrations * 20
        required_impressions = int(round(required_clicks / 0.03))
        max_cpc_for_target = total_budget / required_clicks if total_budget > 0 and required_clicks > 0 else 0.0
        feasibility_warning = (
            f"Feasibility check (M4 rule): Achieving {target_registrations} registrations at 5% landing-page CVR requires "
            f"~{required_clicks:,} clicks (~{required_impressions:,} impressions at 3% CTR). On ₹{total_budget:,.0f}, paid-only clicks "
            f"cap at ₹{max_cpc_for_target:.2f}/click. Supplement paid channels with campus/unpaid reach or adjust targets."
        )

        return StrategyOutput(
            data_label="Sample Business Profile",
            positioning_statement=(
                f"Sample Business Profile: Position CodeUp Academy in {location} as an encouraging, structured starting "
                f"point for Python, Java, and Web Development to achieve '{goal}'."
            ),
            channel_split=channel_split,
            calendar_phases=calendar_phases,
            feasibility_warning=feasibility_warning,
            retrieved_sources=retrieved_sources,
        )

    result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Marketing Strategy Agent for MarketMind AI. Propose a realistic channel mix "
            "within total_budget, a 4-phase calendar, and an honest feasibility check. "
            "Keep data_label='Sample Business Profile'."
        ),
        prompt=(
            f"Location: {location}\nGoal: {goal}\nTarget registrations: {target_registrations}\n"
            f"Duration: {duration_days} days\nTotal budget: ₹{total_budget:,.2f}{upstream_context}"
        ),
        schema=StrategyOutput,
        offline_builder=_offline_output,
        retrieved_context=retrieved_context,
    )
    output_dict = result.data.model_dump()
    # Always overwrite with authoritative server-side RAG provenance (never trust LLM-emitted sources).
    output_dict["retrieved_sources"] = [src.model_dump() for src in retrieved_sources]
    return output_dict
