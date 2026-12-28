"""Canonical brand guideline documents and chunker for RAG ingestion."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Literal

BrandCategory = Literal[
    "approved_claims",
    "prohibited_claims",
    "brand_voice",
    "approved_ctas",
    "campaign_restrictions",
]


@dataclass(frozen=True)
class BrandGuidelineDocument:
    doc_id: str
    title: str
    category: BrandCategory
    source: str
    section: str
    owner: str
    is_approved_claim: bool
    content: str


@dataclass(frozen=True)
class BrandGuidelineChunk:
    chunk_id: str
    doc_id: str
    chunk_index: int
    title: str
    category: BrandCategory
    source: str
    section: str
    owner: str
    is_approved_claim: bool
    text: str


GENERIC_GOVERNANCE_SOURCE = "MarketMind AI Governance Standards"

GENERIC_BRAND_GOVERNANCE_DOCUMENTS: tuple[BrandGuidelineDocument, ...] = (
    BrandGuidelineDocument(
        doc_id="gov-prohibited-claims-01",
        title="Prohibited Guarantees, Certifications & Superlative Claims",
        category="prohibited_claims",
        source=GENERIC_GOVERNANCE_SOURCE,
        section="Governance Standard 1: Claim Integrity",
        owner="Brand Guard Governance",
        is_approved_claim=False,
        content=(
            "Strictly prohibited claims for all businesses: Guaranteed jobs, placements, salaries, revenue, or outcomes. "
            "Certification or accreditation claims that cannot be substantiated. "
            "Invented testimonials, ratings, partnerships, outcomes, or discounts. "
            "Invented statistics, unsupported superlatives (#1, best in market, world-class), or false urgency (hurry, last chance)."
        ),
    ),
    BrandGuidelineDocument(
        doc_id="gov-brand-voice-01",
        title="Generic Brand Communication & Voice Standards",
        category="brand_voice",
        source=GENERIC_GOVERNANCE_SOURCE,
        section="Governance Standard 2: Brand Voice",
        owner="Brand Guard Governance",
        is_approved_claim=False,
        content=(
            "Default voice principles: clear, honest, helpful, respectful, and professional. "
            "Use plain customer-accessible language and short readable sentences. "
            "Avoid shaming language, misleading framing, or manipulative pressure tactics."
        ),
    ),
    BrandGuidelineDocument(
        doc_id="gov-approved-ctas-01",
        title="Generic Approved Call-to-Action (CTA) Allowlist",
        category="approved_ctas",
        source=GENERIC_GOVERNANCE_SOURCE,
        section="Governance Standard 3: Default CTAs",
        owner="Brand Guard Governance",
        is_approved_claim=True,
        content=(
            "Generic approved CTAs: Learn More, Get Started, Start Today, Enquire Now, "
            "Book a Demo, Sign Up, Register Now, Request Info, Contact Us."
        ),
    ),
    BrandGuidelineDocument(
        doc_id="gov-campaign-restrictions-01",
        title="Campaign Execution, Consent, A/B Testing & Reporting Standards",
        category="campaign_restrictions",
        source=GENERIC_GOVERNANCE_SOURCE,
        section="Governance Standard 4: Consent, Testing & Analytics",
        owner="Brand Guard Governance",
        is_approved_claim=False,
        content=(
            "Campaign restrictions: Count one conversion per unique email address. Email consent checkbox must be "
            "unchecked by default; email only people who consented and include opt-out. "
            "A/B testing changes one variable at a time (headline or CTA) with the same audience and offer; "
            "never declare a winner without sufficient data (minimum 30 conversions per variant). "
            "Keep forecast estimates separate from verified actual results; never imply simulated spend is real; "
            "calculate ROAS only when verified revenue data exists."
        ),
    ),
)

# Isolated sample/test fixture only — NOT ingested by default in BrandKnowledgeStore.
CODEUP_BRAND_DOCUMENTS: tuple[BrandGuidelineDocument, ...] = (
    BrandGuidelineDocument(
        doc_id="bg-approved-claims-01",
        title="Approved Product & Course Claims",
        category="approved_claims",
        source="Day 1 Marketing Team Handoff.pdf",
        section="Section 4: Brand guide and claims (M2)",
        owner="M2 Content and creative",
        is_approved_claim=True,
        content=(
            "Approved claims for CodeUp Academy: Beginner-friendly courses. "
            "Python, Java and Web Development learning paths. Free introductory session. "
            "Guided practical exercises (assumption; M1 to confirm)."
        ),
    ),
    BrandGuidelineDocument(
        doc_id="bg-prohibited-claims-01",
        title="Prohibited Career, Salary, Certification & Superlative Claims",
        category="prohibited_claims",
        source="Day 1 Marketing Team Handoff.pdf",
        section="Section 4: Brand guide and claims (M2)",
        owner="M2 Content and creative",
        is_approved_claim=False,
        content=(
            "Strictly prohibited claims: Guaranteed jobs, placements or salaries. "
            "Certification claims that cannot be substantiated. "
            "Invented testimonials, ratings, partnerships, outcomes or discounts. "
            "Invented statistics, unsupported superlatives (#1, best in India, world-class), or false urgency (hurry, last chance)."
        ),
    ),
    BrandGuidelineDocument(
        doc_id="bg-brand-voice-01",
        title="Brand Personality & Voice Guidelines",
        category="brand_voice",
        source="Day 1 Marketing Team Handoff.pdf",
        section="Section 4: Brand guide and claims (M2)",
        owner="M2 Content and creative",
        is_approved_claim=False,
        content=(
            "Personality: friendly, educational, motivating, professional. "
            "Voice: clear, simple, encouraging, honest. Use short sentences, explain technical terms, "
            "never shame learners, and use simple beginner-accessible language."
        ),
    ),
    BrandGuidelineDocument(
        doc_id="bg-approved-ctas-01",
        title="Approved Call-to-Action (CTA) Allowlist",
        category="approved_ctas",
        source="Day 1 Marketing Team Handoff.pdf",
        section="Section 2 & Section 4: Approved CTAs",
        owner="M1 / M2",
        is_approved_claim=True,
        content=(
            "Primary CTA: Register for a Free Introductory Session. "
            "Approved CTAs: Register for a Free Introductory Session, Explore Courses, Explore Java, "
            "Explore Web Development, Learn More, Start Learning, Get Started, Start Today, Enquire Now."
        ),
    ),
    BrandGuidelineDocument(
        doc_id="bg-campaign-restrictions-01",
        title="Campaign Execution, Consent, A/B Testing & Reporting Restrictions",
        category="campaign_restrictions",
        source="Day 1 Marketing Team Handoff.pdf",
        section="Sections 5, 6 & 7: Testing, Consent & KPI Rules",
        owner="M2 / M3 / M4",
        is_approved_claim=False,
        content=(
            "Campaign restrictions: Count one registration per email address. Email consent checkbox must be "
            "unchecked by default; email only people who consented and include opt-out. "
            "A/B testing changes one variable at a time (headline or CTA) with the same audience and offer; "
            "never declare a winner without sufficient data. Keep forecast estimates separate from verified actual results; "
            "never imply simulated spend is real; calculate ROAS only when verified revenue data exists."
        ),
    ),
)


def chunk_brand_documents(
    documents: tuple[BrandGuidelineDocument, ...] | list[BrandGuidelineDocument],
    *,
    max_chars: int = 240,
    overlap: int = 40,
) -> list[BrandGuidelineChunk]:
    """Deterministically split brand guideline documents into overlapping text chunks with metadata."""
    if max_chars <= 0:
        raise ValueError("max_chars must be positive.")
    if overlap < 0 or overlap >= max_chars:
        raise ValueError("overlap must be >= 0 and < max_chars.")

    chunks: list[BrandGuidelineChunk] = []
    for doc in documents:
        text = " ".join(doc.content.split()).strip()
        if not text:
            continue

        if len(text) <= max_chars:
            chunks.append(
                BrandGuidelineChunk(
                    chunk_id=f"{doc.doc_id}#chunk-0",
                    doc_id=doc.doc_id,
                    chunk_index=0,
                    title=doc.title,
                    category=doc.category,
                    source=doc.source,
                    section=doc.section,
                    owner=doc.owner,
                    is_approved_claim=doc.is_approved_claim,
                    text=text,
                )
            )
            continue

        start = 0
        chunk_idx = 0
        while start < len(text):
            end = min(len(text), start + max_chars)
            if end < len(text):
                split_at = text.rfind(" ", start + max_chars // 2, end)
                if split_at > start:
                    end = split_at
            piece = text[start:end].strip()
            if piece:
                chunks.append(
                    BrandGuidelineChunk(
                        chunk_id=f"{doc.doc_id}#chunk-{chunk_idx}",
                        doc_id=doc.doc_id,
                        chunk_index=chunk_idx,
                        title=doc.title,
                        category=doc.category,
                        source=doc.source,
                        section=doc.section,
                        owner=doc.owner,
                        is_approved_claim=doc.is_approved_claim,
                        text=piece,
                    )
                )
                chunk_idx += 1
            if end >= len(text):
                break
            start = max(end - overlap, start + 1)

    return chunks
