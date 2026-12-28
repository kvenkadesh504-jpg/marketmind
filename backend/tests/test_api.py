"""FastAPI endpoint tests for MarketMind AI Phase 2 API foundation."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.data.demo_data import CODEUP_DEFAULT_INPUT
from app.database.db import init_db, list_agent_outputs
from app.main import create_app


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "api_test.db"
    chroma_dir = tmp_path / "api_chroma"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("CHROMA_PERSIST_DIR", str(chroma_dir))
    monkeypatch.setenv("GEMINI_API_KEY", "test-secret-should-never-leak")
    monkeypatch.setenv("GROQ_API_KEY", "test-groq-secret-should-never-leak")
    monkeypatch.setenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

    get_settings.cache_clear()
    init_db(db_file)
    app = create_app()

    with TestClient(app) as client:
        yield client

    get_settings.cache_clear()


def test_health_endpoint_does_not_expose_secrets(api_client: TestClient) -> None:
    response = api_client.get("/api/v1/health", headers={"Origin": "http://localhost:5173"})
    assert response.status_code == 200
    assert response.headers.get("access-control-allow-origin") == "http://localhost:5173"

    body = response.json()
    assert body["status"] == "ok"
    assert body["database_connected"] is True
    assert body["providers"] == {"gemini_configured": True, "groq_configured": True}
    raw_text = response.text
    assert "test-secret-should-never-leak" not in raw_text
    assert "test-groq-secret-should-never-leak" not in raw_text


def test_cors_blocks_unlisted_origin(api_client: TestClient) -> None:
    response = api_client.get("/api/v1/health", headers={"Origin": "https://evil.example.com"})
    assert response.status_code == 200
    assert "access-control-allow-origin" not in response.headers


def test_default_business_profile_returns_six_agents_and_blank_template(api_client: TestClient) -> None:
    response = api_client.get("/api/v1/business-profile/default")
    assert response.status_code == 200

    body = response.json()
    assert body["data_label"] == "Unverified Baseline"
    assert body["default_input"]["business_name"] == ""
    assert body["default_input"]["location"] == ""
    assert body["default_input"]["total_budget"] == 0.0
    assert body["default_input"]["human_approval_decision"] == "PENDING"
    assert len(body["agents"]) == 6
    assert body["personas"] == []
    assert body["competitors"] == []
    assert body["benchmark_ads"] == []
    assert "Learn More" in body["approved_ctas"]
    assert "CodeUp Academy" not in response.text


def test_workflow_run_approved_persists_and_returns_analytics(api_client: TestClient) -> None:
    payload = CODEUP_DEFAULT_INPUT.model_dump()
    create_resp = api_client.post("/api/v1/workflows/run", json=payload)
    assert create_resp.status_code == 201

    created = create_resp.json()
    run_id = created["run_id"]
    assert created["workflow_status"] == "COMPLETED"
    assert created["approval_status"] == "APPROVED"
    assert created["campaign_status"] == "SIMULATED_COMPLETED"
    assert created["brand_guard_output"]["overall_status"] == "PASS"

    # List & Retrieve status
    list_resp = api_client.get("/api/v1/workflows")
    assert list_resp.status_code == 200
    assert list_resp.json()["total"] == 1

    detail_resp = api_client.get(f"/api/v1/workflows/{run_id}")
    assert detail_resp.status_code == 200
    assert detail_resp.json()["run_id"] == run_id

    # Forecast analytics (SIMULATED) vs Verified Actuals (REAL) separation
    sim_analytics = api_client.get(f"/api/v1/workflows/{run_id}/analytics?data_status=SIMULATED")
    assert sim_analytics.status_code == 200
    sim_body = sim_analytics.json()
    assert sim_body["data_status"] == "SIMULATED"
    assert sim_body["data_label"] == "Forecast / Estimated Results"
    assert sim_body["forecast_rows_count"] == 3
    assert sim_body["actual_rows_count"] == 0
    roas_kpi = next(k for k in sim_body["kpis"] if k["kpi_name"] == "ROAS")
    assert roas_kpi["numeric_value"] is None
    assert "Not set" in roas_kpi["value_display"]

    real_analytics = api_client.get(f"/api/v1/workflows/{run_id}/analytics?data_status=REAL")
    assert real_analytics.status_code == 200
    real_body = real_analytics.json()
    assert real_body["data_status"] == "REAL"
    assert real_body["data_label"] == "Verified Actuals"
    assert real_body["actual_rows_count"] == 0
    assert real_body["kpis"] == []

    # Report endpoint
    report_resp = api_client.get(f"/api/v1/workflows/{run_id}/report")
    assert report_resp.status_code == 200
    assert report_resp.json()["data_label"] == "Campaign Intelligence Report"

    # Verify 6 agent rows persisted in SQLite
    db_path = get_settings().database_path
    assert len(list_agent_outputs(run_id, db_path=db_path)) == 6


@pytest.mark.parametrize("decision", ["PENDING", "REJECTED", "REVISION_REQUESTED"])
def test_human_approval_blocks_execution_via_api(api_client: TestClient, decision: str) -> None:
    payload = {**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": decision}
    resp = api_client.post("/api/v1/workflows/run", json=payload)
    assert resp.status_code == 201

    body = resp.json()
    assert body["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert body["campaign_status"] == f"PAUSED_{decision}"
    assert body["execution_output"] == {}
    assert body["analytics_output"] == {}


def test_human_approval_checkpoint_resume_and_reblock(api_client: TestClient) -> None:
    # Start paused in PENDING
    payload = {**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": "PENDING"}
    start_resp = api_client.post("/api/v1/workflows/run", json=payload)
    assert start_resp.status_code == 201
    run_id = start_resp.json()["run_id"]
    assert start_resp.json()["execution_output"] == {}

    # Reject first: must remain blocked
    reject_resp = api_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "REJECTED", "feedback_note": "Hold for creative review"},
    )
    assert reject_resp.status_code == 200
    assert reject_resp.json()["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert reject_resp.json()["campaign_status"] == "PAUSED_REJECTED"
    assert reject_resp.json()["execution_output"] == {}

    # Approve: executes downstream Campaign Execution & Analytics via LangGraph
    approve_resp = api_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": "Approved for Campaign Preview"},
    )
    assert approve_resp.status_code == 200
    approved = approve_resp.json()
    assert approved["workflow_status"] == "COMPLETED"
    assert approved["campaign_status"] == "SIMULATED_COMPLETED"
    assert len(approved["execution_output"]["simulated_rows"]) == 3
    assert len(approved["analytics_output"]["kpis"]) == 6


def test_workflow_validation_and_404(api_client: TestClient) -> None:
    bad_payload = {**CODEUP_DEFAULT_INPUT.model_dump(), "total_budget": -50.0}
    resp_422 = api_client.post("/api/v1/workflows/run", json=bad_payload)
    assert resp_422.status_code == 422

    resp_404 = api_client.get("/api/v1/workflows/run_does_not_exist")
    assert resp_404.status_code == 404
    assert resp_404.json()["detail"] == "Workflow run not found."
