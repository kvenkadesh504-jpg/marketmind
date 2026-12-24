"""Service to assemble the combined Final Marketing Report from workflow state."""

from __future__ import annotations

from typing import Any

from app.models.schemas import FinalMarketingReport, KpiSummaryItem


def build_final_marketing_report(state: dict[str, Any]) -> dict[str, Any]:
    """Assemble structured Final Marketing Report clearly stamped DEMO DATA."""
    business_name = str(state.get("business_name", "CodeUp Academy"))
    location = str(state.get("location", "Coimbatore, Tamil Nadu"))
    campaign_goal = str(state.get("campaign_goal", ""))
    duration_days = int(state.get("campaign_duration_days", 30))
    total_budget = float(state.get("total_budget", 10000.0))
    approval_status = state.get("approval_status", "PENDING")
    brand_guard_status = (state.get("brand_guard_output") or {}).get("overall_status", "REVIEW")
    analytics_output = state.get("analytics_output") or {}

    raw_kpis = analytics_output.get("kpis", [])
    kpis = [KpiSummaryItem(**item) for item in raw_kpis]
    recommendations = list(analytics_output.get("optimization_recommendations", []))
    if not recommendations:
        recommendations = [
            "Complete Human Approval checkpoint before releasing simulated or test campaign assets."
        ]

    executive_summary = (
        f"Campaign Intelligence Report for {business_name} ({location}): "
        f"Planned {duration_days}-day Campaign Preview targeting '{campaign_goal}' on ₹{total_budget:,.0f}. "
        f"Brand Guard status: {brand_guard_status}. Human Approval status: {approval_status}."
    )

    report = FinalMarketingReport(
        data_label="Campaign Intelligence Report",
        business_name=business_name,
        location=location,
        campaign_goal=campaign_goal,
        campaign_duration_days=duration_days,
        total_budget=total_budget,
        workflow_status=str(state.get("workflow_status", "COMPLETED")),
        approval_status=approval_status,
        brand_guard_status=brand_guard_status,
        executive_summary=executive_summary,
        kpis=kpis,
        recommendations=recommendations,
        disclaimer=(
            "Sample Business Profile & Forecast / Estimated Results: All performance figures are modeled estimates, "
            "not verified live campaign outcomes. No real advertising spend or automated emails occurred."
        ),
    )
    return report.model_dump()
