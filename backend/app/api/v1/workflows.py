"""Workflow orchestration, Human Approval checkpoint, and analytics endpoints."""

from __future__ import annotations

import re
from typing import Any, Literal

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status

from app.agents.analytics_optimizer_agent import (
    _evaluate_ab_from_forecast_rows,
    compute_campaign_reach_overview,
    compute_kpis_from_rows,
    diagnose_and_optimize_reach,
    separate_forecast_and_actual_rows,
)
from app.api.deps import get_app_settings
from app.config.settings import Settings
from app.database.db import (
    get_campaign_brief,
    get_workflow_run,
    list_workflow_runs,
    save_workflow_run,
)
from app.models.schemas import (
    ActualPerformanceEntry,
    ApprovalActionRequest,
    BusinessGoalInput,
    FinalMarketingReport,
    IterateWorkflowRequest,
    KpiSummaryItem,
    ReachOptimizationInput,
    ReachOptimizationResponse,
    WorkflowAnalyticsResponse,
    WorkflowRunDetailResponse,
    WorkflowRunListResponse,
    WorkflowRunSummary,
)
from app.orchestration.graph import resume_workflow_after_approval, run_marketing_workflow
from app.services.pdf_report import build_report_pdf_bytes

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
        actual_rows=list(state.get("actual_rows") or []),
        parent_run_id=state.get("parent_run_id"),
        campaign_id=state.get("campaign_id"),
        business_analysis=state.get("business_analysis"),
        errors=list(state.get("errors") or []),
    )


