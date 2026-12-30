"""Service to assemble the combined Final Marketing Report from workflow state."""

from __future__ import annotations

from typing import Any

from app.models.schemas import FinalMarketingReport, KpiSummaryItem


def build_final_marketing_report(state: dict[str, Any]) -> dict[str, Any]:
    """Assemble structured Final Marketing Report with honest data provenance labels."""
    business_name = str(state.get("business_name") or "Business").strip()
    location = str(state.get("location") or "Target market").strip()
    campaign_goal = str(state.get("campaign_goal", ""))
    duration_days = int(state.get("campaign_duration_days", 30))
    total_budget = float(state.get("total_budget", 0.0))
    approval_status = state.get("approval_status", "PENDING")
    approval_feedback_note = str(state.get("approval_feedback_note") or "").strip()
    review_reasons = list(state.get("review_reasons") or [])
    review_override_acknowledged = bool(state.get("review_override_acknowledged", False))
    brand_guard_status = (state.get("brand_guard_output") or {}).get("overall_status", "REVIEW")
    analytics_output = state.get("analytics_output") or {}

    raw_kpis = analytics_output.get("kpis", [])
    kpis = [KpiSummaryItem(**item) for item in raw_kpis]
    recommendations = list(analytics_output.get("optimization_recommendations", []))
    if brand_guard_status == "REJECT":
        recommendations.insert(
            0,
            "Campaign execution is blocked by Brand Guard REJECT. Human Approval cannot override REJECT; "
            "correct prohibited content and rerun Brand Guard validation.",
        )
    elif review_override_acknowledged:
        reason_text = "; ".join(review_reasons) if review_reasons else "Brand Guard REVIEW items acknowledged"
        note_text = f" Note: {approval_feedback_note}." if approval_feedback_note else ""
        recommendations.append(
            f"Reviewer approved with warnings (REVIEW override acknowledged): {reason_text}.{note_text}"
        )
    elif not recommendations:
        recommendations = [
            "Complete Human Approval checkpoint before releasing simulated or test campaign assets."
        ]

    summary_suffix = ""
    if brand_guard_status == "REJECT":
        summary_suffix = "Execution blocked: Brand Guard REJECT cannot be overridden by Human Approval."
    elif review_override_acknowledged:
        summary_suffix = "Reviewer approved with warnings acknowledged."

    errors = list(state.get("errors") or [])
    if errors:
        executive_summary = (
            f"WORKFLOW FAILED for {business_name} ({location}):\n"
            f"Goal: {campaign_goal} ({duration_days} days)\n"
            f"Budget: ₹{total_budget:,.0f}\n"
            f"Result: Execution encountered an error ({errors[-1]}).\n"
            "Next Step: Review the error trace and retry recovery."
        )
    elif approval_status != "APPROVED" or brand_guard_status == "REJECT" or not kpis:
        executive_summary = (
            f"PRE-APPROVAL STRATEGY SUMMARY for {business_name} ({location}):\n"
            f"Goal: {campaign_goal} ({duration_days} days)\n"
            f"Budget: ₹{total_budget:,.0f}\n"
            f"Result: Brand Guard is {brand_guard_status}; Human Approval is {approval_status}. {summary_suffix}\n"
            "Next Step: Complete Human Approval before simulated execution and final analytics can run."
        )
    else:
        reg_kpi = next((k for k in kpis if k.kpi_name == "Registrations"), None)
        cpl_kpi = next((k for k in kpis if k.kpi_name == "Cost per Registration (CPL)"), None)
        result_line = (
            f"Forecast {reg_kpi.value_display} conversions at {cpl_kpi.value_display} CPL (simulated)"
            if reg_kpi and cpl_kpi
            else "Simulated campaign preview completed"
        )
        executive_summary = (
            f"FINAL EXECUTIVE ANALYTICS REPORT for {business_name} ({location}):\n"
            f"Goal: {campaign_goal} ({duration_days} days)\n"
            f"Budget: ₹{total_budget:,.0f}\n"
            f"Result: {result_line}. Brand Guard: {brand_guard_status}; Approval: {approval_status}. {summary_suffix}\n"
            "Next Step: Validate real performance on a controlled test budget and iterate strategy if needed."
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
            "Forecast / Estimated Results: All performance figures are modeled estimates, "
            "not verified live campaign outcomes. No real advertising spend or automated emails occurred."
        ),
    )
    return report.model_dump()
