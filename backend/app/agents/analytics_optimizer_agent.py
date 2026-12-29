"""Agent 6: Analytics & Optimization Agent (KPI formulas, A/B guardrail & strategy feedback)."""

from __future__ import annotations

from typing import Any, Literal

from pydantic import BaseModel

from app.models.schemas import AnalyticsOutput, KpiSummaryItem
from app.services.llm_gateway import get_llm_gateway

MINIMUM_AB_CONVERSIONS_PER_VARIANT = 30


class _OptimizationNarrative(BaseModel):
    optimization_recommendations: list[str]
    feedback_to_strategy: str


def evaluate_ab_test_result(
    *,
    pair_id: str,
    variant_a: str,
    variant_b: str,
    conversions_a: int,
    conversions_b: int,
    visitors_a: int,
    visitors_b: int,
    min_conversions_per_variant: int = MINIMUM_AB_CONVERSIONS_PER_VARIANT,
) -> dict[str, Any]:
    """Never declare an A/B test winner without sufficient conversion volume."""
    has_sufficient_data = (
        conversions_a >= min_conversions_per_variant
        and conversions_b >= min_conversions_per_variant
        and visitors_a > 0
        and visitors_b > 0
    )
    if not has_sufficient_data:
        return {
            "pair_id": pair_id,
            "has_sufficient_data": False,
            "winner": None,
            "assessment": (
                f"INCONCLUSIVE — Single-variable test {pair_id}: winner NOT declared yet per insufficient-data guardrail "
                f"(requires >= {min_conversions_per_variant} conversions per variant; "
                f"observed A={conversions_a}, B={conversions_b})."
            ),
        }

    rate_a = conversions_a / visitors_a
    rate_b = conversions_b / visitors_b
    if abs(rate_a - rate_b) < 0.005:
        return {
            "pair_id": pair_id,
            "has_sufficient_data": True,
            "winner": None,
            "assessment": (
                f"INCONCLUSIVE — Single-variable test {pair_id}: sample threshold met, but lift is below decision threshold; "
                "winner NOT declared."
            ),
        }

    winner = variant_a if rate_a > rate_b else variant_b
    return {
        "pair_id": pair_id,
        "has_sufficient_data": True,
        "winner": winner,
        "assessment": (
            f"Single-variable test {pair_id}: sufficient evidence collected; leading variant is {winner}."
        ),
    }


def _evaluate_ab_from_forecast_rows(rows: list[dict[str, Any]]) -> dict[str, Any]:
    """Aggregate actual per-variant registrations and visitors from forecast rows."""
    by_variant: dict[str, dict[str, int]] = {}
    for row in rows:
        variant_id = str(row.get("ad_variant") or "").strip()
        if not variant_id:
            continue
        bucket = by_variant.setdefault(variant_id, {"conversions": 0, "visitors": 0})
        bucket["conversions"] += int(row.get("registrations", 0))
        bucket["visitors"] += int(row.get("landing_page_visitors", 0))

    # Prefer explicit 01-A / 01-B pair when both are present; otherwise use first two distinct variants.
    if "01-A" in by_variant and "01-B" in by_variant:
        variant_a, variant_b = "01-A", "01-B"
    else:
        variant_ids = sorted(by_variant.keys())
        if len(variant_ids) < 2:
            return {
                "pair_id": "AB-01",
                "has_sufficient_data": False,
                "winner": None,
                "assessment": (
                    "INCONCLUSIVE — Single-variable test AB-01: winner NOT declared yet "
                    f"(requires both A and B variant rows with >= {MINIMUM_AB_CONVERSIONS_PER_VARIANT} "
                    f"conversions each; observed variants={variant_ids or 'none'})."
                ),
            }
        variant_a, variant_b = variant_ids[0], variant_ids[1]

    return evaluate_ab_test_result(
        pair_id="AB-01",
        variant_a=variant_a,
        variant_b=variant_b,
        conversions_a=by_variant[variant_a]["conversions"],
        conversions_b=by_variant[variant_b]["conversions"],
        visitors_a=by_variant[variant_a]["visitors"],
        visitors_b=by_variant[variant_b]["visitors"],
    )


