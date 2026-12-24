"""Agent 4: Creative Content Agent (Day 1 dummy structured output)."""

from __future__ import annotations

from typing import Any

from app.models.schemas import ContentOutput, ContentVariant


def run_content_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Generate brand-aligned demo ad variants and 3 single-variable A/B pairs (DEMO DATA)."""
    brand_tone = str(state.get("brand_tone", "Clear, simple, encouraging, honest"))

    variants = [
        # Pair AB-01: changes CTA only (same headline, body_copy, persona, channel)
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
        # Pair AB-02: changes headline only (same body_copy, CTA, persona, channel)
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
        # Pair AB-03: changes headline only (same body_copy, CTA, persona, channel)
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

    output = ContentOutput(
        data_label="Sample Business Profile",
        brand_tone_applied=brand_tone,
        variants=variants,
        ab_test_rule_note=(
            "Sample Business Profile: Three single-variable A/B pairs (AB-01 CTA, AB-02 headline, AB-03 headline) "
            "each change one variable only with identical audience and offer."
        ),
    )
    return output.model_dump()
