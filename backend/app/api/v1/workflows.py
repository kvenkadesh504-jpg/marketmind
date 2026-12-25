"""Workflow orchestration, Human Approval checkpoint, and analytics endpoints."""

from __future__ import annotations

from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.agents.analytics_optimizer_agent import separate_forecast_and_actual_rows
from app.api.deps import get_app_settings
from app.config.settings import Settings
from app.database.db import get_workflow_run, list_workflow_runs
from app.models.schemas import (
    ApprovalActionRequest,
    BusinessGoalInput,
    FinalMarketingReport,
    KpiSummaryItem,
    WorkflowAnalyticsResponse,
    WorkflowRunDetailResponse,
    WorkflowRunListResponse,
    WorkflowRunSummary,
)
from app.orchestration.graph import resume_workflow_after_approval, run_marketing_workflow

router = APIRouter(prefix="/workflows", tags=["workflows"])


def _state_to_detail_response(run_id: str, state: dict[str, Any]) -> WorkflowRunDetailResponse:
    return WorkflowRunDetailResponse(
        run_id=run_id,
        business_name=str(state.get("business_name", "")),
        location=str(state.get("location", "")),
        campaign_goal=str(state.get("campaign_goal", "")),
        campaign_duration_days=int(state.get("campaign_duration_days", 30)),
        total_budget=float(state.get("total_budget", 0.0)),
        target_registrations=int(state.get("target_registrations", 200)),
        approval_status=state.get("approval_status", "PENDING"),
        workflow_status=str(state.get("workflow_status", "UNKNOWN")),
        campaign_status=str(state.get("campaign_status", "NOT_STARTED")),
        data_status="SIMULATED",
        execution_trace=list(state.get("execution_trace") or []),
        research_output=dict(state.get("research_output") or {}),
        customer_output=dict(state.get("customer_output") or {}),
        strategy_output=dict(state.get("strategy_output") or {}),
        content_output=dict(state.get("content_output") or {}),
        campaign_plan_output=dict(state.get("campaign_plan_output") or {}),
        brand_guard_output=dict(state.get("brand_guard_output") or {}),
        execution_output=dict(state.get("execution_output") or {}),
        analytics_output=dict(state.get("analytics_output") or {}),
        feedback_to_strategy=str(state.get("feedback_to_strategy") or ""),
        final_report=dict(state.get("final_report") or {}),
        errors=list(state.get("errors") or []),
    )


@router.post("/run", response_model=WorkflowRunDetailResponse, status_code=status.HTTP_201_CREATED)
def start_workflow(
    payload: BusinessGoalInput,
    settings: Settings = Depends(get_app_settings),
) -> WorkflowRunDetailResponse:
    """Start the six-agent LangGraph workflow and persist results to SQLite."""
    run_id, final_state = run_marketing_workflow(
        payload,
        persist=True,
        db_path=settings.database_path,
    )
    return _state_to_detail_response(run_id, final_state)


@router.get("", response_model=WorkflowRunListResponse)
def get_workflow_runs(
    limit: int = Query(default=20, ge=1, le=100),
    settings: Settings = Depends(get_app_settings),
) -> WorkflowRunListResponse:
    """List persisted workflow runs ordered newest first."""
    rows = list_workflow_runs(limit=limit, db_path=settings.database_path)
    summaries = [WorkflowRunSummary(**row) for row in rows]
    return WorkflowRunListResponse(runs=summaries, total=len(summaries))


@router.get("/{run_id}", response_model=WorkflowRunDetailResponse)
def get_workflow_status(
    run_id: str,
    settings: Settings = Depends(get_app_settings),
) -> WorkflowRunDetailResponse:
    """Retrieve workflow status, execution trace, six agent outputs, and final report."""
    record = get_workflow_run(run_id, db_path=settings.database_path)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow run not found.")
    return _state_to_detail_response(run_id, record["state"])


@router.post("/{run_id}/approval", response_model=WorkflowRunDetailResponse)
def submit_human_approval(
    run_id: str,
    body: ApprovalActionRequest,
    settings: Settings = Depends(get_app_settings),
) -> WorkflowRunDetailResponse:
    """Submit Human Approval decision; PENDING, REJECTED, and REVISION_REQUESTED never execute campaigns."""
    updated_state = resume_workflow_after_approval(
        run_id,
        body.decision,
        feedback_note=body.feedback_note,
        persist=True,
        db_path=settings.database_path,
    )
    if updated_state is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow run not found.")
    return _state_to_detail_response(run_id, updated_state)


@router.get("/{run_id}/analytics", response_model=WorkflowAnalyticsResponse)
def get_workflow_analytics(
    run_id: str,
    data_status: Literal["SIMULATED", "REAL"] = Query(default="SIMULATED"),
    settings: Settings = Depends(get_app_settings),
) -> WorkflowAnalyticsResponse:
    """Return strictly separated Forecast (SIMULATED) or Verified Actual (REAL) analytics."""
    record = get_workflow_run(run_id, db_path=settings.database_path)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow run not found.")

    state = record["state"]
    execution_output = state.get("execution_output") or {}
    separated = separate_forecast_and_actual_rows(execution_output.get("simulated_rows") or [])
    forecast_count = len(separated["forecast_rows"])
    actual_count = len(separated["actual_rows"])
    duration = int(state.get("campaign_duration_days", 30))

    if data_status == "REAL":
        return WorkflowAnalyticsResponse(
            run_id=run_id,
            data_status="REAL",
            data_label="Verified Actuals",
            reporting_period=f"Verified Actuals (Day 1–{duration})",
            forecast_rows_count=forecast_count,
            actual_rows_count=actual_count,
            kpis=[],
            ab_test_assessment="No verified live A/B conversion records available yet.",
            optimization_recommendations=[],
            feedback_to_strategy="",
        )

    analytics_output = state.get("analytics_output") or {}
    if not analytics_output:
        return WorkflowAnalyticsResponse(
            run_id=run_id,
            data_status="SIMULATED",
            data_label="Forecast / Estimated Results",
            reporting_period=f"Forecast Period (Day 1–{duration})",
            forecast_rows_count=forecast_count,
            actual_rows_count=actual_count,
            kpis=[],
            ab_test_assessment="Forecast analytics awaiting Human Approval.",
            optimization_recommendations=[],
            feedback_to_strategy="",
        )

    kpis = [KpiSummaryItem(**item) for item in analytics_output.get("kpis", [])]
    return WorkflowAnalyticsResponse(
        run_id=run_id,
        data_status="SIMULATED",
        data_label="Forecast / Estimated Results",
        reporting_period=str(analytics_output.get("reporting_period", f"Forecast Period (Day 1–{duration})")),
        forecast_rows_count=int(analytics_output.get("forecast_rows_count", forecast_count)),
        actual_rows_count=int(analytics_output.get("actual_rows_count", actual_count)),
        kpis=kpis,
        ab_test_assessment=str(analytics_output.get("ab_test_assessment", "")),
        optimization_recommendations=list(analytics_output.get("optimization_recommendations") or []),
        feedback_to_strategy=str(analytics_output.get("feedback_to_strategy") or ""),
    )


@router.get("/{run_id}/report", response_model=FinalMarketingReport)
def get_workflow_report(
    run_id: str,
    settings: Settings = Depends(get_app_settings),
) -> FinalMarketingReport:
    """Retrieve the structured Campaign Intelligence Report for a workflow run."""
    record = get_workflow_run(run_id, db_path=settings.database_path)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow run not found.")
    report_data = record.get("final_report") or {}
    return FinalMarketingReport(**report_data)