def separate_forecast_and_actual_rows(
    rows: list[dict[str, Any]],
) -> dict[str, list[dict[str, Any]]]:
    """Strictly separate forecast (SIMULATED) rows from verified actual (REAL) rows."""
    forecast_rows = [row for row in rows if row.get("data_status") == "SIMULATED"]
    actual_rows = [row for row in rows if row.get("data_status") == "REAL"]
    return {
        "forecast_rows": forecast_rows,
        "actual_rows": actual_rows,
    }


def compute_kpis_from_rows(
    rows: list[dict[str, Any]],
    *,
    total_budget: float,
    target_registrations: int,
    duration_days: int,
    reporting_period: str,
    data_status: Literal["SIMULATED", "REAL"],
) -> list[KpiSummaryItem]:
    """Compute standardized KPI items from either strictly SIMULATED or strictly REAL rows."""
    impressions = sum(int(r.get("impressions", 0)) for r in rows)
    clicks = sum(int(r.get("clicks", 0)) for r in rows)
    visitors = sum(int(r.get("landing_page_visitors", 0)) for r in rows)
    registrations = sum(int(r.get("registrations", 0)) for r in rows)
    spend = sum(float(r.get("spend", 0.0)) for r in rows)

    revenues = [
        float(r["attributed_revenue"])
        for r in rows
        if r.get("attributed_revenue") is not None and float(r["attributed_revenue"]) > 0
    ]
    attributed_revenue = sum(revenues) if revenues else None

    ctr = (clicks / impressions * 100.0) if impressions > 0 else None
    cpc = (spend / clicks) if clicks > 0 else None
    cvr = (registrations / visitors * 100.0) if visitors > 0 else None
    cpl = (spend / registrations) if registrations > 0 else None
    roas = (attributed_revenue / spend) if (attributed_revenue is not None and spend > 0) else None

    assumed_cvr = 0.05
    target_cpl = (total_budget / target_registrations) if (total_budget > 0 and target_registrations > 0) else None
    target_clicks_needed = (target_registrations / assumed_cvr) if target_registrations > 0 else 0.0
    target_cpc = (total_budget / target_clicks_needed) if (total_budget > 0 and target_clicks_needed > 0) else None
    cpl_target_display = f"₹{target_cpl:,.2f}" if target_cpl is not None else "Not set"
    cpc_target_display = (
        f"≤ ₹{target_cpc:,.2f} (at 5% assumed CVR)" if target_cpc is not None else "Not set"
    )

    return [
        KpiSummaryItem(
            kpi_name="Registrations",
            value_display=f"{registrations:,}",
            numeric_value=float(registrations),
            numerator=float(registrations),
            denominator=None,
            formula="Completed forms, one per email",
            target_display=f"{target_registrations} in {duration_days} days",
            reporting_period=reporting_period,
            data_status=data_status,
        ),
        KpiSummaryItem(
            kpi_name="CTR",
            value_display=f"{ctr:.2f}%" if ctr is not None else "—",
            numeric_value=ctr,
            numerator=float(clicks),
            denominator=float(impressions),
            formula="Ad clicks ÷ impressions × 100",
            target_display="3.00%",
            reporting_period=reporting_period,
            data_status=data_status,
        ),
        KpiSummaryItem(
            kpi_name="CPC",
            value_display=f"₹{cpc:,.2f}" if cpc is not None else "—",
            numeric_value=cpc,
            numerator=spend,
            denominator=float(clicks),
            formula="Campaign spend ÷ clicks",
            target_display=cpc_target_display,
            reporting_period=reporting_period,
            data_status=data_status,
        ),
        KpiSummaryItem(
            kpi_name="Conversion Rate",
            value_display=f"{cvr:.2f}%" if cvr is not None else "—",
            numeric_value=cvr,
            numerator=float(registrations),
            denominator=float(visitors),
            formula="Registrations ÷ landing-page visitors × 100",
            target_display="5.00% (planning assumption)",
            reporting_period=reporting_period,
            data_status=data_status,
        ),
        KpiSummaryItem(
            kpi_name="Cost per Registration (CPL)",
            value_display=f"₹{cpl:,.2f}" if cpl is not None else "—",
            numeric_value=cpl,
            numerator=spend,
            denominator=float(registrations),
            formula="Campaign spend ÷ registrations",
            target_display=cpl_target_display,
            reporting_period=reporting_period,
            data_status=data_status,
        ),
        KpiSummaryItem(
            kpi_name="ROAS",
            value_display=f"{roas:.2f}x" if roas is not None else "Not set until revenue data exists",
            numeric_value=roas,
            numerator=attributed_revenue,
            denominator=spend,
            formula="Attributed revenue ÷ ad spend",
            target_display="Not set until revenue data exists",
            reporting_period=reporting_period,
            data_status=data_status,
        ),
    ]


