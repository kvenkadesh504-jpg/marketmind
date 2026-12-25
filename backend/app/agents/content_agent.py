"""Agent 4: Creative Content Agent."""

from __future__ import annotations

from typing import Any

from app.models.schemas import ContentOutput, ContentVariant, RetrievedSourceItem
from app.rag import format_retrieved_context, get_brand_knowledge_store
from app.services.llm_gateway import get_llm_gateway


def run_content_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Generate brand-aligned ad variants and 3 single-variable A/B pairs via RAG + LLMGateway."""
    brand_tone = str(state.get("brand_tone", "Clear, simple, encouraging, honest"))
    product = str(state.get("product_or_offer", "Python, Java and Web Development courses"))

    retrieval = get_brand_knowledge_store().retrieve(
        f"approved claims prohibited claims brand voice CTAs for {product}",
        top_k=5,
        categories=("approved_claims", "prohibited_claims", "brand_voice", "approved_ctas"),
    )
    retrieved_context = format_retrieved_context(retrieval)
    retrieved_sources = [
        RetrievedSourceItem(**chunk.to_source_metadata()) for chunk in retrieval.results
    ]

    def _offline_output() -> ContentOutput:
        variants = [
            ContentVariant(
                ad_id="01",
                ad_variant="01-A",
                angle="Python beginner",
                target_persona="Coding beginner",
                channel="Meta (Instagram & Facebook Local)",
                headline="Start Python From Scratch",
                body_copy="Want to learn coding? Start your journey with Python basics.",
                cta="Explore Courses",
                ab_pair_id="AB-01",
                changed_variable="cta",
            ),
            ContentVariant(
                ad_id="01",
                ad_variant="01-B",
                angle="Python beginner",
                target_persona="Coding beginner",
                channel="Meta (Instagram & Facebook Local)",
                headline="Start Python From Scratch",
                body_copy="Want to learn coding? Start your journey with Python basics.",
                cta="Register for a Free Introductory Session",
                ab_pair_id="AB-01",
                changed_variable="cta",
            ),
            ContentVariant(
                ad_id="05",
                ad_variant="05-A",
                angle="Java basics",
                target_persona="Fresh graduate",
                channel="Google Search (Local Intent)",
                headline="Learn Java Step by Step",
                body_copy="Java feels difficult at first? Learn the fundamentals step by step.",
                cta="Explore Java",
                ab_pair_id="AB-02",
                changed_variable="headline",
            ),
            ContentVariant(
                ad_id="05",
                ad_variant="05-B",
                angle="Java basics",
                target_persona="Fresh graduate",
                channel="Google Search (Local Intent)",
                headline="Build Strong Java Foundations",
                body_copy="Java feels difficult at first? Learn the fundamentals step by step.",
                cta="Explore Java",
                ab_pair_id="AB-02",
                changed_variable="headline",
            ),
            ContentVariant(
                ad_id="09",
                ad_variant="09-A",
                angle="Beginner reassurance",
                target_persona="College student",
                channel="Campus Community & Consented Email",
                headline="Start Coding One Step at a Time",
                body_copy="New to programming? Begin with the fundamentals—one concept at a time.",
                cta="Start Today",
                ab_pair_id="AB-03",
                changed_variable="headline",
            ),
            ContentVariant(
                ad_id="09",
                ad_variant="09-B",
                angle="Beginner reassurance",
                target_persona="College student",
                channel="Campus Community & Consented Email",
                headline="Build Your First Coding Project",
                body_copy="New to programming? Begin with the fundamentals—one concept at a time.",
                cta="Start Today",
                ab_pair_id="AB-03",
                changed_variable="headline",
            ),
        ]

        return ContentOutput(
            data_label="Sample Business Profile",
            brand_tone_applied=brand_tone,
            variants=variants,
            ab_test_rule_note=(
                "Sample Business Profile: Three single-variable A/B pairs (AB-01 CTA, AB-02 headline, AB-03 headline) "
                "each change one variable only with identical audience and offer."
            ),
            retrieved_sources=retrieved_sources,
        )

    result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Creative Content Agent for MarketMind AI. Generate at least 3 single-variable "
            "A/B pairs using only approved CTAs and beginner-friendly claims (no job/salary/placement guarantees). "
            "Keep data_label='Sample Business Profile'."
        ),
        prompt=f"Brand tone: {brand_tone}\nOffer: {product}",
        schema=ContentOutput,
        offline_builder=_offline_output,
        retrieved_context=retrieved_context,
    )
    output_dict = result.data.model_dump()
    # Always overwrite with authoritative server-side RAG provenance (never trust LLM-emitted sources).
    output_dict["retrieved_sources"] = [src.model_dump() for src in retrieved_sources]
    return output_dict
