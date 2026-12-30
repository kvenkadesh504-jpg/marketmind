"""LangGraph workflow connecting the six specialized MarketMind AI agents."""

from __future__ import annotations

from pathlib import Path
from typing import Any

from langgraph.graph import END, START, StateGraph

from app.agents import (
    run_analytics_optimizer_agent,
    run_content_agent,
    run_customer_agent,
    run_execution_agent,
    run_research_agent,
    run_strategy_agent,
)
from app.database import get_workflow_run, save_workflow_run
from app.models.schemas import BusinessGoalInput
from app.orchestration.state import MarketingWorkflowState
from app.orchestration.supervisor import (
    create_initial_state,
    execute_node_safely,
    route_after_human_approval,
)
from app.services import build_final_marketing_report, validate_content_with_brand_guard
from app.services.campaign_planner import build_campaign_plan


def _market_research_node(state: MarketingWorkflowState) -> dict[str, Any]:
    return execute_node_safely(
        "Market Research Agent",
        state,
        lambda s: {"research_output": run_research_agent(dict(s))},
    )


def _customer_intelligence_node(state: MarketingWorkflowState) -> dict[str, Any]:
    def _run(s: MarketingWorkflowState) -> dict[str, Any]:
        customer_output = run_customer_agent(dict(s))
        return {
            "customer_output": customer_output,
            "personas": list(customer_output.get("personas", [])),
        }

    return execute_node_safely("Customer Intelligence Agent", state, _run)


def _marketing_strategy_node(state: MarketingWorkflowState) -> dict[str, Any]:
    return execute_node_safely(
        "Marketing Strategy Agent",
        state,
        lambda s: {"strategy_output": run_strategy_agent(dict(s))},
    )


def _creative_content_node(state: MarketingWorkflowState) -> dict[str, Any]:
    return execute_node_safely(
        "Creative Content Agent",
        state,
        lambda s: {"content_output": run_content_agent(dict(s))},
    )


def _campaign_planning_node(state: MarketingWorkflowState) -> dict[str, Any]:
    return execute_node_safely(
        "Campaign Planning Service",
        state,
        lambda s: {"campaign_plan_output": build_campaign_plan(dict(s))},
    )


def _collect_brand_guard_reasons(brand_guard_output: dict[str, Any], target_decision: str) -> list[str]:
    reasons: list[str] = []
    for check in brand_guard_output.get("checks", []):
        if check.get("decision") == target_decision:
            for reason in check.get("reasons", []):
                cleaned = str(reason).strip()
                if cleaned and cleaned not in reasons:
                    reasons.append(cleaned)
    return reasons


def _brand_guard_node(state: MarketingWorkflowState) -> dict[str, Any]:
    def _run(s: MarketingWorkflowState) -> dict[str, Any]:
        content_output = dict(s.get("content_output") or {})
        brand_guard_output = validate_content_with_brand_guard(
            content_output,
            retrieved_chunks=content_output.get("retrieved_sources"),
            prohibited_claims=list(s.get("prohibited_claims") or []),
            approved_claims=list(s.get("approved_claims") or []),
        )
        return {
            "brand_guard_output": brand_guard_output,
            "review_reasons": _collect_brand_guard_reasons(brand_guard_output, "REVIEW"),
        }

    return execute_node_safely("Brand Guard Validation", state, _run)


