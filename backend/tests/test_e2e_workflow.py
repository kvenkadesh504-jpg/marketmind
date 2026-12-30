"""Complete end-to-end workflow tests across all 10 connections, failure paths, and recovery."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.database.db import get_workflow_run, init_db, list_agent_outputs
from app.main import create_app


def _sample_payload(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "business_name": "Loom & Thread Apparel",
        "industry": "Retail & Clothing",
        "product_or_offer": "Handloom linen shirts and seasonal combo packs",
        "location": "Bengaluru, Karnataka",
        "target_audience": "Urban professionals aged 25-40",
        "campaign_goal": "Generate 125 online orders in 30 days",
        "campaign_duration_days": 30,
        "total_budget": 15000.0,
        "target_registrations": 125,
        "primary_conversion": "Completed order enquiry",
        "secondary_conversion": "Catalog request",
        "brand_tone": "Clear, warm, trustworthy",
        "approved_claims": ["Breathable handloom linen shirts"],
        "prohibited_claims": ["Guaranteed income", "Cures any disease"],
        "custom_brand_notes": "",
        "human_approval_decision": "PENDING",
    }
    base.update(overrides)
    return base


@pytest.fixture()
def e2e_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "e2e_workflow.db"
    chroma_dir = tmp_path / "e2e_chroma"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("CHROMA_PERSIST_DIR", str(chroma_dir))
    monkeypatch.setenv("LLM_MODE", "offline")

    get_settings.cache_clear()
    init_db(db_file)
    app = create_app()
    with TestClient(app) as client:
        yield client
    get_settings.cache_clear()


def test_e2e_successful_campaign_and_feedback_loop(e2e_client: TestClient) -> None:
    # 1. User input -> Backend API -> LangGraph -> pauses at Human Approval
    create_resp = e2e_client.post("/api/v1/workflows/run", json=_sample_payload())
    assert create_resp.status_code == 201
    created = create_resp.json()
    run_id = created["run_id"]

    assert created["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert created["approval_status"] == "PENDING"
    assert created["campaign_status"] == "PAUSED_PENDING"
    assert created["research_output"]["summary"]
    assert created["customer_output"]["personas"]
    assert created["strategy_output"]["channel_split"]
    assert created["content_output"]["variants"]
    assert created["campaign_plan_output"]["status"] == "READY"
    assert created["brand_guard_output"]["overall_status"] == "PASS"
    assert created["execution_output"] == {}
    assert created["analytics_output"] == {}
    assert "PRE-APPROVAL STRATEGY SUMMARY" in created["final_report"]["executive_summary"]

    # 2. Human Approval -> Execution -> Analytics -> Final Report (same run_id)
    approve_resp = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "E2E approved"},
    )
    assert approve_resp.status_code == 200
    approved = approve_resp.json()
    assert approved["run_id"] == run_id
    assert approved["workflow_status"] == "COMPLETED"
    assert approved["approval_status"] == "APPROVED"
    assert approved["campaign_status"] == "SIMULATED_COMPLETED"
    assert len(approved["execution_output"]["simulated_rows"]) > 0
    assert len(approved["analytics_output"]["kpis"]) == 6
    assert approved["feedback_to_strategy"]
    assert "FINAL EXECUTIVE ANALYTICS REPORT" in approved["final_report"]["executive_summary"]

    # Verify SQLite persistence for all 6 agents
    db_path = get_settings().database_path
    agent_rows = list_agent_outputs(run_id, db_path=db_path)
    assert len(agent_rows) == 6
    assert agent_rows[0]["status"] == "COMPLETED"
    assert agent_rows[4]["status"] == "SIMULATED_COMPLETED"
    assert agent_rows[5]["status"] == "COMPLETED"

    # 3. Final Report -> Feedback Loop (iterate creates linked child run)
    iter_resp = e2e_client.post(f"/api/v1/workflows/{run_id}/iterate")
    assert iter_resp.status_code == 201
    iterated = iter_resp.json()
    assert iterated["run_id"] != run_id
    assert iterated["parent_run_id"] == run_id
    assert iterated["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert iterated["execution_output"] == {}


def test_e2e_brand_guard_review_and_revision_revalidation(
    e2e_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _review_content(_state):
        return {
            "data_label": "Unverified Baseline",
            "brand_tone_applied": "Clear",
            "variants": [
                {
                    "ad_id": "01",
                    "ad_variant": "01-A",
                    "angle": "Outcome",
                    "target_persona": "Urban professionals",
                    "channel": "Instagram",
                    "headline": "Clinically proven 3x faster comfort",
                    "body_copy": "Tailored breathable linen for daily wear.",
                    "cta": "Explore Collection",
                    "ab_pair_id": "AB-01",
                    "changed_variable": "cta",
                },
                {
                    "ad_id": "01",
                    "ad_variant": "01-B",
                    "angle": "Outcome",
                    "target_persona": "Urban professionals",
                    "channel": "Instagram",
                    "headline": "Clinically proven 3x faster comfort",
                    "body_copy": "Tailored breathable linen for daily wear.",
                    "cta": "Learn More",
                    "ab_pair_id": "AB-01",
                    "changed_variable": "cta",
                },
            ],
            "ab_test_rule_note": "Single variable CTA test.",
            "retrieved_sources": [],
        }

    monkeypatch.setattr("app.orchestration.graph.run_content_agent", _review_content)
    created = e2e_client.post("/api/v1/workflows/run", json=_sample_payload()).json()
    run_id = created["run_id"]
    assert created["brand_guard_output"]["overall_status"] == "REVIEW"
    assert created["workflow_status"] == "AWAITING_HUMAN_APPROVAL"

    # Revision request reruns Creative Content + Planning + Brand Guard and stays paused
    rev_resp = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "REVISION_REQUESTED", "feedback_note": "Please review wording"},
    )
    assert rev_resp.status_code == 200
    assert rev_resp.json()["run_id"] == run_id
    assert rev_resp.json()["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert rev_resp.json()["execution_output"] == {}

    # Explicit Human Approval on REVIEW completes with audit acknowledgement
    app_resp = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Acknowledged REVIEW items"},
    )
    assert app_resp.status_code == 200
    approved = app_resp.json()
    assert approved["run_id"] == run_id
    assert approved["workflow_status"] == "COMPLETED"
    assert any(
        e.get("stage") == "Human Approval Review Acknowledged"
        for e in approved["execution_trace"]
    )


def test_e2e_brand_guard_reject_blocks_execution_permanently(
    e2e_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _reject_content(_state):
        return {
            "data_label": "Unverified Baseline",
            "brand_tone_applied": "Clear",
            "variants": [
                {
                    "ad_id": "01",
                    "ad_variant": "01-A",
                    "angle": "Prohibited",
                    "target_persona": "All",
                    "channel": "Instagram",
                    "headline": "We guarantee you a job in 7 days",
                    "body_copy": "100% guaranteed income for every buyer.",
                    "cta": "Learn More",
                    "ab_pair_id": "AB-01",
                    "changed_variable": "cta",
                },
                {
                    "ad_id": "01",
                    "ad_variant": "01-B",
                    "angle": "Prohibited",
                    "target_persona": "All",
                    "channel": "Instagram",
                    "headline": "We guarantee you a job in 7 days",
                    "body_copy": "100% guaranteed income for every buyer.",
                    "cta": "Explore Options",
                    "ab_pair_id": "AB-01",
                    "changed_variable": "cta",
                },
            ],
            "ab_test_rule_note": "Single variable CTA test.",
            "retrieved_sources": [],
        }

    monkeypatch.setattr("app.orchestration.graph.run_content_agent", _reject_content)
    created = e2e_client.post("/api/v1/workflows/run", json=_sample_payload()).json()
    run_id = created["run_id"]
    assert created["brand_guard_output"]["overall_status"] == "REJECT"

    # Attempting to approve a Brand Guard REJECT must stay blocked
    blocked = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Try override"},
    ).json()
    assert blocked["run_id"] == run_id
    assert blocked["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert blocked["campaign_status"] == "PAUSED_REJECTED"
    assert blocked["execution_output"] == {}
    assert blocked["analytics_output"] == {}


def test_e2e_execution_failure_and_workflow_recovery(
    e2e_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    created = e2e_client.post("/api/v1/workflows/run", json=_sample_payload()).json()
    run_id = created["run_id"]

    # Simulate Campaign Execution failure
    def _exec_fail(_state):
        raise RuntimeError("Simulated execution engine timeout")

    monkeypatch.setattr("app.orchestration.graph.run_execution_agent", _exec_fail)
    failed = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Proceed"},
    ).json()

    assert failed["run_id"] == run_id
    assert failed["workflow_status"] == "FAILED"
    assert any("Campaign Execution Agent failed" in err for err in failed["errors"])
    # Analytics must NOT run after Execution fails
    assert failed["analytics_output"] == {}
    assert "WORKFLOW FAILED" in failed["final_report"]["executive_summary"]

    db_path = get_settings().database_path
    statuses = {r["agent_id"]: r["status"] for r in list_agent_outputs(run_id, db_path=db_path)}
    assert statuses["campaign_execution_agent"] == "FAILED"

    # Recover after transient execution failure using the SAME run_id
    monkeypatch.undo()
    recovered = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Retry after recovery"},
    ).json()
    assert recovered["run_id"] == run_id
    assert recovered["workflow_status"] == "COMPLETED"
    assert recovered["errors"] == []
    assert len(recovered["execution_output"]["simulated_rows"]) > 0
    assert len(recovered["analytics_output"]["kpis"]) == 6
    assert "FINAL EXECUTIVE ANALYTICS REPORT" in recovered["final_report"]["executive_summary"]


def test_e2e_analytics_failure_and_workflow_recovery(
    e2e_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    created = e2e_client.post("/api/v1/workflows/run", json=_sample_payload()).json()
    run_id = created["run_id"]

    def _analytics_fail(_state):
        raise ValueError("Simulated analytics formula failure")

    monkeypatch.setattr("app.orchestration.graph.run_analytics_optimizer_agent", _analytics_fail)
    failed = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Proceed"},
    ).json()

    assert failed["run_id"] == run_id
    assert failed["workflow_status"] == "FAILED"
    assert any("Analytics & Optimization Agent failed" in err for err in failed["errors"])
    assert failed["analytics_output"] == {}
    assert failed["feedback_to_strategy"] == ""
    assert "WORKFLOW FAILED" in failed["final_report"]["executive_summary"]

    db_path = get_settings().database_path
    statuses = {r["agent_id"]: r["status"] for r in list_agent_outputs(run_id, db_path=db_path)}
    assert statuses["analytics_optimization_agent"] == "FAILED"

    # Recover after transient analytics failure using the SAME run_id
    monkeypatch.undo()
    recovered = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Recover analytics"},
    ).json()
    assert recovered["run_id"] == run_id
    assert recovered["workflow_status"] == "COMPLETED"
    assert recovered["errors"] == []
    assert len(recovered["analytics_output"]["kpis"]) == 6
    saved = get_workflow_run(run_id, db_path=db_path)
    assert saved is not None
    assert saved["workflow_status"] == "COMPLETED"


def test_e2e_upstream_research_failure_short_circuits_downstream(
    e2e_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _research_fail(_state):
        raise RuntimeError("Simulated Market Research API failure")

    monkeypatch.setattr("app.orchestration.graph.run_research_agent", _research_fail)
    resp = e2e_client.post("/api/v1/workflows/run", json=_sample_payload())
    assert resp.status_code == 201
    body = resp.json()

    assert body["workflow_status"] == "FAILED"
    assert any("Market Research Agent failed" in err for err in body["errors"])
    # Downstream agents must NOT run when upstream research fails
    assert body["customer_output"] == {}
    assert body["strategy_output"] == {}
    assert body["content_output"] == {}
    assert body["execution_output"] == {}
    assert body["analytics_output"] == {}
    assert "WORKFLOW FAILED" in body["final_report"]["executive_summary"]


def test_e2e_campaign_planning_invalid_plan_blocks_execution(
    e2e_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _bad_strategy(_state):
        return {
            "data_label": "Unverified Baseline",
            "positioning_statement": "Incomplete strategy",
            "channel_split": [],
            "calendar_phases": [],
            "kpi_targets": [],
            "feasibility_warning": "Missing channel allocation",
            "retrieved_sources": [],
        }

    monkeypatch.setattr("app.orchestration.graph.run_strategy_agent", _bad_strategy)
    created = e2e_client.post("/api/v1/workflows/run", json=_sample_payload()).json()
    run_id = created["run_id"]
    assert created["campaign_plan_output"]["status"] == "REVIEW_REQUIRED"

    # Even if APPROVED is sent, an invalid campaign plan cannot execute
    blocked = e2e_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Attempt approval on invalid plan"},
    ).json()
    assert blocked["campaign_status"] == "PAUSED_PLAN_INVALID"
    assert blocked["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert blocked["execution_output"] == {}
    assert blocked["analytics_output"] == {}
