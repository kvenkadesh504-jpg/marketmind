"""Tests for Low Target Audience Reach Analytics & AI Optimization (Hari T-Shirt Store)."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.agents.analytics_optimizer_agent import (
    compute_kpis_from_rows,
    diagnose_and_optimize_reach,
    run_analytics_optimizer_agent,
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


def test_recommendations_adapt_to_shortfall_exceeded_and_over_3x_target(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("LLM_MODE", "offline")
    get_settings.cache_clear()

    def _run_with_regs(regs: int, target: int) -> dict:
        return run_analytics_optimizer_agent(
            {
                "campaign_duration_days": 30,
                "target_registrations": target,
                "total_budget": 10000.0,
                "execution_output": {
                    "simulated_rows": [
                        {
                            "channel": "Paid Social",
                            "ad_variant": "01-A",
                            "impressions": 20000,
                            "clicks": 600,
                            "landing_page_visitors": 500,
                            "registrations": regs,
                            "spend": 5000.0,
                            "data_status": "SIMULATED",
                        }
                    ]
                },
            }
        )

    # 1. Shortfall: 50 vs 200 -> suggests closing the gap
    shortfall = _run_with_regs(50, 200)
    assert "fall below target" in shortfall["optimization_recommendations"][0].lower()

    # 2. Target exceeded (<= 3x): 250 vs 200 -> no shortfall fixes
    exceeded = _run_with_regs(250, 200)
    first_rec = exceeded["optimization_recommendations"][0].lower()
    assert "exceed your target" in first_rec
    assert "fall below" not in first_rec
    assert "close the gap" not in first_rec

    # 3. Over 3x target: 700 vs 200 -> warns simulation assumptions may be unrealistic
    unrealistic = _run_with_regs(700, 200)
    unrealistic_rec = unrealistic["optimization_recommendations"][0].lower()
    assert "over 3x" in unrealistic_rec
    assert "unrealistic" in unrealistic_rec


def test_campaign_reach_overview_calculations_and_missing_data() -> None:
    from app.agents.analytics_optimizer_agent import compute_campaign_reach_overview

    state = {
        "target_audience": "Homeowners in Coimbatore",
        "target_registrations": 200,
        "target_audience_size": 20000,
    }

    # Missing REAL reach data must return reach_available=False and "Reach data unavailable", never 0
    missing_real = compute_campaign_reach_overview(state, [], data_status="REAL")
    assert missing_real.reach_available is False
    assert missing_real.people_reached is None
    assert missing_real.target_reach_pct is None
    assert missing_real.remaining_target_audience is None
    assert missing_real.status_message == "Reach data unavailable"
    assert missing_real.data_label == "VERIFIED ACTUAL"

    # Impressions alone without explicit people_reached must NOT fabricate verified actual reach
    no_explicit_reach = compute_campaign_reach_overview(
        state,
        [{"impressions": 10000, "clicks": 250, "data_status": "REAL"}],
        data_status="REAL",
    )
    assert no_explicit_reach.reach_available is False
    assert no_explicit_reach.people_reached is None

    # Explicit people_reached computes exact Target Reach % and Remaining Target
    verified_reach = compute_campaign_reach_overview(
        state,
        [{"impressions": 10000, "people_reached": 7000, "clicks": 250, "data_status": "REAL"}],
        data_status="REAL",
    )
    assert verified_reach.reach_available is True
    assert verified_reach.people_reached == 7000
    assert verified_reach.target_reach_pct == pytest.approx(35.0)
    assert verified_reach.remaining_target_audience == 13000
    assert verified_reach.data_label == "VERIFIED ACTUAL"


def test_campaign_reach_overview_api_and_persistence(api_client: TestClient) -> None:
    from app.data.demo_data import CODEUP_DEFAULT_INPUT

    created = api_client.post("/api/v1/workflows/run", json=CODEUP_DEFAULT_INPUT.model_dump()).json()
    run_id = created["run_id"]

    # Before approval, both SIMULATED and REAL have "Reach data unavailable"
    pre_sim = api_client.get(f"/api/v1/workflows/{run_id}/analytics?data_status=SIMULATED").json()
    assert pre_sim["reach_overview"]["reach_available"] is False
    assert pre_sim["reach_overview"]["status_message"] == "Reach data unavailable"

    # Approve run -> SIMULATED reach becomes available, REAL remains unavailable
    api_client.post(f"/api/v1/workflows/{run_id}/approval", json={"decision": "APPROVED"})
    post_sim = api_client.get(f"/api/v1/workflows/{run_id}/analytics?data_status=SIMULATED").json()
    assert post_sim["reach_overview"]["reach_available"] is True
    assert post_sim["reach_overview"]["data_label"] == "SIMULATED"
    assert post_sim["reach_overview"]["people_reached"] > 0

    post_real = api_client.get(f"/api/v1/workflows/{run_id}/analytics?data_status=REAL").json()
    assert post_real["reach_overview"]["reach_available"] is False

    # Record verified actuals with people_reached -> updates REAL reach_overview dynamically
    actuals_resp = api_client.post(
        f"/api/v1/workflows/{run_id}/actuals",
        json={
            "channel": "Paid Social",
            "ad_variant": "01-A",
            "impressions": 12000,
            "people_reached": 8000,
            "clicks": 380,
            "landing_page_visitors": 350,
            "leads": 22,
            "registrations": 22,
            "spend": 2500.0,
        },
    )
    assert actuals_resp.status_code == 201
    actuals_body = actuals_resp.json()
    assert actuals_body["reach_overview"]["reach_available"] is True
    assert actuals_body["reach_overview"]["data_label"] == "VERIFIED ACTUAL"
    assert actuals_body["reach_overview"]["people_reached"] == 8000
    assert actuals_body["reach_overview"]["target_audience_size"] == 20000
    assert actuals_body["reach_overview"]["target_reach_pct"] == pytest.approx(40.0)
    assert actuals_body["reach_overview"]["remaining_target_audience"] == 12000


def test_campaign_isolation_between_urban_threads_and_hari_tshirt_store(
    api_client: TestClient,
) -> None:
    from app.data.demo_data import CODEUP_DEFAULT_INPUT

    urban_payload = CODEUP_DEFAULT_INPUT.model_copy(
        update={
            "business_name": "Urban Threads",
            "industry": "Retail & Clothing",
            "location": "Coimbatore",
            "product_or_offer": "Men's Casual Wear",
            "target_audience": "College Students & Young Professionals",
            "campaign_goal": "Generate Product Enquiries",
            "total_budget": 5000.0,
            "campaign_duration_days": 30,
            "target_registrations": 100,
        }
    ).model_dump()
    hari_payload = CODEUP_DEFAULT_INPUT.model_copy(
        update={
            "business_name": "Hari T-Shirt Store",
            "industry": "Fashion & Apparel",
            "location": "Coimbatore, Tamil Nadu",
            "product_or_offer": "Printed T-shirts & Combo Offers",
            "target_audience": "College students and working professionals",
            "campaign_goal": "200 customer enquiries within 30 days",
            "total_budget": 10000.0,
            "campaign_duration_days": 30,
            "target_registrations": 200,
        }
    ).model_dump()

    urban_resp = api_client.post("/api/v1/workflows/run", json=urban_payload)
    hari_resp = api_client.post("/api/v1/workflows/run", json=hari_payload)
    assert urban_resp.status_code in (200, 201)
    assert hari_resp.status_code in (200, 201)
    urban_run = urban_resp.json()
    hari_run = hari_resp.json()
    urban_id = urban_run["run_id"]
    hari_id = hari_run["run_id"]
    assert urban_id != hari_id

    api_client.post(f"/api/v1/workflows/{urban_id}/approval", json={"decision": "APPROVED"})
    api_client.post(f"/api/v1/workflows/{hari_id}/approval", json={"decision": "APPROVED"})

    # Record verified actuals ONLY on Urban Threads
    urban_actuals = api_client.post(
        f"/api/v1/workflows/{urban_id}/actuals",
        json={
            "channel": "Paid Social",
            "ad_variant": "01-A",
            "impressions": 9000,
            "people_reached": 6500,
            "clicks": 320,
            "landing_page_visitors": 290,
            "leads": 45,
            "registrations": 45,
            "spend": 2100.0,
        },
    )
    assert urban_actuals.status_code == 201

    urban_real = api_client.get(f"/api/v1/workflows/{urban_id}/analytics?data_status=REAL").json()
    assert urban_real["reach_overview"]["reach_available"] is True
    assert urban_real["reach_overview"]["target_audience_size"] == 10000
    assert urban_real["reach_overview"]["people_reached"] == 6500
    assert urban_real["reach_overview"]["target_reach_pct"] == pytest.approx(65.0)
    assert urban_real["reach_overview"]["remaining_target_audience"] == 3500

    # Hari T-Shirt Store must remain completely isolated with no REAL reach data
    hari_real = api_client.get(f"/api/v1/workflows/{hari_id}/analytics?data_status=REAL").json()
    assert hari_real["reach_overview"]["reach_available"] is False
    assert hari_real["reach_overview"]["target_audience_size"] == 20000
    assert hari_real["reach_overview"]["people_reached"] is None
    assert hari_real["reach_overview"]["status_message"] == "Reach data unavailable"

    # Switching back to Urban Threads still returns persisted actual_rows
    urban_detail = api_client.get(f"/api/v1/workflows/{urban_id}").json()
    assert len(urban_detail["actual_rows"]) == 1
    assert urban_detail["actual_rows"][0]["people_reached"] == 6500