def _human_approval_node(state: MarketingWorkflowState) -> dict[str, Any]:
    def _run(s: MarketingWorkflowState) -> dict[str, Any]:
        approval = str(s.get("approval_status", "PENDING"))
        brand_guard_output = s.get("brand_guard_output") or {}
        brand_guard_status = str(brand_guard_output.get("overall_status", "REVIEW"))
        review_reasons = _collect_brand_guard_reasons(brand_guard_output, "REVIEW")
        feedback_note = str(s.get("approval_feedback_note") or "").strip()

        # Brand Guard REJECT is non-overridable by Human Approval.
        if brand_guard_status == "REJECT":
            return {
                "campaign_status": "PAUSED_REJECTED",
                "workflow_status": "AWAITING_HUMAN_APPROVAL",
                "execution_output": {},
                "analytics_output": {},
                "feedback_to_strategy": "",
                "review_reasons": review_reasons,
                "review_override_acknowledged": False,
                "approval_feedback_note": feedback_note
                or "Blocked by Brand Guard REJECT: Human Approval cannot override REJECT.",
            }

        if approval == "APPROVED":
            plan_output = s.get("campaign_plan_output") or {}
            if plan_output and plan_output.get("status") != "READY":
                return {
                    "campaign_status": "PAUSED_PLAN_INVALID",
                    "workflow_status": "AWAITING_HUMAN_APPROVAL",
                    "execution_output": {},
                    "analytics_output": {},
                    "feedback_to_strategy": "",
                    "review_reasons": list(plan_output.get("issues") or []),
                    "review_override_acknowledged": False,
                    "approval_feedback_note": feedback_note
                    or "Blocked by Campaign Planning Service: resolve plan validation issues before execution.",
                }
            is_review_override = brand_guard_status == "REVIEW"
            return {
                "campaign_status": "READY_FOR_SIMULATION",
                "review_reasons": review_reasons,
                "review_override_acknowledged": is_review_override,
                "approval_feedback_note": feedback_note,
            }

        return {
            "campaign_status": f"PAUSED_{approval}",
            "workflow_status": "AWAITING_HUMAN_APPROVAL",
            "review_reasons": review_reasons,
            "review_override_acknowledged": False,
            "approval_feedback_note": feedback_note,
        }

    updates = execute_node_safely("Human Approval Checkpoint", state, _run)
    if not updates.get("errors"):
        approval = str(state.get("approval_status", "PENDING"))
        brand_guard_output = state.get("brand_guard_output") or {}
        brand_guard_status = str(brand_guard_output.get("overall_status", "REVIEW"))
        trace = list(updates.get("execution_trace") or [])
        ts = trace[-1]["timestamp"] if trace else ""
        if brand_guard_status == "REJECT" and approval == "APPROVED":
            trace.append(
                {
                    "stage": "Human Approval Override Blocked",
                    "status": "COMPLETED",
                    "timestamp": ts,
                    "detail": (
                        "decision=APPROVED; review_override_acknowledged=False; "
                        "Human Approval cannot override Brand Guard REJECT. Correct content and rerun validation."
                    ),
                }
            )
            updates["execution_trace"] = trace
        elif brand_guard_status == "REVIEW" and approval == "APPROVED":
            reasons_text = "; ".join(updates.get("review_reasons") or [])
            note_text = str(updates.get("approval_feedback_note") or "")
            trace.append(
                {
                    "stage": "Human Approval Review Acknowledged",
                    "status": "COMPLETED",
                    "timestamp": ts,
                    "detail": (
                        f"decision={approval}; review_override_acknowledged=True; "
                        f"note={note_text}; reasons={reasons_text}"
                    ),
                }
            )
            updates["execution_trace"] = trace
    return updates


def _campaign_execution_node(state: MarketingWorkflowState) -> dict[str, Any]:
    def _run(s: MarketingWorkflowState) -> dict[str, Any]:
        execution_output = run_execution_agent(dict(s))
        return {
            "execution_output": execution_output,
            "campaign_status": str(execution_output.get("campaign_status", "SIMULATED_COMPLETED")),
        }

    return execute_node_safely("Campaign Execution Agent", state, _run)


def _analytics_optimization_node(state: MarketingWorkflowState) -> dict[str, Any]:
    return execute_node_safely(
        "Analytics & Optimization Agent",
        state,
        lambda s: {"analytics_output": run_analytics_optimizer_agent(dict(s))},
    )


def _feedback_to_strategy_node(state: MarketingWorkflowState) -> dict[str, Any]:
    def _run(s: MarketingWorkflowState) -> dict[str, Any]:
        analytics_output = s.get("analytics_output") or {}
        return {
            "feedback_to_strategy": str(analytics_output.get("feedback_to_strategy", "")),
        }

    return execute_node_safely("Feedback to Strategy", state, _run)


def _final_report_node(state: MarketingWorkflowState) -> dict[str, Any]:
    def _run(s: MarketingWorkflowState) -> dict[str, Any]:
        brand_guard_status = str((s.get("brand_guard_output") or {}).get("overall_status", "REVIEW"))
        plan_output = s.get("campaign_plan_output") or {}
        plan_invalid = bool(plan_output) and plan_output.get("status") != "READY"
        status = (
            "FAILED"
            if s.get("errors")
            else "AWAITING_HUMAN_APPROVAL"
            if brand_guard_status == "REJECT" or plan_invalid
            else "COMPLETED"
            if s.get("approval_status") == "APPROVED"
            else "AWAITING_HUMAN_APPROVAL"
        )
        updated = dict(s)
        updated["workflow_status"] = status
        report = build_final_marketing_report(updated)
        return {
            "workflow_status": status,
            "final_report": report,
        }

    return execute_node_safely("Final Marketing Report", state, _run)


