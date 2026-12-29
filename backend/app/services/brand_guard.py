"""Brand Guard validation component (rule-based governance check, NOT an AI agent)."""

from __future__ import annotations

import re
from typing import Any

from app.models.schemas import BrandGuardCheckItem, BrandGuardDecision, BrandGuardOutput

DEFAULT_APPROVED_CTAS: tuple[str, ...] = (
    "Learn More",
    "Get Started",
    "Start Today",
    "Enquire Now",
    "Book a Demo",
    "Sign Up",
    "Register Now",
    "Request Info",
    "Contact Us",
    "Shop Now",
    "Explore Collection",
    "Order Now",
    "View Plans",
)

PROHIBITED_PATTERNS: list[tuple[re.Pattern[str], str]] = [
    (
        re.compile(
            r"\b(100%|guaranteed?|assured)\s+(job|jobs|placement|placements|salary|salaries|package|career)\b",
            re.IGNORECASE,
        ),
        "Prohibited claim: unsupported job, placement, or salary guarantee.",
    ),
    (
        re.compile(r"\b(job|placement|salary)\s+guarantee(d)?\b", re.IGNORECASE),
        "Prohibited claim: unsupported job, placement, or salary guarantee.",
    ),
    (
        re.compile(r"\bget\s+placed\s+in\s+\d+\s*(days?|weeks?|months?)\b", re.IGNORECASE),
        "Prohibited claim: unsupported placement timeline guarantee.",
    ),
    (
        re.compile(r"\b(average\s+salary|highest\s+package|ctc|lpa)\b", re.IGNORECASE),
        "Prohibited claim: unsupported salary or package figure.",
    ),
    (
        re.compile(
            r"\b(guaranteed?\s+certification|accredited\s+certificate|industry\s+certified|official\s+(google|microsoft|meta|aws)\s+partner)\b",
            re.IGNORECASE,
        ),
        "Prohibited claim: unsubstantiated certification or partnership claim.",
    ),
    (
        re.compile(
            r"\b(\d{1,2}%\s*off|flat\s+discount|limited\s+time\s+discount|special\s+discount)\b",
            re.IGNORECASE,
        ),
        "Prohibited claim: invented or unapproved discount offer.",
    ),
    (
        re.compile(r"\b([345]\.\d\s*/\s*5\s*(stars?|rating)?|rated\s+#?1)\b", re.IGNORECASE),
        "Prohibited claim: unverified rating or testimonial statistic.",
    ),
    (
        re.compile(
            r"\b(#1|best\s+in\s+india|world.?class|hurry|last\s+chance|limited\s+seats\s+only)\b",
            re.IGNORECASE,
        ),
        "Prohibited style: unsupported superlative or false urgency.",
    ),
]

UNSUPPORTED_QUALITY_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (
        re.compile(
            r"\b(unmatched|guaranteed?|proven|certified|lifetime|superior)\s+(durability|quality|reliability|performance)\b",
            re.IGNORECASE,
        ),
        "Unsupported claim: unverified durability, quality, or reliability assertion.",
    ),
    (
        re.compile(
            r"\b(longest.?lasting|100%\s+reliable|top.?rated|award.?winning|zero.?defect)\b",
            re.IGNORECASE,
        ),
        "Unsupported claim: unverified quality or performance superlative.",
    ),
)

APPROVED_CLAIM_KEYWORDS: tuple[str, ...] = (
    "beginner-friendly",
    "python",
    "java",
    "web development",
    "free introductory session",
    "fundamentals",
    "practical technical skills",
    "coding project",
)


def evaluate_claim_safety(
    text: str,
    *,
    retrieved_chunks: list[dict[str, Any]] | None = None,
    prohibited_claims: list[str] | None = None,
    approved_claims: list[str] | None = None,
) -> tuple[BrandGuardDecision, list[str]]:
    """
    Deterministically evaluate a marketing text claim.
    Retrieval similarity NEVER marks an unsupported or prohibited claim as approved.
    """
    reasons: list[str] = []
    decision: BrandGuardDecision = "PASS"
    normalized = text.lower()

    for pattern, reason in PROHIBITED_PATTERNS:
        if pattern.search(text):
            decision = "REJECT"
            reasons.append(reason)

    # Dynamic user-supplied prohibited claims (safe substring check).
    if prohibited_claims:
        for claim in prohibited_claims:
            cleaned = str(claim).strip()
            if len(cleaned) >= 4 and cleaned.lower() in normalized:
                decision = "REJECT"
                reasons.append(f"Prohibited claim matched brief restriction: '{cleaned}'.")

    for pattern, reason in UNSUPPORTED_QUALITY_PATTERNS:
        if pattern.search(text):
            has_explicit_evidence = bool(
                approved_claims
                and any(
                    len(str(ac).strip()) >= 4 and str(ac).strip().lower() in normalized
                    for ac in approved_claims
                )
            )
            if not has_explicit_evidence:
                if decision != "REJECT":
                    decision = "REVIEW"
                reasons.append(reason)

    if "guided practical exercises" in normalized and decision == "PASS":
        decision = "REVIEW"
        reasons.append(
            "Unsupported claim: 'guided practical exercises' assumption pending confirmation."
        )

    # Even if RAG retrieved chunks with high similarity, prohibit treating prohibited/unapproved chunks as approval.
    if decision == "PASS" and retrieved_chunks is not None:
        user_approved = [
            str(ac).strip().lower()
            for ac in (approved_claims or [])
            if len(str(ac).strip()) >= 4
        ]
        has_approved_grounding = any(kw in normalized for kw in APPROVED_CLAIM_KEYWORDS) or any(
            ac in normalized for ac in user_approved
        )
        if not has_approved_grounding:
            decision = "REVIEW"
            reasons.append("Unsupported claim: claim is not backed by approved claim rules.")

    return decision, reasons


