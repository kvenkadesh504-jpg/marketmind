"""Agent 1: Market Research Agent."""

from __future__ import annotations

from typing import Any

from app.data.demo_data import CODEUP_COMPETITOR_BASELINES
from app.models.schemas import ResearchOutput
from app.services.llm_gateway import get_llm_gateway


def run_research_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Produce structured market & competitor research output via centralized LLMGateway."""
    location = str(state.get("location", "Coimbatore, Tamil Nadu"))
    product = str(state.get("product_or_offer", "Python, Java and Web Development courses"))
    audience = str(state.get("target_audience", "College students and fresh graduates"))

    def _offline_output() -> ResearchOutput:
        return ResearchOutput(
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

    result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Market Research Agent for MarketMind AI. Analyze local EdTech demand and "
            "competitor positioning without fabricating public pricing, ratings, or guarantees. "
            "Keep data_label='Sample Business Profile'."
        ),
        prompt=(
            f"Business location: {location}\nOffer: {product}\nTarget audience: {audience}\n"
            "Evaluate baseline competitors (GUVI, Scaler, Great Learning), validation questions, "
            "and local search terms."
        ),
        schema=ResearchOutput,
        offline_builder=_offline_output,
    )
    return result.data.model_dump()
