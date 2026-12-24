"""Brand Guard validation component (rule-based governance check, NOT an AI agent)."""

from __future__ import annotations

import re
from typing import Any

from app.data.demo_data import CODEUP_APPROVED_CTAS
from app.models.schemas import BrandGuardCheckItem, BrandGuardDecision, BrandGuardOutput

PROHIBITED_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (
        re.compile(r"\b(100%|guaranteed?)\s+(job|placement|salary|package)\b", re.IGNORECASE),
        "Prohibited claim: unsupported job, placement, or salary guarantee.",
    ),
    (
        re.compile(r"\b(guaranteed?\s+certification|accredited\s+certificate)\b", re.IGNORECASE),
        "Prohibited claim: unsubstantiated certification claim.",
    ),
    (
        re.compile(r"\b(#1|best\s+in\s+india|world.?class|hurry|last\s+chance|limited\s+seats\s+only)\b", re.IGNORECASE),
        "Prohibited style: unsupported superlative or false urgency.",
    ),
]


def validate_content_with_brand_guard(
    content_output: dict[str, Any],
    approved_ctas: list[str] | None = None,
) -> dict[str, Any]:
    """Validate creative variants for accuracy, approved CTAs, tone, and prohibited claims."""
    allowed_ctas = set(approved_ctas or CODEUP_APPROVED_CTAS)
    variants = content_output.get("variants", [])
    checks: list[BrandGuardCheckItem] = []

    passed_count = 0
    review_count = 0
    rejected_count = 0

    for variant in variants:
        text_blob = f"{variant.get('headline', '')} {variant.get('body_copy', '')}".strip()
        cta = str(variant.get("cta", "")).strip()
        reasons: list[str] = []
        decision: BrandGuardDecision = "PASS"

        for pattern, reason in PROHIBITED_PATTERNS:
            if pattern.search(text_blob):
                decision = "REJECT"
                reasons.append(reason)

        if cta not in allowed_ctas:
            if decision != "REJECT":
                decision = "REVIEW"
            reasons.append(f"CTA '{cta}' is not in the approved M2 CTA list.")

        if "guided practical exercises" in text_blob.lower() and decision == "PASS":
            decision = "REVIEW"
            reasons.append("Contains assumption 'guided practical exercises' pending M1 confirmation.")

        if decision == "PASS":
            passed_count += 1
        elif decision == "REVIEW":
            review_count += 1
        else:
            rejected_count += 1

        checks.append(
            BrandGuardCheckItem(
                ad_variant=str(variant.get("ad_variant", "unknown")),
                decision=decision,
                reasons=reasons or ["Consistent with M2 brand voice, CTA, and approved claims."],
            )
        )

    overall: BrandGuardDecision = "PASS"
    if rejected_count > 0:
        overall = "REJECT"
    elif review_count > 0:
        overall = "REVIEW"

    return BrandGuardOutput(
        overall_status=overall,
        passed_count=passed_count,
        review_count=review_count,
        rejected_count=rejected_count,
        checks=checks,
    ).model_dump()
