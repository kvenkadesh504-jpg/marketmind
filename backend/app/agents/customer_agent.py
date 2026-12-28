"""Agent 2: Customer Intelligence Agent."""

from __future__ import annotations

from typing import Any

from app.models.schemas import CustomerOutput, PersonaProfile, RetrievedSourceItem
from app.rag import format_retrieved_context, get_brand_knowledge_store
from app.services.llm_gateway import get_llm_gateway


def run_customer_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Synthesize customer personas and barriers dynamically via RAG + LLMGateway."""
    business_name = str(state.get("business_name") or "the business").strip()
    industry = str(state.get("industry") or "General Business").strip()
    target_audience = str(state.get("target_audience") or "target customers").strip()
    product = str(state.get("product_or_offer") or "core offering").strip()
    research_output = state.get("research_output") or {}
    research_summary = str(research_output.get("summary") or "").strip()
    search_terms = [str(t) for t in (research_output.get("candidate_search_terms") or [])][:6]
    competitor_names = [
        str(c.get("competitor_name"))
        for c in (research_output.get("competitors") or [])
        if isinstance(c, dict) and c.get("competitor_name")
    ]
    upstream_context = ""
    if research_summary or search_terms or competitor_names:
        upstream_context = (
            f"\nUpstream Market Research Summary: {research_summary or 'N/A'}"
            f"\nCandidate Search Terms: {', '.join(search_terms) or 'N/A'}"
            f"\nBaseline Competitors: {', '.join(competitor_names) or 'N/A'}"
        )

    retrieval = get_brand_knowledge_store().retrieve(
        f"brand voice prohibited claims for {industry} {target_audience}",
        top_k=3,
        categories=("brand_voice", "prohibited_claims"),
    )
    retrieved_context = format_retrieved_context(retrieval)
    retrieved_sources = [
        RetrievedSourceItem(**chunk.to_source_metadata()) for chunk in retrieval.results
    ]

    def _offline_output() -> CustomerOutput:
        return CustomerOutput(
            data_label="Unverified Baseline",
            priority_segment=(
                f"Primary segment within '{target_audience}' actively evaluating '{product}' "
                f"from {business_name} ({industry})."
            ),
            personas=[
                PersonaProfile(
                    persona="First-time buyer",
                    age_range="Varies by market",
                    profile_and_need=f"New to '{product}' and looking for clear, trustworthy guidance.",
                    barrier_or_motivation="Uncertain about value, fit, or getting started.",
                    message_direction="Explain clearly how the offer works with zero pressure.",
                    validation_status="HYPOTHESIS",
                ),
                PersonaProfile(
                    persona="Comparison shopper",
                    age_range="Varies by market",
                    profile_and_need=f"Comparing '{product}' across alternatives in {industry}.",
                    barrier_or_motivation="Needs transparent details without exaggerated promises.",
                    message_direction="Highlight verified strengths and honest expectations.",
                    validation_status="HYPOTHESIS",
                ),
            ],
            objections=[
                "Uncertainty about whether the offer fits their immediate need.",
                "Desire for transparent pricing, terms, and verifiable proof.",
                "Skepticism toward aggressive or guaranteed outcome claims.",
            ],
            messaging_guidelines=[
                "Lead with clarity, relevance, and realistic expectations.",
                "Focus on the concrete value of the user's stated offer.",
                "Avoid unsupported superlatives, fabricated proof, or guarantees.",
            ],
            retrieved_sources=retrieved_sources,
        )

    result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Customer Intelligence Agent for MarketMind AI. Synthesize customer "
            "personas, objections, and honest messaging guidelines strictly for the user's "
            "business, industry, offer, and target audience. Never assume a coding institute "
            "unless specified. Never make guaranteed-outcome claims. "
            "Use data_label='Unverified Baseline' for hypothesis personas."
        ),
        prompt=(
            f"Business: {business_name}\nIndustry: {industry}\n"
            f"Target audience: {target_audience}\nOffer: {product}{upstream_context}\n"
            "Synthesize relevant customer personas (marked HYPOTHESIS), objections, and messaging guidelines."
        ),
        schema=CustomerOutput,
        offline_builder=_offline_output,
        retrieved_context=retrieved_context,
    )
    output_dict = result.data.model_dump()
    # Always overwrite with authoritative server-side RAG provenance (never trust LLM-emitted sources).
    output_dict["retrieved_sources"] = [src.model_dump() for src in retrieved_sources]
    return output_dict
