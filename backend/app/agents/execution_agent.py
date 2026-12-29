"""Agent 5: Campaign Execution Agent (simulated execution & consented form rules)."""

from __future__ import annotations

from typing import Any

from app.models.schemas import CampaignExecutionOutput, SimulatedChannelRow
from app.simulator.campaign_simulator import (
    DEFAULT_SIMULATION_SEED,
    resolve_ab_variants_and_rates,
    simulate_campaign_performance,
)


def run_execution_agent(state: dict[str, Any]) -> dict[str, Any]:
    """
    Prepare sign-up form governance rules and execute simulated campaign preview.
    Never publishes real ads or sends real emails.
    """
    total_budget = float(state.get("total_budget", 0.0))
    duration_days = int(state.get("campaign_duration_days", 30))
    strategy_output = state.get("strategy_output") or {}
    content_output = state.get("content_output") or {}

    channel_split = strategy_output.get("channel_split", [])
    variants = content_output.get("variants", [])
    seed = int(state.get("simulation_seed") or DEFAULT_SIMULATION_SEED)
    _, assumed_rates = resolve_ab_variants_and_rates(variants)

    simulated_dicts = simulate_campaign_performance(
        total_budget=total_budget,
        duration_days=duration_days,
        channel_split=channel_split,
        variants=variants,
        seed=seed,
        assumed_conversion_rates=assumed_rates,
    )
    simulated_rows = [SimulatedChannelRow(**row) for row in simulated_dicts]
    rate_summary = ", ".join(f"{k}={v:.2%}" for k, v in assumed_rates.items())

    output = CampaignExecutionOutput(
        data_label="Forecast / Estimated Results",
        campaign_status="SIMULATED_COMPLETED",
        signup_form_rules={
            "required_fields": ["full_name", "email", "audience_segment", "offer_interest", "email_consent"],
            "optional_fields": ["city"],
            "auto_captured": ["utm_source"],
            "email_consent_default": False,
            "email_requires_consent": True,
            "deduplication_rule": "Count one registration per unique email address.",
            "real_personal_data_used": False,
            "simulation_disclosure_required": True,
        },
        simulated_rows=simulated_rows,
        assumed_conversion_rates=assumed_rates,
        simulation_seed=seed,
        notes=(
            "Forecast / Estimated Results: Day-by-day modeled campaign preview metrics only "
            f"(seed={seed}; equal 50/50 channel traffic split; assumed CVR: {rate_summary}). "
            "No live advertising spend occurred and no automated emails were sent."
        ),
    )
    return output.model_dump()