def build_marketing_graph():
    """Compile the Day 1 MarketMind AI LangGraph StateGraph."""
    builder = StateGraph(MarketingWorkflowState)

    builder.add_node("market_research", _market_research_node)
    builder.add_node("customer_intelligence", _customer_intelligence_node)
    builder.add_node("marketing_strategy", _marketing_strategy_node)
    builder.add_node("creative_content", _creative_content_node)
    builder.add_node("campaign_planning", _campaign_planning_node)
    builder.add_node("brand_guard", _brand_guard_node)
    builder.add_node("human_approval", _human_approval_node)
    builder.add_node("campaign_execution", _campaign_execution_node)
    builder.add_node("analytics_optimization", _analytics_optimization_node)
    builder.add_node("feedback_to_strategy", _feedback_to_strategy_node)
    builder.add_node("final_report", _final_report_node)

    builder.add_edge(START, "market_research")
    for src, nxt in (
        ("market_research", "customer_intelligence"),
        ("customer_intelligence", "marketing_strategy"),
        ("marketing_strategy", "creative_content"),
        ("creative_content", "campaign_planning"),
        ("campaign_planning", "brand_guard"),
        ("brand_guard", "human_approval"),
    ):
        builder.add_conditional_edges(
            src,
            lambda s, _nxt=nxt: "final_report" if s.get("errors") else _nxt,
            {"final_report": "final_report", nxt: nxt},
        )

    builder.add_conditional_edges(
        "human_approval",
        route_after_human_approval,
        {
            "campaign_execution": "campaign_execution",
            "final_report": "final_report",
        },
    )

    builder.add_conditional_edges(
        "campaign_execution",
        lambda s: "final_report" if s.get("errors") else "analytics_optimization",
        {"final_report": "final_report", "analytics_optimization": "analytics_optimization"},
    )
    builder.add_conditional_edges(
        "analytics_optimization",
        lambda s: "final_report" if s.get("errors") else "feedback_to_strategy",
        {"final_report": "final_report", "feedback_to_strategy": "feedback_to_strategy"},
    )
    builder.add_edge("feedback_to_strategy", "final_report")
    builder.add_edge("final_report", END)

    return builder.compile()


def build_approval_resume_graph():
    """Compile the downstream LangGraph subgraph used when an existing run is APPROVED."""
    builder = StateGraph(MarketingWorkflowState)

    builder.add_node("human_approval", _human_approval_node)
    builder.add_node("campaign_execution", _campaign_execution_node)
    builder.add_node("analytics_optimization", _analytics_optimization_node)
    builder.add_node("feedback_to_strategy", _feedback_to_strategy_node)
    builder.add_node("final_report", _final_report_node)

    builder.add_edge(START, "human_approval")
    builder.add_conditional_edges(
        "human_approval",
        route_after_human_approval,
        {
            "campaign_execution": "campaign_execution",
            "final_report": "final_report",
        },
    )
    builder.add_conditional_edges(
        "campaign_execution",
        lambda s: "final_report" if s.get("errors") else "analytics_optimization",
        {"final_report": "final_report", "analytics_optimization": "analytics_optimization"},
    )
    builder.add_conditional_edges(
        "analytics_optimization",
        lambda s: "final_report" if s.get("errors") else "feedback_to_strategy",
        {"final_report": "final_report", "feedback_to_strategy": "feedback_to_strategy"},
    )
    builder.add_edge("feedback_to_strategy", "final_report")
    builder.add_edge("final_report", END)

    return builder.compile()


def build_revision_rerun_graph():
    """Compile the revision subgraph: regenerate copy, revalidate plan & Brand Guard, then pause at approval."""
    builder = StateGraph(MarketingWorkflowState)

    builder.add_node("creative_content", _creative_content_node)
    builder.add_node("campaign_planning", _campaign_planning_node)
    builder.add_node("brand_guard", _brand_guard_node)
    builder.add_node("human_approval", _human_approval_node)
    builder.add_node("final_report", _final_report_node)

    builder.add_edge(START, "creative_content")
    for src, nxt in (
        ("creative_content", "campaign_planning"),
        ("campaign_planning", "brand_guard"),
        ("brand_guard", "human_approval"),
    ):
        builder.add_conditional_edges(
            src,
            lambda s, _nxt=nxt: "final_report" if s.get("errors") else _nxt,
            {"final_report": "final_report", nxt: nxt},
        )
    builder.add_edge("human_approval", "final_report")
    builder.add_edge("final_report", END)

    return builder.compile()


