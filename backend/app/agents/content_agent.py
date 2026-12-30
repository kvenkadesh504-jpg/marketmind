"""Agent 4: Creative Content Agent."""

from __future__ import annotations

from typing import Any

from app.models.schemas import ContentOutput, ContentVariant, RetrievedSourceItem
from app.rag import format_retrieved_context, get_brand_knowledge_store
from app.services.llm_gateway import get_llm_gateway


def run_content_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Generate brand-aligned ad variants and 3 single-variable A/B pairs via RAG + LLMGateway."""
    brand_tone = str(state.get("brand_tone", "Clear, simple, encouraging, honest"))
    business_name = str(state.get("business_name") or "").strip()
    target_audience = str(state.get("target_audience") or "").strip()
    location = str(state.get("location") or "").strip()
    product = str(state.get("product_or_offer") or "core product or offer").strip()
    customer_output = state.get("customer_output") or {}
    strategy_output = state.get("strategy_output") or {}
    persona_names = [
        str(p.get("persona"))
        for p in (customer_output.get("personas") or state.get("personas") or [])
        if isinstance(p, dict) and p.get("persona")
    ]
    messaging_guidelines = [str(g) for g in (customer_output.get("messaging_guidelines") or [])][:5]
    positioning = str(strategy_output.get("positioning_statement") or "").strip()
    channels = [
        str(ch.get("channel"))
        for ch in (strategy_output.get("channel_split") or [])
        if isinstance(ch, dict) and ch.get("channel")
    ]
    custom_notes = str(state.get("custom_brand_notes") or "").strip()
    upstream_context = ""
    if persona_names or messaging_guidelines or positioning or channels or custom_notes:
        upstream_context = (
            f"\nTarget Personas: {', '.join(persona_names) or 'N/A'}"
            f"\nMessaging Guidelines: {'; '.join(messaging_guidelines) or 'N/A'}"
            f"\nPositioning: {positioning or 'N/A'}"
            f"\nPlanned Channels: {', '.join(channels) or 'N/A'}"
            f"\nBusiness Brand Notes: {custom_notes or 'None'}"
        )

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
        offer_label = product or "your core offer"
        business_label = business_name or "our team"
        audience_label = target_audience or "prospective customers"
        location_label = f" in {location}" if location else ""
        variants = [
            ContentVariant(
                ad_id="01",
                ad_variant="01-A",
                angle=f"{offer_label} benefit",
                target_persona=audience_label,
                channel="Meta (Instagram & Facebook Local)",
                headline=f"{offer_label} for {audience_label}",
                body_copy=(
                    f"Built for {audience_label}{location_label} — compare options, pricing, and "
                    f"practical features for {offer_label} from {business_label}."
                ),
                cta="Learn More",
                ab_pair_id="AB-01",
                changed_variable="cta",
            ),
            ContentVariant(
                ad_id="01",
                ad_variant="01-B",
                angle=f"{offer_label} benefit",
                target_persona=audience_label,
                channel="Meta (Instagram & Facebook Local)",
                headline=f"{offer_label} for {audience_label}",
                body_copy=(
                    f"Built for {audience_label}{location_label} — compare options, pricing, and "
                    f"practical features for {offer_label} from {business_label}."
                ),
                cta="Get Started",
                ab_pair_id="AB-01",
                changed_variable="cta",
            ),
            ContentVariant(
                ad_id="05",
                ad_variant="05-A",
                angle=f"{offer_label} local search intent",
                target_persona=audience_label,
                channel="Google Search (Local Intent)",
                headline=f"{offer_label}{location_label} — {business_label}",
                body_copy=(
                    f"Searching for {offer_label}{location_label}? Request clear specs, availability, "
                    f"and transparent pricing directly from {business_label}."
                ),
                cta="Enquire Now",
                ab_pair_id="AB-02",
                changed_variable="headline",
            ),
            ContentVariant(
                ad_id="05",
                ad_variant="05-B",
                angle=f"{offer_label} local search intent",
                target_persona=audience_label,
                channel="Google Search (Local Intent)",
                headline=f"Compare {offer_label} With {business_label}",
                body_copy=(
                    f"Searching for {offer_label}{location_label}? Request clear specs, availability, "
                    f"and transparent pricing directly from {business_label}."
                ),
                cta="Enquire Now",
                ab_pair_id="AB-02",
                changed_variable="headline",
            ),
            ContentVariant(
                ad_id="09",
                ad_variant="09-A",
                angle="Community & consented email",
                target_persona=audience_label,
                channel="Organic Community & Consented Email",
                headline=f"Get Started With {offer_label}",
                body_copy=(
                    f"Looking for straightforward information on {offer_label}? "
                    f"Reach out to {business_label} when you are ready."
                ),
                cta="Start Today",
                ab_pair_id="AB-03",
                changed_variable="headline",
            ),
            ContentVariant(
                ad_id="09",
                ad_variant="09-B",
                angle="Community & consented email",
                target_persona=audience_label,
                channel="Organic Community & Consented Email",
                headline=f"Learn What {business_label} Offers",
                body_copy=(
                    f"Looking for straightforward information on {offer_label}? "
                    f"Reach out to {business_label} when you are ready."
                ),
                cta="Start Today",
                ab_pair_id="AB-03",
                changed_variable="headline",
            ),
        ]

        return ContentOutput(
            data_label="Unverified Baseline",
            brand_tone_applied=brand_tone,
            variants=variants,
            ab_test_rule_note=(
                "Three single-variable A/B pairs (AB-01 CTA, AB-02 headline, AB-03 headline) "
                "each change one variable only with identical audience, channel, and offer."
            ),
            retrieved_sources=retrieved_sources,
        )

    result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Creative Content Agent for MarketMind AI. Generate at least 3 single-variable "
            "A/B pairs tailored to the user's business offer, target personas, planned channels, and brand tone, "
            "using only approved CTAs and substantiated claims (no job, salary, or placement guarantees). "
            "Use data_label='Unverified Baseline' for draft generated copy pending human approval."
        ),
        prompt=f"Brand tone: {brand_tone}\nOffer: {product}{upstream_context}",
        schema=ContentOutput,
        offline_builder=_offline_output,
        retrieved_context=retrieved_context,
    )
    output_dict = result.data.model_dump()
    # Always overwrite with authoritative server-side RAG provenance (never trust LLM-emitted sources).
    output_dict["retrieved_sources"] = [src.model_dump() for src in retrieved_sources]
    return output_dict
