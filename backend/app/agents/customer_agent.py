"""Agent 2: Customer Intelligence Agent (Day 1 dummy structured output)."""

from __future__ import annotations

from typing import Any

from app.data.demo_data import CODEUP_PERSONAS
from app.models.schemas import CustomerOutput


def run_customer_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Synthesize customer personas and barriers from shared state & M1 hypotheses (DEMO DATA)."""
    target_audience = str(state.get("target_audience", "College students and fresh graduates"))

    output = CustomerOutput(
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
    )
    return output.model_dump()
