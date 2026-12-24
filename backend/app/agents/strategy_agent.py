"""Agent 3: Marketing Strategy Agent (Day 1 dummy structured output)."""

from __future__ import annotations

from typing import Any

from app.models.schemas import ChannelSplitItem, StrategyOutput


def run_strategy_agent(state: dict[str, Any]) -> dict[str, Any]:
    """Recommend channel split, 30-day calendar, and feasibility risk check (DEMO DATA)."""
    total_budget = float(state.get("total_budget", 10000.0))
    duration_days = int(state.get("campaign_duration_days", 30))
    location = str(state.get("location", "Coimbatore, Tamil Nadu"))
    goal = str(state.get("campaign_goal", "200 registrations"))

    channel_split = [
        ChannelSplitItem(
            channel="Meta (Instagram & Facebook Local)",
            budget_inr=round(total_budget * 0.45, 2),
            share_pct=45.0,
            role="Awareness and beginner reassurance ads targeting Coimbatore students.",
        ),
        ChannelSplitItem(
            channel="Google Search (Local Intent)",
            budget_inr=round(total_budget * 0.35, 2),
            share_pct=35.0,
            role="Capture high-intent Python, Java, and Web Development searches.",
        ),
        ChannelSplitItem(
            channel="Campus Community & Consented Email",
            budget_inr=round(total_budget * 0.20, 2),
            share_pct=20.0,
            role="Low-cost organic/community amplification & consented follow-up.",
        ),
    ]

    calendar_phases = [
        {"days": "Days 1–7", "focus": "Awareness", "content": "Beginner and curiosity ads"},
        {
            "days": "Days 8–14",
            "focus": "Course interest",
            "content": "Python, Java and Web Development ads",
        },
        {"days": "Days 15–21", "focus": "Test", "content": "Single-variable A and B versions"},
        {
            "days": f"Days 22–{duration_days}",
            "focus": "Sign-ups",
            "content": "Free introductory session reminders",
        },
    ]

    max_cpc_for_200 = total_budget / 4000.0 if total_budget > 0 else 0.0
    feasibility_warning = (
        f"Feasibility check (M4 rule): Achieving 200 registrations at 5% landing-page CVR requires "
        f"~4,000 clicks (~1,33,334 impressions at 3% CTR). On ₹{total_budget:,.0f}, paid-only clicks "
        f"cap at ₹{max_cpc_for_200:.2f}/click. Supplement paid channels with campus/unpaid reach or adjust targets."
    )

    output = StrategyOutput(
        data_label="Sample Business Profile",
        positioning_statement=(
            f"Sample Business Profile: Position CodeUp Academy in {location} as an encouraging, structured starting "
            f"point for Python, Java, and Web Development to achieve '{goal}'."
        ),
        channel_split=channel_split,
        calendar_phases=calendar_phases,
        feasibility_warning=feasibility_warning,
    )
    return output.model_dump()
