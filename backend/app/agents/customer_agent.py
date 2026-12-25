"""Agent 2: Customer Intelligence Agent."""

from __future__ import annotations

from typing import Any

from app.data.demo_data import CODEUP_PERSONAS
from app.models.schemas import CustomerOutput, RetrievedSourceItem
from app.rag import format_retrieved_context, get_brand_knowledge_store
from app.services.llm_gateway import get_llm_gateway


def run_customer_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Synthesize customer personas and barriers via RAG + LLMGateway."""
    target_audience = str(state.get("target_audience", "College students and fresh graduates"))
    product = str(state.get("product_or_offer", "Python, Java and Web Development courses"))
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
        f"brand voice beginner learners prohibited claims for {target_audience}",
        top_k=3,
        categories=("brand_voice", "prohibited_claims"),
    )
    retrieved_context = format_retrieved_context(retrieval)
    retrieved_sources = [
        RetrievedSourceItem(**chunk.to_source_metadata()) for chunk in retrieval.results
    ]

    def _offline_output() -> CustomerOutput:
        return CustomerOutput(
            data_label="Sample Business Profile",
            priority_segment=(
                f"Sample Business Profile: College students (18–22) & fresh graduates (21–25) within '{target_audience}' "
                "seeking structured, beginner-friendly practical coding skills."
            ),
            personas=CODEUP_PERSONAS,
            objections=[
                "Limited project experience and uncertainty about where to begin.",
                "Programming concepts feeling intimidating or overly theoretical at first.",
                "Skepticism toward aggressive job/placement promises.",
            ],
            messaging_guidelines=[
                "Lead with beginner reassurance and step-by-step fundamentals.",
                "Highlight free introductory session as a zero-risk first step.",
                "Avoid shaming learners or making unsupported career guarantees.",
            ],
            retrieved_sources=retrieved_sources,
        )

    result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Customer Intelligence Agent for MarketMind AI. Synthesize learner personas, "
            "barriers, and encouraging messaging guidelines without job or salary guarantees. "
            "Keep data_label='Sample Business Profile'."
        ),
        prompt=(
            f"Target audience: {target_audience}\nOffer: {product}{upstream_context}\n"
            "Synthesize personas (College student, Fresh graduate, Coding beginner), objections, and messaging guidelines."
        ),
        schema=CustomerOutput,
        offline_builder=_offline_output,
        retrieved_context=retrieved_context,
    )
    output_dict = result.data.model_dump()
    # Always overwrite with authoritative server-side RAG provenance (never trust LLM-emitted sources).
    output_dict["retrieved_sources"] = [src.model_dump() for src in retrieved_sources]
    return output_dict
