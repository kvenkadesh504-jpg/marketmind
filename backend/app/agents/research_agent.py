"""Agent 1: Market Research Agent (Day 1 dummy structured output)."""

from __future__ import annotations

from typing import Any

from app.data.demo_data import CODEUP_COMPETITOR_BASELINES
from app.models.schemas import ResearchOutput


def run_research_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Produce structured Day 1 market & competitor research output (DEMO DATA)."""
    location = str(state.get("location", "Coimbatore, Tamil Nadu"))
    product = str(state.get("product_or_offer", "Python, Java and Web Development courses"))

    output = ResearchOutput(
        data_label="Sample Business Profile",
        summary=(
            f"Sample Business Profile: Baseline market research scope for {product} in {location}. "
            "Competitor records for GUVI, Scaler, and Great Learning are initialized as pre-audit "
            "placeholders pending live source citation checks."
        ),
        key_questions_to_validate=[
            "Which segment (college student, fresh graduate, coding beginner) has the strongest need?",
            "What are their primary goals and learning objections?",
            "Which local & regional search terms do Coimbatore learners use?",
            "What verifiable evidence supports each insight?",
            "Which competitor messages and introductory offers are most relevant?",
        ],
        candidate_search_terms=[
            "python course in coimbatore for beginners",
            "java training institute coimbatore",
            "web development workshop for college students coimbatore",
            "free coding demo class coimbatore",
        ],
        competitors=CODEUP_COMPETITOR_BASELINES,
        notes="Competitor audit not yet finalized; unavailable public attributes are explicitly marked 'not publicly stated'.",
    )
    return output.model_dump()
