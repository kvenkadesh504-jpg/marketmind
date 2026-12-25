"""Deterministic Campaign Planning Service (workflow validation service, NOT a 7th AI agent)."""

from __future__ import annotations

from typing import Any


def build_campaign_plan(state: dict[str, Any]) -> dict[str, Any]:
    """
    Validate budget allocation, schedule, channels, and creative A/B readiness
    before Brand Guard and Human Approval.
    """
    total_budget = float(state.get("total_budget", 0.0))
    duration_days = int(state.get("campaign_duration_days", 0))
    target_registrations = int(state.get("target_registrations", 0))
    strategy_output = state.get("strategy_output") or {}
    content_output = state.get("content_output") or {}

    channel_split = list(strategy_output.get("channel_split") or [])
    calendar_phases = list(strategy_output.get("calendar_phases") or [])
    variants = list(content_output.get("variants") or [])

    allocated = round(sum(float(ch.get("budget_inr", 0.0)) for ch in channel_split), 2)
    delta = round(allocated - total_budget, 2)
    pair_ids = {str(v.get("ab_pair_id") or "").strip() for v in variants if v.get("ab_pair_id")}

    issues: list[str] = []
    if total_budget < 0:
        issues.append("Proposed budget cannot be negative.")
    if duration_days < 1:
        issues.append("Campaign duration must be at least 1 day.")
    if not channel_split:
        issues.append("No marketing channels allocated by Marketing Strategy Agent.")
    if channel_split and total_budget > 0 and abs(delta) > max(5.0, total_budget * 0.02):
        issues.append(
            f"Channel allocation (₹{allocated:,.2f}) differs from proposed budget (₹{total_budget:,.2f}) by ₹{delta:+,.2f}."
        )
    if not variants:
        issues.append("No creative variants ready for Brand Guard validation.")
    if not calendar_phases:
        issues.append("No campaign schedule phases defined.")

    status = "READY" if not issues else "REVIEW_REQUIRED"
    readiness_note = (
        f"Campaign plan validated: {len(channel_split)} channels, {len(variants)} variants "
        f"({len(pair_ids)} A/B pairs), ₹{allocated:,.2f} / ₹{total_budget:,.2f} over {duration_days} days."
        if not issues
        else f"Campaign plan needs attention ({len(issues)} issue(s)) prior to launch."
    )

    return {
        "component_name": "Campaign Planning Service",
        "status": status,
        "budget_valid": total_budget >= 0 and (not channel_split or abs(delta) <= max(5.0, total_budget * 0.02)),
        "proposed_budget_inr": round(total_budget, 2),
        "total_allocated_inr": allocated,
        "budget_delta_inr": delta,
        "schedule_days": duration_days,
        "target_registrations": target_registrations,
        "channel_count": len(channel_split),
        "calendar_phase_count": len(calendar_phases),
        "variant_count": len(variants),
        "ab_pair_count": len(pair_ids),
        "issues": issues,
        "readiness_note": readiness_note,
        "execution_mode": "SIMULATION_ONLY",
    }
