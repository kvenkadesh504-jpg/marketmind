"""Tests for Campaign Brief persistence, budget boundary validation, and automatic Business Analysis."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.agents.analytics_optimizer_agent import evaluate_brief_analytics_readiness
from app.config.settings import get_settings
from app.database.db import init_db
from app.main import create_app
from app.models.schemas import MAX_CAMPAIGN_BUDGET, MIN_CAMPAIGN_BUDGET


def _make_brief_payload(**overrides: object) -> dict[str, object]:
    base: dict[str, object] = {
        "business_name": "Hari T-Shirt Store",
        "industry": "Fashion & Apparel",
        "location": "Coimbatore, Tamil Nadu",
        "product_or_offer": "Men's T-shirts, printed T-shirts, casual wear and combo offers",
        "target_audience": "College students and working professionals",
        "campaign_goal": "200 customer enquiries within 30 days",
        "total_budget": 12000.0,
        "campaign_duration_days": 30,
        "target_conversions": 200,
        "auto_analyze": True,
    }
    base.update(overrides)
    return base


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "brief_test.db"
    chroma_dir = tmp_path / "brief_chroma"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("CHROMA_PERSIST_DIR", str(chroma_dir))
    monkeypatch.setenv("LLM_MODE", "offline")

    get_settings.cache_clear()
    init_db(db_file)
    app = create_app()

    with TestClient(app) as client:
        yield client

    get_settings.cache_clear()


@pytest.mark.parametrize(
    "valid_budget",
    [MIN_CAMPAIGN_BUDGET, 10000.0, 12000.0, 12001.0, 15000.0, MAX_CAMPAIGN_BUDGET],
)
def test_budget_boundary_values_accepted_without_off_by_one(
    api_client: TestClient,
    valid_budget: float,
) -> None:
    resp = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(total_budget=valid_budget),
    )
    assert resp.status_code == 201
    body = resp.json()
    assert body["total_budget"] == valid_budget
    assert body["analysis"]["budget_analysis"]["total_campaign_budget"] == valid_budget

    fetched = api_client.get(f"/api/v1/campaign-brief/{body['campaign_id']}")
    assert fetched.status_code == 200
    assert fetched.json()["total_budget"] == valid_budget


@pytest.mark.parametrize(
    "invalid_budget",
    [MIN_CAMPAIGN_BUDGET - 1.0, 0.0, -50.0, MAX_CAMPAIGN_BUDGET + 1.0],
)
def test_budget_out_of_bounds_rejected(
    api_client: TestClient,
    invalid_budget: float,
) -> None:
    resp = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(total_budget=invalid_budget),
    )
    assert resp.status_code == 422


def test_campaign_brief_persistence_update_and_isolation(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    db_file = tmp_path / "persist_restart.db"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("LLM_MODE", "offline")
    get_settings.cache_clear()
    init_db(db_file)

    with TestClient(create_app()) as client_a:
        first = client_a.post(
            "/api/v1/campaign-brief",
            json=_make_brief_payload(business_name="First Apparel", total_budget=12000.0),
        )
        assert first.status_code == 201
        first_id = first.json()["campaign_id"]

        second = client_a.post(
            "/api/v1/campaign-brief",
            json=_make_brief_payload(
                business_name="Second SaaS Co",
                industry="B2B SaaS",
                location="Bengaluru",
                total_budget=15000.0,
            ),
        )
        assert second.status_code == 201
        second_id = second.json()["campaign_id"]
        assert first_id != second_id

        # Update first record only; second must remain untouched
        updated = client_a.put(
            f"/api/v1/campaign-brief/{first_id}",
            json=_make_brief_payload(business_name="First Apparel Updated", total_budget=12000.0),
        )
        assert updated.status_code == 200
        assert updated.json()["business_name"] == "First Apparel Updated"
        assert updated.json()["total_budget"] == 12000.0

    # Simulate application restart with a fresh FastAPI instance against the same SQLite file
    with TestClient(create_app()) as client_b:
        fetch_first = client_b.get(f"/api/v1/campaign-brief/{first_id}")
        assert fetch_first.status_code == 200
        assert fetch_first.json()["business_name"] == "First Apparel Updated"
        assert fetch_first.json()["total_budget"] == 12000.0

        fetch_second = client_b.get(f"/api/v1/campaign-brief/{second_id}")
        assert fetch_second.status_code == 200
        assert fetch_second.json()["business_name"] == "Second SaaS Co"
        assert fetch_second.json()["total_budget"] == 15000.0

        latest = client_b.get("/api/v1/campaign-brief/latest")
        assert latest.status_code == 200
        assert latest.json()["campaign_id"] == first_id


def test_business_analysis_is_dynamic_and_sums_to_100_percent(api_client: TestClient) -> None:
    saas_resp = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="PulseOps Cloud",
            industry="B2B SaaS",
            location="Pune, Maharashtra",
            product_or_offer="Automated incident routing platform",
            target_audience="everyone",
            campaign_goal="Generate 60 qualified demos in 20 days",
            total_budget=12000.0,
            campaign_duration_days=20,
            target_conversions=60,
        ),
    )
    assert saas_resp.status_code == 201
    analysis = saas_resp.json()["analysis"]

    assert analysis["analysis_source"] == "rule_based_fallback"
    assert "not llm-generated" in analysis["analysis_note"].lower()
    assert analysis["business_overview"]["business_location"] == "Pune, Maharashtra"
    assert "Hari T-Shirt Store" not in str(analysis)

    # Broad audience ("everyone") must be flagged
    assert analysis["target_audience_analysis"]["is_audience_clearly_defined"] is False
    assert any(
        p["severity"] == "High" and "broad" in p["problem"].lower()
        for p in analysis["identified_marketing_problems"]
    )

    # Exact budget & goal math + 100% channel split
    budget_sec = analysis["budget_analysis"]
    assert budget_sec["total_campaign_budget"] == 12000.0
    assert budget_sec["daily_campaign_budget"] == pytest.approx(600.0)
    assert sum(c["share_pct"] for c in budget_sec["channel_allocations"]) == pytest.approx(100.0)
    assert sum(c["allocated_budget"] for c in budget_sec["channel_allocations"]) == pytest.approx(12000.0)

    goal_sec = analysis["campaign_goal_analysis"]
    assert goal_sec["required_daily_conversions"] == pytest.approx(3.0)


def test_analysis_failure_preserves_saved_brief_and_supports_retry(
    api_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def _boom(_brief):
        raise RuntimeError("Simulated temporary LLM outage")

    monkeypatch.setattr("app.api.v1.campaign_briefs.generate_business_analysis", _boom)
    resp = api_client.post("/api/v1/campaign-brief", json=_make_brief_payload())
    assert resp.status_code == 201
    body = resp.json()
    assert body["analysis"] is None
    assert "Simulated temporary LLM outage" in body["analysis_error"]

    # Restore analysis generator and retry
    monkeypatch.undo()
    retry_resp = api_client.post(f"/api/v1/campaign-brief/{body['campaign_id']}/analyze")
    assert retry_resp.status_code == 200
    retried = retry_resp.json()
    assert retried["analysis"] is not None
    assert retried["analysis_error"] is None
    assert retried["total_budget"] == 12000.0


def test_brief_analytics_integration_never_invents_uncollected_metrics(
    api_client: TestClient,
) -> None:
    created = api_client.post("/api/v1/campaign-brief", json=_make_brief_payload()).json()
    eval_resp = api_client.get(
        f"/api/v1/campaign-brief/{created['campaign_id']}/analytics-evaluation"
    )
    assert eval_resp.status_code == 200
    eval_body = eval_resp.json()
    assert eval_body["has_actual_performance_data"] is False
    assert len(eval_body["missing_performance_metrics"]) >= 5
    assert eval_body["campaign_targets"]["total_budget"] == 12000.0

    # When actual rows ARE provided, observed KPIs & low CTR are detected
    with_actuals = evaluate_brief_analytics_readiness(
        created,
        actual_rows=[
            {
                "channel": "Instagram Ads",
                "ad_variant": "01-A",
                "impressions": 10000,
                "clicks": 200,
                "landing_page_visitors": 180,
                "registrations": 25,
                "spend": 3000.0,
                "data_status": "REAL",
            }
        ],
    )
    assert with_actuals["has_actual_performance_data"] is True
    assert any("Low CTR" in issue for issue in with_actuals["detected_issues"])