@router.post("/run", response_model=WorkflowRunDetailResponse, status_code=status.HTTP_201_CREATED)
def start_workflow(
    payload: BusinessGoalInput,
    settings: Settings = Depends(get_app_settings),
) -> WorkflowRunDetailResponse:
    """Start the six-agent LangGraph workflow and persist results to SQLite."""
    resolved_payload = payload
    if payload.campaign_id and payload.business_analysis is None:
        saved_brief = get_campaign_brief(payload.campaign_id, db_path=settings.database_path)
        if saved_brief and saved_brief.get("analysis"):
            resolved_payload = payload.model_copy(
                update={"business_analysis": saved_brief["analysis"]}
            )

    run_id, final_state = run_marketing_workflow(
        resolved_payload,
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


@router.get("/analytics/low-reach-demo", response_model=ReachOptimizationResponse)
def get_low_reach_demo_analytics() -> ReachOptimizationResponse:
    """Return the Hari T-Shirt Store simulated low target audience reach diagnostic scenario."""
    return diagnose_and_optimize_reach(ReachOptimizationInput())


@router.post("/analytics/optimize-reach", response_model=ReachOptimizationResponse)
def analyze_and_optimize_reach(payload: ReachOptimizationInput) -> ReachOptimizationResponse:
    """Validate campaign reach metrics, detect bottlenecks, and generate AI optimization recommendations."""
    return diagnose_and_optimize_reach(payload)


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
    persisted_actuals = [
        row for row in (state.get("actual_rows") or []) if row.get("data_status") == "REAL"
    ]
    actual_rows = persisted_actuals or separated["actual_rows"]
    actual_count = len(actual_rows)
    duration = int(state.get("campaign_duration_days", 30))
    total_budget = float(state.get("total_budget", 0.0))
    target_registrations = int(state.get("target_registrations", 100))

    if data_status == "REAL":
        real_reach = compute_campaign_reach_overview(state, actual_rows, data_status="REAL")
        if not actual_rows:
            return WorkflowAnalyticsResponse(
                run_id=run_id,
                data_status="REAL",
                data_label="Verified Actuals",
                reporting_period=f"Verified Actuals (Day 1–{duration})",
                forecast_rows_count=forecast_count,
                actual_rows_count=0,
                kpis=[],
                ab_test_assessment="No verified live A/B conversion records available yet.",
                optimization_recommendations=[],
                feedback_to_strategy="",
                reach_overview=real_reach,
            )

        real_period = f"Verified Actuals (Day 1–{duration})"
        real_kpis = compute_kpis_from_rows(
            actual_rows,
            total_budget=total_budget,
            target_registrations=target_registrations,
            duration_days=duration,
            reporting_period=real_period,
            data_status="REAL",
        )
        real_ab = _evaluate_ab_from_forecast_rows(actual_rows)
        real_cpl = real_kpis[4].numeric_value
        real_roas = real_kpis[5].numeric_value
        real_recs = [
            f"Verified Actuals recorded across {actual_count} live row(s) — strictly separated from simulated forecasts.",
            (
                f"Observed ROAS is {real_roas:.2f}x from verified attributed revenue."
                if real_roas is not None
                else "Record verified attributed revenue to unlock live ROAS."
            ),
        ]
        real_feedback = (
            f"Verified Actuals feedback: observed CPL is ₹{real_cpl:,.2f} (target {real_kpis[4].target_display})."
            if real_cpl is not None
            else "Verified Actuals recorded; record registrations to compute observed CPL."
        )
        return WorkflowAnalyticsResponse(
            run_id=run_id,
            data_status="REAL",
            data_label="Verified Actuals",
            reporting_period=real_period,
            forecast_rows_count=forecast_count,
            actual_rows_count=actual_count,
            kpis=real_kpis,
            ab_test_assessment=str(real_ab["assessment"]),
            optimization_recommendations=real_recs,
            feedback_to_strategy=real_feedback,
            reach_overview=real_reach,
        )

    sim_reach = compute_campaign_reach_overview(
        state, separated["forecast_rows"], data_status="SIMULATED"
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
            reach_overview=sim_reach,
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
        reach_overview=sim_reach,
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


@router.get("/{run_id}/report.pdf")
def download_workflow_report_pdf(
    run_id: str,
    settings: Settings = Depends(get_app_settings),
) -> Response:
    """Generate and stream a downloadable PDF Campaign Intelligence Report."""
    record = get_workflow_run(run_id, db_path=settings.database_path)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow run not found.")
    report_data = record.get("final_report") or {}
    pdf_bytes = build_report_pdf_bytes(
        report_data,
        state=record.get("state"),
        run_id=run_id,
        created_at=str(record.get("created_at") or ""),
    )
    raw_name = str(report_data.get("business_name") or "marketmind").lower()
    slug = re.sub(r"[^a-z0-9]+", "-", raw_name).strip("-") or "marketmind"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{slug}-campaign-report.pdf"'},
    )


@router.post("/{run_id}/actuals", response_model=WorkflowAnalyticsResponse, status_code=status.HTTP_201_CREATED)
def record_verified_actuals(
    run_id: str,
    entry: ActualPerformanceEntry,
    settings: Settings = Depends(get_app_settings),
) -> WorkflowAnalyticsResponse:
    """Record a verified live performance row (strictly REAL, never mixed with SIMULATED forecasts)."""
    record = get_workflow_run(run_id, db_path=settings.database_path)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow run not found.")

    state = dict(record["state"])
    actual_rows = list(state.get("actual_rows") or [])
    actual_rows.append(
        {
            "channel": entry.channel.strip(),
            "ad_variant": entry.ad_variant.strip(),
            "impressions": entry.impressions,
            "people_reached": entry.people_reached,
            "clicks": entry.clicks,
            "landing_page_visitors": entry.landing_page_visitors,
            "leads": entry.leads,
            "registrations": entry.registrations,
            "spend": round(entry.spend, 2),
            "attributed_revenue": round(entry.attributed_revenue, 2)
            if entry.attributed_revenue is not None
            else None,
            "date": entry.reporting_date.strip() or "Verified Actual",
            "data_status": "REAL",
        }
    )
    state["actual_rows"] = actual_rows
    save_workflow_run(run_id=run_id, state=state, db_path=settings.database_path)
    return get_workflow_analytics(run_id=run_id, data_status="REAL", settings=settings)


@router.post("/{run_id}/iterate", response_model=WorkflowRunDetailResponse, status_code=status.HTTP_201_CREATED)
def iterate_workflow_with_feedback(
    run_id: str,
    body: IterateWorkflowRequest | None = None,
    settings: Settings = Depends(get_app_settings),
) -> WorkflowRunDetailResponse:
    """Launch a closed-loop strategy iteration seeded with optimization feedback from an earlier run."""
    record = get_workflow_run(run_id, db_path=settings.database_path)
    if record is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Workflow run not found.")

    prev = dict(record["state"])
    feedback = (
        (body.feedback_override.strip() if body and body.feedback_override else "")
        or str(prev.get("feedback_to_strategy") or "").strip()
        or "Re-evaluate channel split and messaging for improved CPL and conversion rate."
    )
    next_payload = BusinessGoalInput(
        business_name=str(prev.get("business_name") or "Business"),
        industry=str(prev.get("industry") or "General Business"),
        product_or_offer=str(prev.get("product_or_offer") or "Core offer"),
        location=str(prev.get("location") or "Target market"),
        target_audience=str(prev.get("target_audience") or "Target audience"),
        campaign_goal=str(prev.get("campaign_goal") or "Generate leads"),
        campaign_duration_days=int(prev.get("campaign_duration_days", 30)),
        total_budget=float(prev.get("total_budget", 0.0)),
        target_registrations=int(prev.get("target_registrations", 100)),
        primary_conversion=str(prev.get("primary_conversion") or "Completed sign-up or lead form"),
        secondary_conversion=str(prev.get("secondary_conversion") or "General enquiry"),
        brand_tone=str(prev.get("brand_tone") or "Professional, clear, helpful, honest"),
        approved_claims=list(prev.get("approved_claims") or []),
        prohibited_claims=list(prev.get("prohibited_claims") or []),
        custom_brand_notes=str(prev.get("custom_brand_notes") or ""),
        prior_feedback=feedback,
        parent_run_id=run_id,
        human_approval_decision="PENDING",
    )
    new_run_id, final_state = run_marketing_workflow(
        next_payload,
        persist=True,
        db_path=settings.database_path,
    )
    return _state_to_detail_response(new_run_id, final_state)
