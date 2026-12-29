"""Tests for Low Target Audience Reach Analytics & AI Optimization (Hari T-Shirt Store)."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.agents.analytics_optimizer_agent import (
    compute_kpis_from_rows,
    diagnose_and_optimize_reach,
)
from app.config.settings import get_settings
from app.database.db import init_db
from app.main import create_app
from app.models.schemas import ReachOptimizationInput


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "reach_test.db"
    chroma_dir = tmp_path / "reach_chroma"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("CHROMA_PERSIST_DIR", str(chroma_dir))
    monkeypatch.setenv("LLM_MODE", "offline")

    get_settings.cache_clear()
    init_db(db_file)
    app = create_app()

    with TestClient(app) as client:
        yield client

    get_settings.cache_clear()


def test_analytics_kpi_and_ctr_calculations() -> None:
    rows = [
        {
            "channel": "Instagram & Facebook Ads",
            "ad_variant": "01-A",
            "impressions": 10000,
            "clicks": 250,
            "landing_page_visitors": 220,
            "registrations": 40,
            "spend": 3000.0,
            "data_status": "SIMULATED",
        }
    ]
    kpis = {
        k.kpi_name: k
        for k in compute_kpis_from_rows(
            rows,
            total_budget=10000.0,
            target_registrations=200,
            duration_days=30,
            reporting_period="Forecast Period (Day 1–30)",
            data_status="SIMULATED",
        )
    }

    assert kpis["Registrations"].numeric_value == 40.0
    assert kpis["CTR"].numeric_value == pytest.approx(2.5)
    assert kpis["CTR"].value_display == "2.50%"
    assert kpis["CPC"].numeric_value == pytest.approx(12.0)
    assert kpis["Cost per Registration (CPL)"].numeric_value == pytest.approx(75.0)


def test_audience_reach_and_low_reach_detection_hari_tshirt_store() -> None:
    result = diagnose_and_optimize_reach(ReachOptimizationInput())
    by_key = {m.metric_key: m for m in result.metrics}

    assert result.business_profile["business_name"] == "Hari T-Shirt Store"
    assert result.business_profile["location"] == "Coimbatore, Tamil Nadu"

    # Unique audience count (7,000) vs reach percentage (35.0%) are distinct
    assert by_key["total_audience_reach"].current_value == 7000.0
    assert by_key["total_audience_reach"].current_display == "7,000 users"
    assert by_key["audience_reach_pct"].current_value == pytest.approx(35.0)
    assert by_key["audience_reach_pct"].current_display == "35.0%"
    assert by_key["ctr"].current_value == pytest.approx(2.5)
    assert by_key["impressions"].current_value == 10000.0
    assert by_key["clicks"].current_value == 250.0
    assert by_key["customer_enquiries"].current_value == 40.0
    assert by_key["budget_spent"].current_value == 3000.0
    assert by_key["conversion_progress"].current_value == pytest.approx(20.0)

    # Low-reach problems detected with non-ON_TRACK statuses
    assert by_key["audience_reach_pct"].status == "CRITICAL"
    assert by_key["ctr"].status == "WARNING"
    assert len(result.detected_problems) >= 5
    assert any("Low Target Audience Reach" in p for p in result.detected_problems)
    assert any("Low Click-Through Rate (CTR)" in p for p in result.detected_problems)


def test_on_track_metrics_do_not_trigger_low_reach_warnings() -> None:
    healthy = ReachOptimizationInput(
        total_budget=10000.0,
        budget_spent=9000.0,
        target_audience_size=20000,
        audience_reached=17000,  # 85% >= 80% target
        impressions=24000,
        target_impressions=25000,
        clicks=960,  # 4.0% CTR
        target_clicks=1000,
        customer_enquiries=185,
        target_enquiries=200,
    )
    result = diagnose_and_optimize_reach(healthy)
    assert result.detected_problems == []
    assert all(m.status == "ON_TRACK" for m in result.metrics)


def test_optimization_recommendations_and_simulated_labelling(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("LLM_MODE", "offline")
    get_settings.cache_clear()

    result = diagnose_and_optimize_reach(ReachOptimizationInput())

    # Simulated data labels must always be explicit
    assert result.data_label == "SIMULATED CAMPAIGN DATA – NOT REAL AD PLATFORM RESULTS"
    assert result.projection_label == "SIMULATED PROJECTION – NOT ACTUAL RESULTS"
    assert all(
        row.data_label == "SIMULATED PROJECTION – NOT ACTUAL RESULTS"
        for row in result.before_after_comparison
    )

    # Offline mode must use clearly labelled rule-based fallback, never claiming LLM
    assert result.generation_source == "rule_based_fallback"
    assert "rule-based" in result.generation_note.lower()
    assert "not llm-generated" in result.generation_note.lower()

    # All 6 optimization areas must be represented with estimated impact
    joined = " ".join(
        f"{r.detected_problem} {r.suggested_improvement} {r.reason}"
        for r in result.recommendations
    ).lower()
    assert "coimbatore" in joined
    assert "college students" in joined
    assert "t-shirt" in joined
    assert "a/b" in joined
    assert "instagram" in joined and "facebook" in joined
    assert all(r.expected_impact.startswith("Estimated:") for r in result.recommendations)


def test_reach_optimization_api_endpoints_and_validation(api_client: TestClient) -> None:
    demo_resp = api_client.get("/api/v1/workflows/analytics/low-reach-demo")
    assert demo_resp.status_code == 200
    demo_body = demo_resp.json()
    assert demo_body["data_label"] == "SIMULATED CAMPAIGN DATA – NOT REAL AD PLATFORM RESULTS"
    assert demo_body["projection_label"] == "SIMULATED PROJECTION – NOT ACTUAL RESULTS"
    assert len(demo_body["recommendations"]) >= 5
    assert len(demo_body["before_after_comparison"]) == 6

    # Invalid metrics: clicks > impressions -> 422
    bad_clicks = api_client.post(
        "/api/v1/workflows/analytics/optimize-reach",
        json={"impressions": 1000, "clicks": 1500, "audience_reached": 500},
    )
    assert bad_clicks.status_code == 422

    # Invalid metrics: audience_reached > impressions -> 422
    bad_reach = api_client.post(
        "/api/v1/workflows/analytics/optimize-reach",
        json={"impressions": 1000, "clicks": 50, "audience_reached": 1200},
    )
    assert bad_reach.status_code == 422

    # Invalid metrics: budget_spent > total_budget -> 422
    bad_budget = api_client.post(
        "/api/v1/workflows/analytics/optimize-reach",
        json={"total_budget": 10000, "budget_spent": 12000},
    )
    assert bad_budget.status_code == 422

    # Invalid metrics: impressions = 0 -> 422
    zero_imp = api_client.post(
        "/api/v1/workflows/analytics/optimize-reach",
        json={"impressions": 0, "clicks": 0, "audience_reached": 0},
    )
    assert zero_imp.status_code == 422
