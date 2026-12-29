"""Deterministic seeded day-by-day campaign simulator clearly labeled SIMULATED."""

from __future__ import annotations

import random
from typing import Any

from app.models.schemas import SimulatedChannelRow

DEFAULT_SIMULATION_SEED = 42
DEFAULT_VARIANT_A_CVR = 0.048
DEFAULT_VARIANT_B_CVR = 0.056


def resolve_ab_variants_and_rates(
    variants: list[dict[str, Any]],
    assumed_conversion_rates: dict[str, float] | None = None,
) -> tuple[list[tuple[str, float]], dict[str, float]]:
    """Resolve the A/B variant pair and each variant's assumed conversion rate."""
    if len(variants) >= 2:
        variant_a = str(variants[0].get("ad_variant") or "01-A")
        variant_b = str(variants[1].get("ad_variant") or "01-B")
        if variant_b == variant_a:
            variant_b = f"{variant_a}-B"
    elif len(variants) == 1:
        variant_a = str(variants[0].get("ad_variant") or "01-A")
        variant_b = "01-B" if variant_a != "01-B" else "01-A"
    else:
        variant_a, variant_b = "01-A", "01-B"

    rates_override = assumed_conversion_rates or {}
    rate_a = float(rates_override.get(variant_a, DEFAULT_VARIANT_A_CVR))
    rate_b = float(rates_override.get(variant_b, DEFAULT_VARIANT_B_CVR))
    return [(variant_a, rate_a), (variant_b, rate_b)], {variant_a: rate_a, variant_b: rate_b}


def simulate_campaign_performance(
    total_budget: float,
    duration_days: int,
    channel_split: list[dict[str, Any]],
    variants: list[dict[str, Any]],
    *,
    seed: int = DEFAULT_SIMULATION_SEED,
    assumed_conversion_rates: dict[str, float] | None = None,
) -> list[dict[str, Any]]:
    """
    Simulate day-by-day channel performance with seeded random variation.
    Splits every channel's daily traffic equally between variants A and B.
    All generated rows carry data_status='SIMULATED' and attributed_revenue=None.
    """
    if not channel_split or total_budget <= 0 or duration_days <= 0:
        return []

    reporting_period = f"Forecast Period (Day 1–{duration_days})"
    variant_pairs, _ = resolve_ab_variants_and_rates(
        variants,
        assumed_conversion_rates=assumed_conversion_rates,
    )
    rng = random.Random(seed)
    rows: list[SimulatedChannelRow] = []

    for day in range(1, duration_days + 1):
        for idx, ch in enumerate(channel_split):
            channel_name = str(ch.get("channel", "Channel"))
            channel_budget = float(ch.get("budget_inr", 0.0))
            if channel_budget <= 0:
                continue

            daily_channel_budget = channel_budget / duration_days
            # Split every channel's daily budget and traffic equally (50/50) between A and B.
            variant_daily_budget = round(daily_channel_budget / 2.0, 2)
            cpc_estimate = (
                4.20 if "Search" in channel_name else 3.60 if "Meta" in channel_name else 1.50
            )
            ctr_base = 0.032 if idx % 2 == 0 else 0.028

            traffic_factor = rng.uniform(0.88, 1.12)
            daily_clicks_per_variant = (
                max(1, int(round((variant_daily_budget / cpc_estimate) * traffic_factor)))
                if variant_daily_budget > 0
                else 0
            )
            daily_impressions_per_variant = (
                max(daily_clicks_per_variant, int(round(daily_clicks_per_variant / ctr_base)))
                if daily_clicks_per_variant > 0
                else 0
            )
            daily_visitors_per_variant = (
                max(1, int(round(daily_clicks_per_variant * 0.92)))
                if daily_clicks_per_variant > 0
                else 0
            )

            for variant_code, assumed_cvr in variant_pairs:
                cvr_noise = rng.uniform(0.85, 1.15)
                effective_cvr = max(0.0, min(1.0, assumed_cvr * cvr_noise))
                registrations = int(round(daily_visitors_per_variant * effective_cvr))
                leads = (
                    max(registrations, int(round(daily_visitors_per_variant * max(effective_cvr * 1.45, 0.065))))
                    if daily_visitors_per_variant > 0
                    else 0
                )

                rows.append(
                    SimulatedChannelRow(
                        channel=channel_name,
                        ad_variant=variant_code,
                        date=f"Day {day}",
                        impressions=daily_impressions_per_variant,
                        clicks=daily_clicks_per_variant,
                        landing_page_visitors=daily_visitors_per_variant,
                        leads=leads,
                        registrations=registrations,
                        spend=variant_daily_budget,
                        assumed_conversion_rate=round(assumed_cvr, 4),
                        attributed_revenue=None,
                        data_status="SIMULATED",
                        reporting_period=reporting_period,
                    )
                )

    return [row.model_dump() for row in rows]