def validate_ab_pair_integrity(variants: list[dict[str, Any]]) -> dict[str, list[str]]:
    """Verify A/B test pairs contain both variants and change only the declared single variable."""
    pairs: dict[str, list[dict[str, Any]]] = {}
    for variant in variants:
        pair_id = str(variant.get("ab_pair_id") or "").strip()
        if pair_id:
            pairs.setdefault(pair_id, []).append(variant)

    issues_by_variant: dict[str, list[str]] = {}
    for pair_id, members in pairs.items():
        if len(members) != 2:
            for member in members:
                vid = str(member.get("ad_variant", "unknown"))
                issues_by_variant.setdefault(vid, []).append(
                    f"A/B pair '{pair_id}' is incomplete (expected 2 variants, found {len(members)})."
                )
            continue

        left, right = members[0], members[1]
        declared_left = str(left.get("changed_variable", "")).strip().lower()
        declared_right = str(right.get("changed_variable", "")).strip().lower()
        declared = declared_left or declared_right

        changed_fields: list[str] = []
        for field in ("headline", "body_copy", "cta", "channel", "target_persona"):
            if str(left.get(field, "")).strip() != str(right.get(field, "")).strip():
                changed_fields.append(field)

        pair_issues: list[str] = []
        if declared_left != declared_right:
            pair_issues.append(
                f"A/B pair '{pair_id}' declares inconsistent changed_variable values "
                f"('{declared_left}' vs '{declared_right}')."
            )
        elif len(changed_fields) != 1:
            pair_issues.append(
                f"A/B pair '{pair_id}' violates single-variable rule "
                f"(changed fields: {changed_fields or 'none'})."
            )
        elif declared and changed_fields[0] != declared:
            pair_issues.append(
                f"A/B pair '{pair_id}' declares changed_variable='{declared}' "
                f"but actually changed '{changed_fields[0]}'."
            )

        if pair_issues:
            for member in members:
                vid = str(member.get("ad_variant", "unknown"))
                issues_by_variant.setdefault(vid, []).extend(pair_issues)

    return issues_by_variant


def validate_content_with_brand_guard(
    content_output: dict[str, Any],
    approved_ctas: list[str] | None = None,
    *,
    retrieved_chunks: list[dict[str, Any]] | None = None,
    prohibited_claims: list[str] | None = None,
    approved_claims: list[str] | None = None,
) -> dict[str, Any]:
    """Validate creative variants for accuracy, approved CTAs, tone, A/B integrity, and prohibited claims."""
    allowed_ctas = set(approved_ctas) if approved_ctas else set(DEFAULT_APPROVED_CTAS)
    variants = content_output.get("variants", [])
    checks: list[BrandGuardCheckItem] = []

    if not variants:
        return BrandGuardOutput(
            overall_status="REVIEW",
            passed_count=0,
            review_count=1,
            rejected_count=0,
            checks=[
                BrandGuardCheckItem(
                    ad_variant="MISSING",
                    decision="REVIEW",
                    reasons=["No creative variants generated for validation."],
                )
            ],
        ).model_dump()

    effective_chunks = (
        retrieved_chunks
        if retrieved_chunks is not None
        else content_output.get("retrieved_sources")
    )
    ab_issues = validate_ab_pair_integrity(variants)

    passed_count = 0
    review_count = 0
    rejected_count = 0

    for variant in variants:
        ad_variant = str(variant.get("ad_variant", "unknown"))
        text_blob = f"{variant.get('headline', '')} {variant.get('body_copy', '')}".strip()
        cta = str(variant.get("cta", "")).strip()
        decision, reasons = evaluate_claim_safety(
            text_blob,
            retrieved_chunks=effective_chunks,
            prohibited_claims=prohibited_claims,
            approved_claims=approved_claims,
        )

        if cta not in allowed_ctas:
            if decision != "REJECT":
                decision = "REVIEW"
            reasons.append(f"Unapproved CTA: '{cta}' is not in the approved CTA allowlist.")

        for ab_reason in ab_issues.get(ad_variant, []):
            if decision != "REJECT":
                decision = "REVIEW"
            reasons.append(f"A/B integrity: {ab_reason}")

        if decision == "PASS":
            passed_count += 1
        elif decision == "REVIEW":
            review_count += 1
        else:
            rejected_count += 1

        checks.append(
            BrandGuardCheckItem(
                ad_variant=ad_variant,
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
