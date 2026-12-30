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
            r"\b(cures?|heals?)\b.*\b(permanently|completely|100%|disease|diabetes|cancer|illness)\b"
            r"|\b(miracle\s+cure|guaranteed?\s+cure|cures?\s+(?:diabetes|cancer|illness|disease))\b",
            re.IGNORECASE,
        ),
        "Prohibited claim: unverified medical cure or permanent healing guarantee.",
    ),
    (
        re.compile(
            r"\b(guarantee\s+(?:you\s+)?a\s+job|"
            r"(?:100%|guaranteed?|assured)\s+(?:job|jobs|placement|placements|income|salary|salaries|package|career|earnings|revenue|roi)|"
            r"(?:job|placement|income|salary)\s+guarantee(?:d)?)\b",
            re.IGNORECASE,
        ),
        "Prohibited claim: unsupported job, placement, or income guarantee.",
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

FACTUAL_OR_PROMOTIONAL_PATTERNS: tuple[tuple[re.Pattern[str], str], ...] = (
    (
        re.compile(
            r"\b(unmatched|guaranteed?|proven|certified|clinically|scientifically|medically|lifetime|superior)\s+"
            r"(durability|quality|reliability|performance|results|effective|safe|approved|tested)\b"
            r"|\b(clinically\s+proven|scientifically\s+proven|medically\s+approved|100%\s+(?:safe|effective|organic|natural|reliable))\b",
            re.IGNORECASE,
        ),
        "Unapproved factual/promotional claim: quality, clinical, or performance assertion not in approved_claims.",
    ),
    (
        re.compile(
            r"\b(longest.?lasting|top.?rated|award.?winning|zero.?defect|money.?back|lowest\s+price|fastest|secret\s+proprietary)\b",
            re.IGNORECASE,
        ),
        "Unapproved promotional claim: superlative or offer assertion not in approved_claims.",
    ),
    (
        re.compile(
            r"\b\d+(?:\.\d+)?%\s*(?:faster|higher|more|less|better|reduction|accuracy|uptime|satisfaction)\b"
            r"|\b\d+x\s+(?:faster|more|better|roi|growth)\b",
            re.IGNORECASE,
        ),
        "Unapproved factual claim: numeric performance metric not in approved_claims.",
    ),
)


def _matches_approved_claims(normalized_text: str, approved_claims: list[str] | None) -> bool:
    if not approved_claims:
        return False
    return any(
        len(str(claim).strip()) >= 4 and str(claim).strip().lower() in normalized_text
        for claim in approved_claims
    )


def evaluate_claim_safety(
    text: str,
    *,
    retrieved_chunks: list[dict[str, Any]] | None = None,
    prohibited_claims: list[str] | None = None,
    approved_claims: list[str] | None = None,
) -> tuple[BrandGuardDecision, list[str]]:
    """
    Deterministically evaluate marketing copy across any industry.
    - REJECT: cure claims, job/income guarantees, prohibited patterns, or user prohibited_claims.
    - REVIEW: factual or promotional claims not backed by approved_claims.
    - PASS: no risk pattern found (or factual/promotional claim backed by approved_claims).
    Retrieval similarity NEVER overrides REJECT or approves unapproved claims.
    """
    del retrieved_chunks  # Similarity never auto-approves unapproved or prohibited claims.
    reasons: list[str] = []
    decision: BrandGuardDecision = "PASS"
    normalized = text.lower()

    for pattern, reason in PROHIBITED_PATTERNS:
        match = pattern.search(text)
        if match:
            decision = "REJECT"
            reasons.append(
                f"{reason} Flagged phrase: '{match.group(0)}' — remove this claim before resubmitting."
            )

    if prohibited_claims:
        for claim in prohibited_claims:
            cleaned = str(claim).strip()
            if len(cleaned) >= 4 and cleaned.lower() in normalized:
                decision = "REJECT"
                reasons.append(f"Prohibited claim matched brief restriction: '{cleaned}'.")

    has_approved_backing = _matches_approved_claims(normalized, approved_claims)
    for pattern, reason in FACTUAL_OR_PROMOTIONAL_PATTERNS:
        match = pattern.search(text)
        if match and not has_approved_backing:
            if decision != "REJECT":
                decision = "REVIEW"
            reasons.append(
                f"{reason} Flagged phrase: '{match.group(0)}' — replace with factual product benefits "
                "or add verified evidence to Approved Claims."
            )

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
                reasons=reasons or ["Compliant with brand voice, approved CTAs, and claim rules."],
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
