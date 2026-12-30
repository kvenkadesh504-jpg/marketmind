"""Agent 6: Analytics & Optimization Agent (KPI formulas, A/B guardrail & strategy feedback)."""

from __future__ import annotations

import math
from typing import Any, Literal

from pydantic import BaseModel

from app.models.schemas import (
    ABTestResult,
    AnalyticsOutput,
    BeforeAfterMetricRow,
    CampaignReachOverview,
    KpiSummaryItem,
    OptimizationRecommendationItem,
    ReachMetricStatus,
    ReachOptimizationInput,
    ReachOptimizationResponse,
)
from app.services.llm_gateway import get_llm_gateway

MINIMUM_AB_CONVERSIONS_PER_VARIANT = 30
MINIMUM_AB_ABSOLUTE_LIFT = 0.005
AB_ALPHA = 0.05


class _OptimizationNarrative(BaseModel):
    optimization_recommendations: list[str]
    feedback_to_strategy: str


class _ReachOptimizationNarrative(BaseModel):
    root_cause_summary: str
    recommendations: list[OptimizationRecommendationItem]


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
    min_absolute_lift: float = MINIMUM_AB_ABSOLUTE_LIFT,
    alpha: float = AB_ALPHA,
) -> dict[str, Any]:
    """
    Evaluate an A/B test once at the end of the test period using a two-proportion z-test.
    Declares a winner only if conversions >= 30 per variant, absolute lift >= 0.005, and p < 0.05.
    """
    rate_a = (conversions_a / visitors_a) if visitors_a > 0 else 0.0
    rate_b = (conversions_b / visitors_b) if visitors_b > 0 else 0.0
    absolute_lift = abs(rate_a - rate_b)

    z_stat: float | None = None
    p_value: float | None = None
    if visitors_a > 0 and visitors_b > 0:
        p_pool = (conversions_a + conversions_b) / (visitors_a + visitors_b)
        se = math.sqrt(max(0.0, p_pool * (1.0 - p_pool) * (1.0 / visitors_a + 1.0 / visitors_b)))
        if se > 0:
            z_stat = (rate_a - rate_b) / se
            p_value = math.erfc(abs(z_stat) / math.sqrt(2.0))
        else:
            z_stat = 0.0
            p_value = 1.0

    has_sufficient_data = (
        conversions_a >= min_conversions_per_variant
        and conversions_b >= min_conversions_per_variant
        and visitors_a > 0
        and visitors_b > 0
    )
    if not has_sufficient_data:
        return {
            "pair_id": pair_id,
            "variant_a": variant_a,
            "variant_b": variant_b,
            "conversions_a": conversions_a,
            "conversions_b": conversions_b,
            "visitors_a": visitors_a,
            "visitors_b": visitors_b,
            "rate_a": rate_a,
            "rate_b": rate_b,
            "absolute_lift": absolute_lift,
            "z_statistic": z_stat,
            "p_value": p_value,
            "has_sufficient_data": False,
            "winner": None,
            "evaluated_at": "END_OF_TEST_PERIOD",
            "assessment": (
                f"INCONCLUSIVE — Single-variable test {pair_id} (evaluated at end of test period): "
                f"winner NOT declared per insufficient-data guardrail "
                f"(requires >= {min_conversions_per_variant} conversions per variant; "
                f"observed A={conversions_a}, B={conversions_b})."
            ),
        }

    if absolute_lift < min_absolute_lift:
        return {
            "pair_id": pair_id,
            "variant_a": variant_a,
            "variant_b": variant_b,
            "conversions_a": conversions_a,
            "conversions_b": conversions_b,
            "visitors_a": visitors_a,
            "visitors_b": visitors_b,
            "rate_a": rate_a,
            "rate_b": rate_b,
            "absolute_lift": absolute_lift,
            "z_statistic": z_stat,
            "p_value": p_value,
            "has_sufficient_data": True,
            "winner": None,
            "evaluated_at": "END_OF_TEST_PERIOD",
            "assessment": (
                f"INCONCLUSIVE — Single-variable test {pair_id} (evaluated at end of test period): "
                f"sample threshold met, but absolute lift ({absolute_lift:.4f}) is below "
                f"{min_absolute_lift:.3f}; winner NOT declared."
            ),
        }

    if p_value is None or p_value >= alpha:
        p_display = f"{p_value:.4f}" if p_value is not None else "n/a"
        return {
            "pair_id": pair_id,
            "variant_a": variant_a,
            "variant_b": variant_b,
            "conversions_a": conversions_a,
            "conversions_b": conversions_b,
            "visitors_a": visitors_a,
            "visitors_b": visitors_b,
            "rate_a": rate_a,
            "rate_b": rate_b,
            "absolute_lift": absolute_lift,
            "z_statistic": z_stat,
            "p_value": p_value,
            "has_sufficient_data": True,
            "winner": None,
            "evaluated_at": "END_OF_TEST_PERIOD",
            "assessment": (
                f"INCONCLUSIVE — Single-variable test {pair_id} (evaluated at end of test period): "
                f"two-proportion z-test not statistically significant (p={p_display} >= {alpha:.2f}); "
                "winner NOT declared."
            ),
        }

    winner = variant_a if rate_a > rate_b else variant_b
    return {
        "pair_id": pair_id,
        "variant_a": variant_a,
        "variant_b": variant_b,
        "conversions_a": conversions_a,
        "conversions_b": conversions_b,
        "visitors_a": visitors_a,
        "visitors_b": visitors_b,
        "rate_a": rate_a,
        "rate_b": rate_b,
        "absolute_lift": absolute_lift,
        "z_statistic": z_stat,
        "p_value": p_value,
        "has_sufficient_data": True,
        "winner": winner,
        "evaluated_at": "END_OF_TEST_PERIOD",
        "assessment": (
            f"WINNER DECLARED — Single-variable test {pair_id} (evaluated at end of test period): "
            f"{winner} (lift={absolute_lift:.4f}, z={z_stat:.2f}, p={p_value:.4f} < {alpha:.2f})."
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
        if registrations > target_registrations * 3:
            rec_primary = (
                f"Warning: Simulated forecast ({registrations:,}) is over 3x your target "
                f"({target_registrations:,}) on ₹{total_budget:,.0f}. Simulation assumptions (CPC or conversion rate) "
                "may be unrealistic — validate actual landing-page conversion rates with a small test budget before scaling."
            )
            feedback_action = (
                f"Forecast ({registrations:,}) exceeds 3x target ({target_registrations:,}); "
                "audit CPC/CVR assumptions and verify lead quality on a controlled initial spend."
            )
        elif registrations > target_registrations:
            rec_primary = (
                f"Projected conversions ({registrations:,}) exceed your target ({target_registrations:,}) on "
                f"₹{total_budget:,.0f}; focus on lead quality, sales follow-up speed, and verifying real CPL rather than cutting channels."
            )
            feedback_action = (
                f"Target exceeded ({registrations:,} vs {target_registrations:,}); "
                "prioritize lead qualification and conversion tracking accuracy in the next iteration."
            )
        elif registrations == target_registrations:
            rec_primary = (
                f"Projected conversions ({registrations:,}) match your target ({target_registrations:,}) on "
                f"₹{total_budget:,.0f}; monitor early actual CPL and creative engagement to hold pace."
            )
            feedback_action = (
                "Target is on pace under modeled assumptions; monitor lead quality and creative fatigue."
            )
        else:
            rec_primary = (
                f"Projected conversions ({registrations:,}) fall below target ({target_registrations:,}) on "
                f"₹{total_budget:,.0f}; prioritize lower-CPC organic/community channels and tighter search intent to close the gap."
            )
            feedback_action = (
                "Shift marginal budget toward lower-CPC organic community & consented email channels while tightening Search keyword intent."
            )

        recommendations = [
            rec_primary,
            "Hold A/B test winner declaration until each variant achieves at least 30 conversions and p < 0.05.",
            "Keep Forecast / Estimated Results strictly separated from Verified Actuals.",
        ]
        feedback = (
            f"Forecast / Estimated Results feedback to Strategy: Estimated CPL is ₹{cpl:,.2f} "
            f"(target {cpl_target_display}). {feedback_action}"
            if cpl is not None
            else "Forecast / Estimated Results feedback to Strategy: Insufficient estimated clicks to compute CPL."
        )
        return _OptimizationNarrative(
            optimization_recommendations=recommendations,
            feedback_to_strategy=feedback,
        )

    ratio_note = (
        "Forecast is over 3x target — warn that simulation assumptions may be unrealistic."
        if target_registrations > 0 and registrations > target_registrations * 3
        else "Target exceeded — do NOT suggest fixes for a shortfall; focus on lead quality and verification."
        if registrations > target_registrations
        else "Forecast is below target — suggest ways to close the shortfall."
    )
    narrative_result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Analytics & Optimization Agent. Provide concise optimization recommendations "
            "based ONLY on the computed forecast metrics vs target. "
            "If the target is exceeded, do NOT suggest fixes for a shortfall. "
            "If the forecast is over 3x the target, warn that simulation assumptions may be unrealistic. "
            "Never invent ROAS or declare an A/B winner."
        ),
        prompt=(
            f"Period: {reporting_period}\nRegistrations: {registrations}/{target_registrations}\n"
            f"Guidance: {ratio_note}\n"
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
        ab_test_result=ABTestResult(**ab_evaluation) if "variant_a" in ab_evaluation else None,
        optimization_recommendations=narrative_result.data.optimization_recommendations,
        feedback_to_strategy=narrative_result.data.feedback_to_strategy,
    )
    return output.model_dump()


def _metric_status(
    current: float,
    target: float,
    *,
    warning_ratio: float = 0.85,
    critical_ratio: float = 0.60,
) -> Literal["ON_TRACK", "WARNING", "CRITICAL"]:
    if target <= 0:
        return "ON_TRACK"
    ratio = current / target
    if ratio < critical_ratio:
        return "CRITICAL"
    if ratio < warning_ratio:
        return "WARNING"
    return "ON_TRACK"


def diagnose_and_optimize_reach(payload: ReachOptimizationInput) -> ReachOptimizationResponse:
    """
    Evaluate audience reach, CTR, impressions, clicks, enquiries, and budget pacing,
    detect low-reach bottlenecks, and generate metric-driven AI optimization recommendations
    plus a simulated Before vs After projection.
    """
    reach_pct = round((payload.audience_reached / payload.target_audience_size) * 100.0, 2)
    target_unique_reach = round(payload.target_audience_size * (payload.target_reach_pct / 100.0))
    ctr_pct = round((payload.clicks / payload.impressions) * 100.0, 2)
    conversion_progress_pct = round((payload.customer_enquiries / payload.target_enquiries) * 100.0, 2)
    budget_utilization_pct = round((payload.budget_spent / payload.total_budget) * 100.0, 2)
    frequency = round(payload.impressions / payload.audience_reached, 2) if payload.audience_reached > 0 else 0.0

    reach_status = _metric_status(reach_pct, payload.target_reach_pct)
    impressions_status = _metric_status(float(payload.impressions), float(payload.target_impressions))
    clicks_status = _metric_status(float(payload.clicks), float(payload.target_clicks))
    ctr_status = _metric_status(ctr_pct, payload.target_ctr_pct)
    enquiries_status = _metric_status(float(payload.customer_enquiries), float(payload.target_enquiries))
    budget_status = _metric_status(payload.budget_spent, payload.total_budget, warning_ratio=0.75, critical_ratio=0.45)

    metrics = [
        ReachMetricStatus(
            metric_key="total_audience_reach",
            label="Total Audience Reach (Unique Users)",
            current_value=float(payload.audience_reached),
            current_display=f"{payload.audience_reached:,} users",
            target_value=float(target_unique_reach),
            target_display=f"{target_unique_reach:,} users",
            progress_pct=round(min(100.0, (payload.audience_reached / max(1, target_unique_reach)) * 100.0), 1),
            status=reach_status,
            warning_message=(
                f"Only {payload.audience_reached:,} of {payload.target_audience_size:,} target users reached "
                f"(avg frequency {frequency:.2f}x)."
                if reach_status != "ON_TRACK"
                else None
            ),
        ),
        ReachMetricStatus(
            metric_key="audience_reach_pct",
            label="Target Audience Reach Percentage",
            current_value=reach_pct,
            current_display=f"{reach_pct:.1f}%",
            target_value=payload.target_reach_pct,
            target_display=f"{payload.target_reach_pct:.1f}%",
            progress_pct=round(min(100.0, (reach_pct / payload.target_reach_pct) * 100.0), 1),
            status=reach_status,
            warning_message=(
                f"Reach is {reach_pct:.1f}% vs {payload.target_reach_pct:.1f}% target — campaign is missing "
                f"{max(0.0, payload.target_reach_pct - reach_pct):.1f} percentage points of target audience."
                if reach_status != "ON_TRACK"
                else None
            ),
        ),
        ReachMetricStatus(
            metric_key="impressions",
            label="Impressions",
            current_value=float(payload.impressions),
            current_display=f"{payload.impressions:,}",
            target_value=float(payload.target_impressions),
            target_display=f"{payload.target_impressions:,}",
            progress_pct=round(min(100.0, (payload.impressions / payload.target_impressions) * 100.0), 1),
            status=impressions_status,
            warning_message=(
                f"Impressions ({payload.impressions:,}) are {payload.target_impressions - payload.impressions:,} below target."
                if impressions_status != "ON_TRACK"
                else None
            ),
        ),
        ReachMetricStatus(
            metric_key="clicks",
            label="Clicks",
            current_value=float(payload.clicks),
            current_display=f"{payload.clicks:,}",
            target_value=float(payload.target_clicks),
            target_display=f"{payload.target_clicks:,}",
            progress_pct=round(min(100.0, (payload.clicks / payload.target_clicks) * 100.0), 1),
            status=clicks_status,
            warning_message=(
                f"Clicks ({payload.clicks:,}) are significantly below the {payload.target_clicks:,} target."
                if clicks_status != "ON_TRACK"
                else None
            ),
        ),
        ReachMetricStatus(
            metric_key="ctr",
            label="Click-Through Rate (CTR)",
            current_value=ctr_pct,
            current_display=f"{ctr_pct:.2f}%",
            target_value=payload.target_ctr_pct,
            target_display=f"{payload.target_ctr_pct:.2f}%",
            progress_pct=round(min(100.0, (ctr_pct / payload.target_ctr_pct) * 100.0), 1),
            status=ctr_status,
            warning_message=(
                f"CTR ({ctr_pct:.2f}%) trails the {payload.target_ctr_pct:.2f}% target, reducing click volume."
                if ctr_status != "ON_TRACK"
                else None
            ),
        ),
        ReachMetricStatus(
            metric_key="customer_enquiries",
            label="Customer Enquiries",
            current_value=float(payload.customer_enquiries),
            current_display=f"{payload.customer_enquiries:,}",
            target_value=float(payload.target_enquiries),
            target_display=f"{payload.target_enquiries:,}",
            progress_pct=round(min(100.0, conversion_progress_pct), 1),
            status=enquiries_status,
            warning_message=(
                f"Only {payload.customer_enquiries} of {payload.target_enquiries} enquiries captured."
                if enquiries_status != "ON_TRACK"
                else None
            ),
        ),
        ReachMetricStatus(
            metric_key="budget_spent",
            label="Budget Spent",
            current_value=payload.budget_spent,
            current_display=f"₹{payload.budget_spent:,.0f}",
            target_value=payload.total_budget,
            target_display=f"₹{payload.total_budget:,.0f}",
            progress_pct=round(min(100.0, budget_utilization_pct), 1),
            status=budget_status,
            warning_message=(
                f"Only {budget_utilization_pct:.1f}% (₹{payload.budget_spent:,.0f}) of ₹{payload.total_budget:,.0f} budget spent."
                if budget_status != "ON_TRACK"
                else None
            ),
        ),
        ReachMetricStatus(
            metric_key="conversion_progress",
            label="Conversion Progress",
            current_value=conversion_progress_pct,
            current_display=f"{conversion_progress_pct:.1f}%",
            target_value=100.0,
            target_display="100.0%",
            progress_pct=round(min(100.0, conversion_progress_pct), 1),
            status=enquiries_status,
            warning_message=(
                f"Conversion progress is at {conversion_progress_pct:.1f}% toward {payload.target_enquiries} enquiries."
                if enquiries_status != "ON_TRACK"
                else None
            ),
        ),
    ]

    detected_problems: list[str] = []
    if reach_status != "ON_TRACK":
        detected_problems.append(
            f"Low Target Audience Reach: {reach_pct:.1f}% ({payload.audience_reached:,} unique users) vs {payload.target_reach_pct:.1f}% target."
        )
    if impressions_status != "ON_TRACK":
        detected_problems.append(
            f"Low Impressions: {payload.impressions:,} vs {payload.target_impressions:,} target."
        )
    if clicks_status != "ON_TRACK":
        detected_problems.append(
            f"Low Clicks: {payload.clicks:,} vs {payload.target_clicks:,} target."
        )
    if ctr_status != "ON_TRACK":
        detected_problems.append(
            f"Low Click-Through Rate (CTR): {ctr_pct:.2f}% vs {payload.target_ctr_pct:.2f}% target."
        )
    if enquiries_status != "ON_TRACK":
        detected_problems.append(
            f"Low Customer Enquiries: {payload.customer_enquiries} vs {payload.target_enquiries} target ({conversion_progress_pct:.1f}% progress)."
        )
    if budget_status != "ON_TRACK":
        detected_problems.append(
            f"Underutilized Budget Pacing: ₹{payload.budget_spent:,.0f} spent out of ₹{payload.total_budget:,.0f} ({budget_utilization_pct:.1f}%)."
        )

    default_root_cause = (
        f"{payload.business_name} is reaching only {reach_pct:.1f}% ({payload.audience_reached:,} unique users) "
        f"of its {payload.target_audience} audience in {payload.location} with {payload.impressions:,} impressions "
        f"and {budget_utilization_pct:.1f}% budget utilization (₹{payload.budget_spent:,.0f} of ₹{payload.total_budget:,.0f}). "
        f"Combined with a {ctr_pct:.2f}% CTR (target {payload.target_ctr_pct:.2f}%), this limits clicks to {payload.clicks:,} "
        f"and keeps enquiries at {payload.customer_enquiries}/{payload.target_enquiries}."
        if detected_problems
        else f"{payload.business_name} is currently tracking on target across reach ({reach_pct:.1f}%), CTR ({ctr_pct:.2f}%), and enquiries ({payload.customer_enquiries}/{payload.target_enquiries})."
    )

    def _rule_based_recommendations() -> _ReachOptimizationNarrative:
        recs: list[OptimizationRecommendationItem] = []
        if reach_status != "ON_TRACK" or impressions_status != "ON_TRACK":
            recs.append(
                OptimizationRecommendationItem(
                    id="geo-targeting",
                    detected_problem=f"Low reach ({reach_pct:.1f}%) and impressions ({payload.impressions:,} vs {payload.target_impressions:,}) in {payload.location}.",
                    suggested_improvement=f"Expand and tighten geo-radius targeting around key {payload.location} commercial, college, and IT hubs.",
                    reason=f"Current reach of {payload.audience_reached:,} unique users leaves {max(0, target_unique_reach - payload.audience_reached):,} target users unreached.",
                    expected_impact=f"Estimated: +25% to +40% audience reach and +8,000 to +12,000 simulated impressions.",
                )
            )
            recs.append(
                OptimizationRecommendationItem(
                    id="audience-refinement",
                    detected_problem=f"Insufficient delivery to {payload.target_audience} (reach {reach_pct:.1f}%).",
                    suggested_improvement=f"Segment ad sets separately for {payload.target_audience} with interest & campus/office-hour scheduling.",
                    reason="Separating segments prevents budget from concentrating on narrow or mismatched pockets.",
                    expected_impact="Estimated: +15% to +25% improvement in qualified reach efficiency.",
                )
            )
        if ctr_status != "ON_TRACK" or clicks_status != "ON_TRACK":
            recs.append(
                OptimizationRecommendationItem(
                    id="creative-upgrade",
                    detected_problem=f"Low CTR ({ctr_pct:.2f}% vs {payload.target_ctr_pct:.2f}%) and clicks ({payload.clicks:,} vs {payload.target_clicks:,}).",
                    suggested_improvement=f"Refresh promotional creatives highlighting {payload.products} with clear pricing/combo value and local CTAs.",
                    reason=f"At {payload.impressions:,} impressions, lifting CTR from {ctr_pct:.2f}% toward {payload.target_ctr_pct:.2f}% is required to unlock click volume.",
                    expected_impact=f"Estimated: +0.8pp to +1.5pp CTR lift (simulated).",
                )
            )
            recs.append(
                OptimizationRecommendationItem(
                    id="ab-testing",
                    detected_problem=f"Creative fatigue / unvalidated ad copy keeping CTR at {ctr_pct:.2f}%.",
                    suggested_improvement="Run controlled single-variable A/B tests across ad headlines and T-shirt showcase images (min 30 conversions/variant before declaring winner).",
                    reason="Systematic headline and visual testing identifies higher-engagement hooks without violating A/B statistical guardrails.",
                    expected_impact="Estimated: +15% to +30% click volume from winning creative variants.",
                )
            )
        if budget_status != "ON_TRACK" or enquiries_status != "ON_TRACK":
            recs.append(
                OptimizationRecommendationItem(
                    id="channel-budget",
                    detected_problem=f"Slow budget pacing (₹{payload.budget_spent:,.0f} of ₹{payload.total_budget:,.0f}) and {payload.customer_enquiries}/{payload.target_enquiries} enquiries.",
                    suggested_improvement="Reallocate remaining ₹{rem:,.0f} budget toward higher-CTR Instagram Reels/Stories and Facebook Lead Ads.".format(
                        rem=max(0.0, payload.total_budget - payload.budget_spent)
                    ),
                    reason=f"Remaining budget of ₹{max(0.0, payload.total_budget - payload.budget_spent):,.0f} is under-deployed while enquiry progress is {conversion_progress_pct:.1f}%.",
                    expected_impact="Estimated: 2x to 3x simulated enquiry velocity over remaining campaign days.",
                )
            )
        recs.append(
            OptimizationRecommendationItem(
                id="kpi-monitoring",
                detected_problem=f"Ongoing gap between current enquiries ({payload.customer_enquiries}) and goal ({payload.target_enquiries}).",
                suggested_improvement="Monitor daily audience reach %, CTR, and enquiry cost (CPL) checkpoints every 48 hours and separate simulated forecasts from verified actuals.",
                reason="Frequent checkpointing catches reach plateaus and creative drop-offs before budget is exhausted.",
                expected_impact="Estimated: 10% to 20% lower wasted spend via early pacing corrections.",
            )
        )
        return _ReachOptimizationNarrative(
            root_cause_summary=default_root_cause,
            recommendations=recs,
        )

    llm_result = get_llm_gateway().generate_structured(
        system_instruction=(
            "You are the Analytics & Optimization Agent in MarketMind AI. "
            "Diagnose low target audience reach and return actionable, metric-grounded recommendations. "
            "Every expected_impact MUST start with 'Estimated:' and never claim guaranteed or real ad-platform results."
        ),
        prompt=(
            f"Business: {payload.business_name} ({payload.industry}) in {payload.location}\n"
            f"Products: {payload.products}\n"
            f"Target Audience: {payload.target_audience}\n"
            f"Goal: {payload.campaign_goal}\n"
            f"Metrics: Audience Reach={reach_pct:.1f}% ({payload.audience_reached}/{payload.target_audience_size}, target {payload.target_reach_pct:.1f}%), "
            f"Impressions={payload.impressions}/{payload.target_impressions}, Clicks={payload.clicks}/{payload.target_clicks}, "
            f"CTR={ctr_pct:.2f}% (target {payload.target_ctr_pct:.2f}%), "
            f"Enquiries={payload.customer_enquiries}/{payload.target_enquiries}, "
            f"Budget Spent=₹{payload.budget_spent:,.0f}/₹{payload.total_budget:,.0f}.\n"
            f"Detected Problems: {'; '.join(detected_problems) or 'None'}"
        ),
        schema=_ReachOptimizationNarrative,
        offline_builder=_rule_based_recommendations,
    )

    is_fallback = llm_result.provider == "offline"
    generation_source: Literal["llm", "rule_based_fallback"] = (
        "rule_based_fallback" if is_fallback else "llm"
    )
    generation_note = (
        "Rule-based diagnostic fallback (LLM provider unavailable or offline mode). Not LLM-generated."
        if is_fallback
        else f"Generated by {llm_result.provider.upper()} ({llm_result.model}) from current campaign metrics."
    )

    # Simulated Before vs After projection (strictly SIMULATED PROJECTION – NOT ACTUAL RESULTS)
    projected_reach_pct = round(
        max(reach_pct, min(100.0, payload.target_reach_pct * 0.92)), 1
    )
    projected_impressions = max(payload.impressions, int(round(payload.target_impressions * 0.92)))
    projected_ctr_pct = round(min(payload.target_ctr_pct, max(ctr_pct, payload.target_ctr_pct * 0.925)), 2)
    projected_clicks = max(payload.clicks, int(round(projected_impressions * (projected_ctr_pct / 100.0))))
    enquiry_per_click = (payload.customer_enquiries / payload.clicks) if payload.clicks > 0 else 0.16
    projected_enquiries = max(
        payload.customer_enquiries,
        min(payload.target_enquiries, int(round(projected_clicks * max(enquiry_per_click, 0.18)))),
    )
    projected_budget_spent = max(payload.budget_spent, round(payload.total_budget * 0.95, 2))

    reach_delta = projected_reach_pct - reach_pct
    ctr_delta = projected_ctr_pct - ctr_pct

    before_after = [
        BeforeAfterMetricRow(
            metric="Audience Reach (%)",
            before_value=f"{reach_pct:.1f}%",
            before_numeric=reach_pct,
            after_projected_value=f"{projected_reach_pct:.1f}%",
            after_projected_numeric=projected_reach_pct,
            delta_display=f"{reach_delta:+.1f} pp (est.)",
        ),
        BeforeAfterMetricRow(
            metric="Impressions",
            before_value=f"{payload.impressions:,}",
            before_numeric=float(payload.impressions),
            after_projected_value=f"{projected_impressions:,}",
            after_projected_numeric=float(projected_impressions),
            delta_display=f"{projected_impressions - payload.impressions:+,} (est.)",
        ),
        BeforeAfterMetricRow(
            metric="Clicks",
            before_value=f"{payload.clicks:,}",
            before_numeric=float(payload.clicks),
            after_projected_value=f"{projected_clicks:,}",
            after_projected_numeric=float(projected_clicks),
            delta_display=f"{projected_clicks - payload.clicks:+,} (est.)",
        ),
        BeforeAfterMetricRow(
            metric="Click-Through Rate (CTR)",
            before_value=f"{ctr_pct:.2f}%",
            before_numeric=ctr_pct,
            after_projected_value=f"{projected_ctr_pct:.2f}%",
            after_projected_numeric=projected_ctr_pct,
            delta_display=f"{ctr_delta:+.2f} pp (est.)",
        ),
        BeforeAfterMetricRow(
            metric="Customer Enquiries",
            before_value=f"{payload.customer_enquiries:,}",
            before_numeric=float(payload.customer_enquiries),
            after_projected_value=f"{projected_enquiries:,}",
            after_projected_numeric=float(projected_enquiries),
            delta_display=f"{projected_enquiries - payload.customer_enquiries:+,} (est.)",
        ),
        BeforeAfterMetricRow(
            metric="Budget Spent",
            before_value=f"₹{payload.budget_spent:,.0f}",
            before_numeric=payload.budget_spent,
            after_projected_value=f"₹{projected_budget_spent:,.0f}",
            after_projected_numeric=projected_budget_spent,
            delta_display=f"+₹{projected_budget_spent - payload.budget_spent:,.0f} (est.)",
        ),
    ]

    return ReachOptimizationResponse(
        generation_source=generation_source,
        generation_note=generation_note,
        business_profile={
            "business_name": payload.business_name,
            "industry": payload.industry,
            "location": payload.location,
            "products": payload.products,
            "target_audience": payload.target_audience,
            "campaign_goal": payload.campaign_goal,
            "campaign_duration_days": payload.campaign_duration_days,
            "total_budget": payload.total_budget,
            "target_audience_size": payload.target_audience_size,
        },
        metrics=metrics,
        detected_problems=detected_problems,
        root_cause_summary=llm_result.data.root_cause_summary,
        recommendations=llm_result.data.recommendations,
        before_after_comparison=before_after,
    )


def evaluate_brief_analytics_readiness(
    brief: dict[str, Any],
    actual_rows: list[dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """
    Pass the saved Campaign Brief and Business Analysis results to the Analytics & Optimization Agent.
    Never invents reach, impressions, clicks, CTR, enquiries, or ad spend before campaign execution.
    """
    analysis = brief.get("analysis") or {}
    budget_analysis = analysis.get("budget_analysis") or {}
    goal_analysis = analysis.get("campaign_goal_analysis") or {}
    audience_analysis = analysis.get("target_audience_analysis") or {}
    strategy = analysis.get("suggested_campaign_strategy") or {}

    total_budget = float(brief.get("total_budget", 0.0))
    duration_days = max(1, int(brief.get("campaign_duration_days", 30)))
    target_conversions = max(1, int(brief.get("target_conversions", 1)))
    daily_budget = float(budget_analysis.get("daily_campaign_budget", round(total_budget / duration_days, 2)))
    required_daily = float(
        goal_analysis.get("required_daily_conversions", round(target_conversions / duration_days, 2))
    )

    real_rows = [r for r in (actual_rows or []) if r.get("data_status") == "REAL"]
    if not real_rows:
        return {
            "campaign_id": brief.get("campaign_id"),
            "business_name": brief.get("business_name", ""),
            "has_actual_performance_data": False,
            "actual_performance_status": "Not yet collected — awaiting campaign execution",
            "missing_performance_metrics": [
                "Audience Reach (unique users & %)",
                "Impressions",
                "Clicks",
                "Click-Through Rate (CTR)",
                "Customer Enquiries / Leads / Conversions",
                "Actual Advertising Spend",
            ],
            "campaign_targets": {
                "total_budget": total_budget,
                "daily_budget": daily_budget,
                "campaign_duration_days": duration_days,
                "target_conversions": target_conversions,
                "required_daily_conversions": required_daily,
                "recommended_platforms": strategy.get("recommended_platforms", []),
            },
            "audience_context": audience_analysis.get("definition_assessment", ""),
            "optimization_recommendations": [
                rec.get("recommendation", "")
                for rec in (analysis.get("ai_recommendations") or [])
                if rec.get("recommendation")
            ],
            "data_distinction_note": (
                "Actual Performance Data is currently unavailable (campaign not executed). "
                "Campaign Targets and AI Recommendations are derived solely from your Campaign Brief and Business Analysis."
            ),
        }

    kpis = compute_kpis_from_rows(
        real_rows,
        total_budget=total_budget,
        target_registrations=target_conversions,
        duration_days=duration_days,
        reporting_period=f"Verified Actuals (Day 1–{duration_days})",
        data_status="REAL",
    )
    impressions = sum(int(r.get("impressions", 0)) for r in real_rows)
    clicks = sum(int(r.get("clicks", 0)) for r in real_rows)
    conversions = sum(int(r.get("registrations", 0)) for r in real_rows)
    ctr = round((clicks / impressions) * 100.0, 2) if impressions > 0 else None

    detected_issues: list[str] = []
    if ctr is not None and ctr < 3.0:
        detected_issues.append(f"Low CTR detected ({ctr:.2f}% vs 3.00% baseline target).")
    if conversions < target_conversions:
        detected_issues.append(
            f"Conversions ({conversions}) are below campaign target ({target_conversions})."
        )

    return {
        "campaign_id": brief.get("campaign_id"),
        "business_name": brief.get("business_name", ""),
        "has_actual_performance_data": True,
        "actual_performance_status": f"Verified Actuals recorded ({len(real_rows)} row(s))",
        "missing_performance_metrics": [],
        "campaign_targets": {
            "total_budget": total_budget,
            "daily_budget": daily_budget,
            "campaign_duration_days": duration_days,
            "target_conversions": target_conversions,
            "required_daily_conversions": required_daily,
            "recommended_platforms": strategy.get("recommended_platforms", []),
        },
        "observed_kpis": [k.model_dump() for k in kpis],
        "detected_issues": detected_issues,
        "optimization_recommendations": [
            rec.get("recommendation", "")
            for rec in (analysis.get("ai_recommendations") or [])
            if rec.get("recommendation")
        ],
        "data_distinction_note": "Observed KPIs are computed strictly from Verified Actuals (REAL) rows.",
    }


def compute_campaign_reach_overview(
    state: dict[str, Any],
    rows: list[dict[str, Any]],
    *,
    data_status: Literal["SIMULATED", "REAL"],
) -> CampaignReachOverview:
    """
    Compute campaign-specific Target Audience, People Reached, Target Reach %, and Remaining Target.
    Never fabricates verified actual reach; returns reach_available=False when reach data is missing.
    """
    target_audience_label = str(state.get("target_audience") or "Target audience").strip()
    target_registrations = max(1, int(state.get("target_registrations", 100)))
    raw_target_size = state.get("target_audience_size")
    target_audience_size = (
        int(raw_target_size)
        if raw_target_size is not None and int(raw_target_size) > 0
        else max(1000, target_registrations * 100)
    )

    explicit_reach = [
        int(r["people_reached"])
        for r in rows
        if r.get("people_reached") is not None and int(r["people_reached"]) >= 0
    ]

    people_reached: int | None = None
    if explicit_reach:
        people_reached = sum(explicit_reach)
    elif data_status == "SIMULATED" and rows:
        total_impressions = sum(int(r.get("impressions", 0)) for r in rows)
        if total_impressions > 0:
            people_reached = min(target_audience_size, max(1, round(total_impressions / 1.4)))

    label = "VERIFIED ACTUAL" if data_status == "REAL" else "SIMULATED"
    if people_reached is None:
        return CampaignReachOverview(
            target_audience_label=target_audience_label,
            target_audience_size=target_audience_size,
            people_reached=None,
            target_reach_pct=None,
            remaining_target_audience=None,
            reach_available=False,
            data_status=data_status,
            data_label=label,
            status_message="Reach data unavailable",
        )

    target_reach_pct = round((people_reached / target_audience_size) * 100.0, 2)
    remaining_target = max(0, target_audience_size - people_reached)
    status_message = (
        "Computed from verified actual reach metrics."
        if data_status == "REAL"
        else "Estimated from simulated campaign impressions (average frequency 1.4x)."
    )
    return CampaignReachOverview(
        target_audience_label=target_audience_label,
        target_audience_size=target_audience_size,
        people_reached=people_reached,
        target_reach_pct=target_reach_pct,
        remaining_target_audience=remaining_target,
        reach_available=True,
        data_status=data_status,
        data_label=label,
        status_message=status_message,
    )
