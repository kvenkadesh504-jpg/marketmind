"""Supervisor helpers for safe node execution, state setup, and checkpoint routing."""

from __future__ import annotations

import time
from datetime import datetime, timezone
from typing import Any, Callable
from uuid import uuid4

from app.models.schemas import BusinessGoalInput
from app.orchestration.state import MarketingWorkflowState
from app.services.llm_gateway import sanitize_secret_text


def create_initial_state(goal_input: BusinessGoalInput, run_id: str | None = None) -> MarketingWorkflowState:
    """Create typed initial shared state from a validated BusinessGoalInput."""
    resolved_run_id = run_id or f"run_{uuid4().hex[:10]}"
    return MarketingWorkflowState(
        run_id=resolved_run_id,
        business_name=goal_input.business_name,
        industry=goal_input.industry,
        product_or_offer=goal_input.product_or_offer,
        location=goal_input.location,
        target_audience=goal_input.target_audience,
        personas=[],
        campaign_goal=goal_input.campaign_goal,
        campaign_duration_days=goal_input.campaign_duration_days,
        total_budget=goal_input.total_budget,
        target_registrations=goal_input.target_registrations,
        primary_conversion=goal_input.primary_conversion,
        secondary_conversion=goal_input.secondary_conversion,
        brand_tone=goal_input.brand_tone,
        approved_claims=list(goal_input.approved_claims),
        prohibited_claims=list(goal_input.prohibited_claims),
        custom_brand_notes=goal_input.custom_brand_notes,
        prior_feedback=goal_input.prior_feedback,
        parent_run_id=goal_input.parent_run_id,
        campaign_id=goal_input.campaign_id,
        business_analysis=goal_input.business_analysis,
        research_output={},
        customer_output={},
        strategy_output={},
        content_output={},
        campaign_plan_output={},
        brand_guard_output={},
        campaign_status="NOT_STARTED",
        execution_output={},
        analytics_output={},
        actual_rows=[],
        feedback_to_strategy="",
        final_report={},
        # Phase 0: Every new run must start in PENDING and stop at Human Approval.
        approval_status="PENDING",
        approval_feedback_note="",
        review_reasons=[],
        review_override_acknowledged=False,
        workflow_status="RUNNING",
        execution_trace=[],
        errors=[],
    )


def execute_node_safely(
    stage_name: str,
    state: MarketingWorkflowState,
    fn: Callable[[MarketingWorkflowState], dict[str, Any]],
) -> dict[str, Any]:
    """Run a workflow stage with structured trace logging and error capture."""
    trace = list(state.get("execution_trace") or [])
    errors = list(state.get("errors") or [])
    started = datetime.now(timezone.utc).isoformat()
    t0 = time.perf_counter()

    try:
        updates = fn(state)
        duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        trace.append(
            {
                "stage": stage_name,
                "status": "COMPLETED",
                "timestamp": started,
                "duration_ms": duration_ms,
            }
        )
        updates["execution_trace"] = trace
        return updates
    except Exception as exc:  # noqa: BLE001
        duration_ms = round((time.perf_counter() - t0) * 1000.0, 2)
        message = sanitize_secret_text(f"{stage_name} failed: {exc}")
        errors.append(message)
        trace.append(
            {
                "stage": stage_name,
                "status": "FAILED",
                "timestamp": started,
                "duration_ms": duration_ms,
            }
        )
        return {
            "errors": errors,
            "execution_trace": trace,
            "workflow_status": "FAILED",
        }


def route_after_human_approval(state: MarketingWorkflowState) -> str:
    """
    Conditional edge: only run simulated execution & analytics when:
    - no upstream errors exist,
    - Campaign Planning Service validated the plan as READY,
    - Brand Guard overall_status != REJECT (REJECT is non-overridable), and
    - Human Approval == APPROVED.
    """
    if state.get("errors"):
        return "final_report"
    plan_output = state.get("campaign_plan_output") or {}
    if plan_output and plan_output.get("status") != "READY":
        return "final_report"
    brand_guard_status = str((state.get("brand_guard_output") or {}).get("overall_status", "REVIEW"))
    if brand_guard_status == "REJECT":
        return "final_report"
    if state.get("approval_status") == "APPROVED":
        return "campaign_execution"
    return "final_report"