def run_marketing_workflow(
    goal_input: BusinessGoalInput,
    *,
    persist: bool = True,
    db_path: Path | None = None,
) -> tuple[str, dict[str, Any]]:
    """Execute the compiled LangGraph workflow and optionally save results to SQLite."""
    initial_state = create_initial_state(goal_input)
    run_id = str(initial_state["run_id"])

    graph = build_marketing_graph()
    final_state = dict(graph.invoke(initial_state))

    if persist:
        save_workflow_run(run_id=run_id, state=final_state, db_path=db_path)

    return run_id, final_state


def resume_workflow_after_approval(
    run_id: str,
    decision: str,
    *,
    feedback_note: str | None = None,
    persist: bool = True,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    """Apply a Human Approval checkpoint decision to an existing workflow run."""
    record = get_workflow_run(run_id, db_path=db_path)
    if record is None:
        return None

    existing_state = dict(record["state"])
    previous_status = str(existing_state.get("approval_status", "PENDING"))

    # Prevent duplicate simulated execution only when the run is already COMPLETED.
    if (
        decision == "APPROVED"
        and existing_state.get("workflow_status") == "COMPLETED"
        and existing_state.get("campaign_status") == "SIMULATED_COMPLETED"
        and previous_status == "APPROVED"
        and existing_state.get("execution_output")
    ):
        return existing_state

    # Allow recovery after an interruption or node failure by clearing stale errors.
    if existing_state.get("errors"):
        existing_state["errors"] = []
        trace = list(existing_state.get("execution_trace") or [])
        ts = trace[-1]["timestamp"] if trace else ""
        trace.append(
            {
                "stage": "Workflow Recovery Initiated",
                "status": "COMPLETED",
                "timestamp": ts,
                "detail": f"Recovering failed/interrupted run with decision={decision}.",
            }
        )
        existing_state["execution_trace"] = trace

    # Permanent rejection lock: once REJECTED, a campaign cannot be approved or resumed.
    if previous_status == "REJECTED" and decision != "REJECTED":
        trace = list(existing_state.get("execution_trace") or [])
        ts = trace[-1]["timestamp"] if trace else ""
        trace.append(
            {
                "stage": "Human Approval Permanently Blocked",
                "status": "FAILED",
                "timestamp": ts,
                "detail": (
                    f"action={decision}; previous_status={previous_status}; new_status=REJECTED; "
                    f"note={feedback_note or ''}; Rejected campaigns are permanently blocked."
                ),
            }
        )
        existing_state["execution_trace"] = trace
        if persist:
            save_workflow_run(run_id=run_id, state=existing_state, db_path=db_path)
        return existing_state

    existing_state["approval_status"] = decision
    if feedback_note is not None:
        existing_state["approval_feedback_note"] = feedback_note

    brand_guard_status = str((existing_state.get("brand_guard_output") or {}).get("overall_status", "REVIEW"))
    if decision != "APPROVED" or brand_guard_status == "REJECT":
        existing_state["execution_output"] = {}
        existing_state["analytics_output"] = {}
        existing_state["feedback_to_strategy"] = ""
        existing_state["review_override_acknowledged"] = False

    if decision == "REVISION_REQUESTED":
        revision_graph = build_revision_rerun_graph()
        updated_state = dict(revision_graph.invoke(existing_state))
    else:
        resume_graph = build_approval_resume_graph()
        updated_state = dict(resume_graph.invoke(existing_state))

    # Append structured transition audit metadata to execution_trace.
    trace = list(updated_state.get("execution_trace") or [])
    ts = trace[-1]["timestamp"] if trace else ""
    trace.append(
        {
            "stage": "Human Approval Decision Recorded",
            "status": "COMPLETED",
            "timestamp": ts,
            "detail": (
                f"action={decision}; previous_status={previous_status}; "
                f"new_status={updated_state.get('approval_status')}; "
                f"note={feedback_note or ''}; "
                f"review_override_acknowledged={bool(updated_state.get('review_override_acknowledged', False))}"
            ),
        }
    )
    updated_state["execution_trace"] = trace

    if persist:
        save_workflow_run(run_id=run_id, state=updated_state, db_path=db_path)

    return updated_state
