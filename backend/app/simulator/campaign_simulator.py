"""Deterministic Day 1 campaign simulator clearly labeled SIMULATED DATA."""

from __future__ import annotations

from typing import Any

from app.models.schemas import SimulatedChannelRow


def simulate_campaign_performance(
    total_budget: float,
    duration_days: int,
    channel_split: list[dict[str, Any]],
    variants: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Simulate channel-level campaign performance within the proposed budget.
    All generated rows carry data_status='SIMULATED' and attributed_revenue=None.
    """
    reporting_period = f"Forecast Period (Day 1–{duration_days})"
    rows: list[SimulatedChannelRow] = []

    if not channel_split or total_budget <= 0:
        return []

    primary_variants = variants[:2] if len(variants) >= 2 else variants
    if not primary_variants:
        primary_variants = [{"ad_variant": "01-A"}]

    for idx, ch in enumerate(channel_split):
        channel_name = str(ch.get("channel", "Channel"))
        channel_budget = round(float(ch.get("budget_inr", 0.0)), 2)

        # Deterministic illustrative simulation scaled to budget without claiming real results
        cpc_estimate = 4.20 if "Search" in channel_name else 3.60 if "Meta" in channel_name else 1.50
        clicks = max(1, int(channel_budget / cpc_estimate)) if channel_budget > 0 else 0
        ctr = 0.032 if idx % 2 == 0 else 0.028
        impressions = int(clicks / ctr) if clicks > 0 else 0
        visitors = int(clicks * 0.92)
        leads = int(visitors * 0.075)
        registrations = int(visitors * 0.048)
        variant_code = str(primary_variants[idx % len(primary_variants)].get("ad_variant", "01-A"))

        rows.append(
            SimulatedChannelRow(
                channel=channel_name,
                ad_variant=variant_code,
                date=f"Day {duration_days}",
                impressions=impressions,
                clicks=clicks,
                landing_page_visitors=visitors,
                leads=leads,
                registrations=registrations,
                spend=channel_budget,
                attributed_revenue=None,  # ROAS stays unset until verified revenue data exists
                data_status="SIMULATED",
                reporting_period=reporting_period,
            )
        )

    return [row.model_dump() for row in rows]