def run_analytics_optimizer_agent(state: dict[str, Any]) -> dict[str, Any]:
    """
    Compute deterministic KPIs with numerator, denominator, formula, and reporting period,
    then optionally synthesize advisory narrative via centralized LLMGateway.
    """
    execution_output = state.get("execution_output") or {}
    raw_rows = execution_output.get("simulated_rows", [])
    separated = separate_forecast_and_actual_rows(raw_rows)
    rows = separated["forecast_rows"]
    actual_rows = separated["actual_rows"]

    duration_days = int(state.get("campaign_duration_days", 30))
    target_registrations = int(state.get("target_registrations", 100))
    total_budget = float(state.get("total_budget", 0.0))
    reporting_period = f"Forecast Period (Day 1–{duration_days})"

    kpis = compute_kpis_from_rows(
        rows,
        total_budget=total_budget,
        target_registrations=target_registrations,
        duration_days=duration_days,
        reporting_period=reporting_period,
        data_status="SIMULATED",
    )
    registrations = int(kpis[0].numeric_value or 0)
    cpl = kpis[4].numeric_value
    cpl_target_display = kpis[4].target_display

    ab_evaluation = _evaluate_ab_from_forecast_rows(rows)

    def _offline_narrative() -> _OptimizationNarrative:
        recommendations = [
            (
                f"Projected conversions reached {registrations} vs. target {target_registrations} on "
                f"₹{total_budget:,.0f}; prioritize lower-CPC organic and community channels to reduce CPL."
            ),
            "Hold A/B test winner declaration until each variant achieves sufficient sample conversions.",
            "Keep Forecast / Estimated Results strictly separated from Verified Actuals.",
        ]
        feedback = (
            f"Forecast / Estimated Results feedback to Strategy: Estimated CPL is ₹{cpl:,.2f} "
            f"(target {cpl_target_display}). "
            "Shift marginal budget toward organic community & consented email channels while tightening Search keyword intent."
            if cpl is not None
            else "Forecast / Estimated Results feedback to Strategy: Insufficient estimated clicks to compute CPL."
        )
        return _OptimizationNarrative(
            optimization_recommendations=recommendations,
            feedback_to_strategy=feedback,
        )

    narrative_result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Analytics & Optimization Agent. Provide concise optimization recommendations "
            "based ONLY on the computed forecast metrics. Never invent ROAS or declare an A/B winner."
        ),
        prompt=(
            f"Period: {reporting_period}\nRegistrations: {registrations}/{target_registrations}\n"
            f"CPL: {cpl}\nA/B status: {ab_evaluation['assessment']}"
        ),
        schema=_OptimizationNarrative,
        offline_builder=_offline_narrative,
    )

    output = AnalyticsOutput(
        data_label="Forecast / Estimated Results",
        reporting_period=reporting_period,
        forecast_rows_count=len(rows),
        actual_rows_count=len(actual_rows),
        kpis=kpis,
        ab_test_assessment=str(ab_evaluation["assessment"]),
        optimization_recommendations=narrative_result.data.optimization_recommendations,
        feedback_to_strategy=narrative_result.data.feedback_to_strategy,
    )
    return output.model_dump()
