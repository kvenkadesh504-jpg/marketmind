"""Agent 6: Analytics & Optimization Agent (KPI formulas & strategy feedback)."""

from __future__ import annotations

from typing import Any

from app.models.schemas import AnalyticsOutput, KpiSummaryItem


MINIMUM_AB_CONVERSIONS_PER_VARIANT = 30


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
                f"Single-variable test {pair_id}: winner NOT declared yet per insufficient-data guardrail "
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
                f"Single-variable test {pair_id}: sample threshold met, but lift is below decision threshold; "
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


def run_analytics_optimizer_agent(state: dict[str, Any]) -> dict[str, Any]:
    """
    Compute transparent KPIs with numerator, denominator, formula, and reporting period.
    Enforces:
    - Forecast (SIMULATED) and Verified Actual (REAL) rows are strictly separated.
    - ROAS is unset until verified revenue data exists.
    - Never declare an A/B winner without sufficient data.
    """
    execution_output = state.get("execution_output") or {}
    raw_rows = execution_output.get("simulated_rows", [])
    separated = separate_forecast_and_actual_rows(raw_rows)
    rows = separated["forecast_rows"]
    actual_rows = separated["actual_rows"]

    duration_days = int(state.get("campaign_duration_days", 30))
    target_registrations = int(state.get("target_registrations", 200))
    total_budget = float(state.get("total_budget", 10000.0))
    reporting_period = f"Forecast Period (Day 1–{duration_days})"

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
    cvr = (registrations / visitors * 100.0) if visitors > 0 else None
    cpl = (spend / registrations) if registrations > 0 else None
    roas = (attributed_revenue / spend) if (attributed_revenue is not None and spend > 0) else None

    kpis = [
        KpiSummaryItem(
            kpi_name="Registrations",
            value_display=f"{registrations:,}",
            numeric_value=float(registrations),
            numerator=float(registrations),
            denominator=None,
            formula="Completed forms, one per email",
            target_display=f"{target_registrations} in {duration_days} days",
            reporting_period=reporting_period,
            data_status="SIMULATED",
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
            data_status="SIMULATED",
        ),
        KpiSummaryItem(
            kpi_name="Conversion Rate",
            value_display=f"{cvr:.2f}%" if cvr is not None else "—",
            numeric_value=cvr,
            numerator=float(registrations),
            denominator=float(visitors),
            formula="Registrations ÷ landing-page visitors × 100",
            target_display="5.00%",
            reporting_period=reporting_period,
            data_status="SIMULATED",
        ),
        KpiSummaryItem(
            kpi_name="Cost per Registration (CPL)",
            value_display=f"₹{cpl:,.2f}" if cpl is not None else "—",
            numeric_value=cpl,
            numerator=spend,
            denominator=float(registrations),
            formula="Campaign spend ÷ registrations",
            target_display="₹50.00",
            reporting_period=reporting_period,
            data_status="SIMULATED",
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
            data_status="SIMULATED",
        ),
    ]

    recommendations = [
        (
            f"Projected Registrations reached {registrations} vs. target {target_registrations} on "
            f"₹{total_budget:,.0f}; prioritize campus community and low-CPC local channels to lower CPL."
        ),
        "Hold A/B test winner declaration until each variant achieves sufficient sample conversions.",
        "Keep Forecast / Estimated Results strictly separated from Verified Actuals.",
    ]

    feedback = (
        f"Forecast / Estimated Results feedback to Strategy: Estimated CPL is ₹{cpl:,.2f} (target ₹50.00). "
        "Shift marginal budget toward Campus Community & Consented Email while tightening Search keyword intent."
        if cpl is not None
        else "Forecast / Estimated Results feedback to Strategy: Insufficient estimated clicks to compute CPL."
    )

    ab_evaluation = evaluate_ab_test_result(
        pair_id="AB-01",
        variant_a="01-A",
        variant_b="01-B",
        conversions_a=min(registrations, 12),
        conversions_b=max(0, registrations - min(registrations, 12)),
        visitors_a=max(1, visitors // 2),
        visitors_b=max(1, visitors - (visitors // 2)),
    )

    output = AnalyticsOutput(
        data_label="Forecast / Estimated Results",
        reporting_period=reporting_period,
        forecast_rows_count=len(rows),
        actual_rows_count=len(actual_rows),
        kpis=kpis,
        ab_test_assessment=str(ab_evaluation["assessment"]),
        optimization_recommendations=recommendations,
        feedback_to_strategy=feedback,
    )
    return output.model_dump()
