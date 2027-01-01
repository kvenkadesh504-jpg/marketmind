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


def test_campaign_brief_business_analysis_flows_into_workflow(
    api_client: TestClient,
) -> None:
    # 1. Submit Campaign Brief -> persists brief + runs Business Analysis under one campaign_id
    create_resp = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="Verve Roasters",
            industry="Food & Beverage",
            location="Bengaluru, Karnataka, India",
            total_budget=18000.0,
            auto_analyze=True,
        ),
    )
    assert create_resp.status_code == 201
    created = create_resp.json()
    campaign_id = created["campaign_id"]
    assert created["analysis"] is not None
    assert created["location"] == "Bengaluru, Karnataka, India"

    # 2. Updating the same brief reuses the same campaign_id (no duplicate campaign created)
    update_resp = api_client.put(
        f"/api/v1/campaign-brief/{campaign_id}",
        json=_make_brief_payload(
            business_name="Verve Roasters",
            industry="Food & Beverage",
            location="Bengaluru, Karnataka, India",
            total_budget=20000.0,
            auto_analyze=True,
        ),
    )
    assert update_resp.status_code == 200
    updated = update_resp.json()
    assert updated["campaign_id"] == campaign_id
    assert updated["total_budget"] == 20000.0
    assert updated["analysis"]["budget_analysis"]["total_campaign_budget"] == 20000.0

    # 3. Proceeding to Market Research & workflow passes brief details + Business Analysis
    workflow_resp = api_client.post(
        "/api/v1/workflows/run",
        json={
            "business_name": updated["business_name"],
            "industry": updated["industry"],
            "product_or_offer": updated["product_or_offer"],
            "location": updated["location"],
            "target_audience": updated["target_audience"],
            "campaign_goal": updated["campaign_goal"],
            "campaign_duration_days": updated["campaign_duration_days"],
            "total_budget": updated["total_budget"],
            "target_registrations": updated["target_conversions"],
            "primary_conversion": updated["primary_conversion"],
            "secondary_conversion": updated["secondary_conversion"],
            "brand_tone": updated["brand_tone"],
            "approved_claims": updated["approved_claims"],
            "prohibited_claims": updated["prohibited_claims"],
            "custom_brand_notes": updated["custom_brand_notes"],
            "campaign_id": campaign_id,
            "human_approval_decision": "PENDING",
        },
    )
    assert workflow_resp.status_code == 201
    run = workflow_resp.json()
    assert run["campaign_id"] == campaign_id
    assert run["business_name"] == "Verve Roasters"
    assert run["location"] == "Bengaluru, Karnataka, India"
    assert run["total_budget"] == 20000.0
    assert run["business_analysis"] is not None
    assert run["business_analysis"]["budget_analysis"]["total_campaign_budget"] == 20000.0
    assert run["research_output"].get("summary")
    assert "Verve Roasters" in run["research_output"]["summary"]


def test_campaign_a_and_b_isolation_and_historical_reopen(
    api_client: TestClient,
) -> None:
    # Campaign A: Test Company A, Coimbatore, Tamil Nadu, Technology
    resp_a = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="Test Company A",
            industry="Technology",
            location="Coimbatore, Tamil Nadu",
            auto_analyze=False,
        ),
    )
    assert resp_a.status_code == 201
    brief_a = resp_a.json()
    assert brief_a["analysis"] is None

    analyze_a = api_client.post(f"/api/v1/campaign-brief/{brief_a['campaign_id']}/analyze")
    assert analyze_a.status_code == 200
    analyzed_a = analyze_a.json()
    assert analyzed_a["campaign_id"] == brief_a["campaign_id"]
    assert analyzed_a["analysis"]["business_overview"]["business_location"] == "Coimbatore, Tamil Nadu"

    # Campaign B: Test Company B, Chennai, Tamil Nadu, Education
    resp_b = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="Test Company B",
            industry="Education",
            location="Chennai, Tamil Nadu",
            auto_analyze=False,
        ),
    )
    assert resp_b.status_code == 201
    brief_b = resp_b.json()
    assert brief_b["campaign_id"] != brief_a["campaign_id"]
    assert brief_b["analysis"] is None

    analyze_b = api_client.post(f"/api/v1/campaign-brief/{brief_b['campaign_id']}/analyze")
    assert analyze_b.status_code == 200
    analyzed_b = analyze_b.json()
    assert analyzed_b["campaign_id"] == brief_b["campaign_id"]
    assert analyzed_b["analysis"]["business_overview"]["business_location"] == "Chennai, Tamil Nadu"
    assert "Test Company A" not in str(analyzed_b["analysis"])

    # Historical Campaign A is preserved and can be reopened by its own campaign_id
    reopened_a = api_client.get(f"/api/v1/campaign-brief/{brief_a['campaign_id']}")
    assert reopened_a.status_code == 200
    reopened_a_body = reopened_a.json()
    assert reopened_a_body["business_name"] == "Test Company A"
    assert reopened_a_body["industry"] == "Technology"
    assert reopened_a_body["analysis"]["business_overview"]["business_location"] == "Coimbatore, Tamil Nadu"

    # Listing briefs returns both campaigns
    listed = api_client.get("/api/v1/campaign-brief")
    assert listed.status_code == 200
    listed_ids = {item["campaign_id"] for item in listed.json()}
    assert brief_a["campaign_id"] in listed_ids
    assert brief_b["campaign_id"] in listed_ids


def test_market_research_uses_active_campaign_data_not_sample_for_a_and_b(
    api_client: TestClient,
) -> None:
    brief_a = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="Coimbatore Tech Cloud",
            industry="Technology",
            location="Coimbatore, Tamil Nadu, India",
            product_or_offer="Automated ERP software",
            target_audience="Manufacturing SMEs in Coimbatore",
            campaign_goal="80 qualified product demos in 30 days",
            total_budget=30000.0,
            campaign_duration_days=30,
            target_conversions=80,
            auto_analyze=True,
        ),
    ).json()

    brief_b = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="Chennai Scholars Academy",
            industry="Education",
            location="Chennai, Tamil Nadu, India",
            product_or_offer="Data analytics certification",
            target_audience="Final-year engineering students in Chennai",
            campaign_goal="150 course enrolments in 45 days",
            total_budget=22000.0,
            campaign_duration_days=45,
            target_conversions=150,
            auto_analyze=True,
        ),
    ).json()

    run_a = api_client.post(
        "/api/v1/workflows/run",
        json={
            "business_name": brief_a["business_name"],
            "industry": brief_a["industry"],
            "product_or_offer": brief_a["product_or_offer"],
            "location": brief_a["location"],
            "target_audience": brief_a["target_audience"],
            "campaign_goal": brief_a["campaign_goal"],
            "campaign_duration_days": brief_a["campaign_duration_days"],
            "total_budget": brief_a["total_budget"],
            "target_registrations": brief_a["target_conversions"],
            "primary_conversion": brief_a["primary_conversion"],
            "secondary_conversion": brief_a["secondary_conversion"],
            "brand_tone": brief_a["brand_tone"],
            "approved_claims": brief_a["approved_claims"],
            "prohibited_claims": brief_a["prohibited_claims"],
            "custom_brand_notes": brief_a["custom_brand_notes"],
            "campaign_id": brief_a["campaign_id"],
            "human_approval_decision": "PENDING",
        },
    ).json()

    run_b = api_client.post(
        "/api/v1/workflows/run",
        json={
            "business_name": brief_b["business_name"],
            "industry": brief_b["industry"],
            "product_or_offer": brief_b["product_or_offer"],
            "location": brief_b["location"],
            "target_audience": brief_b["target_audience"],
            "campaign_goal": brief_b["campaign_goal"],
            "campaign_duration_days": brief_b["campaign_duration_days"],
            "total_budget": brief_b["total_budget"],
            "target_registrations": brief_b["target_conversions"],
            "primary_conversion": brief_b["primary_conversion"],
            "secondary_conversion": brief_b["secondary_conversion"],
            "brand_tone": brief_b["brand_tone"],
            "approved_claims": brief_b["approved_claims"],
            "prohibited_claims": brief_b["prohibited_claims"],
            "custom_brand_notes": brief_b["custom_brand_notes"],
            "campaign_id": brief_b["campaign_id"],
            "human_approval_decision": "PENDING",
        },
    ).json()

    assert run_a["campaign_id"] == brief_a["campaign_id"]
    assert run_a["research_output"]["data_label"] == "Unverified Baseline"
    assert "Coimbatore Tech Cloud" in run_a["research_output"]["summary"]
    assert "Coimbatore, Tamil Nadu, India" in run_a["research_output"]["summary"]
    assert "Chennai Scholars Academy" not in str(run_a["research_output"])

    assert run_b["campaign_id"] == brief_b["campaign_id"]
    assert run_b["research_output"]["data_label"] == "Unverified Baseline"
    assert "Chennai Scholars Academy" in run_b["research_output"]["summary"]
    assert "Chennai, Tamil Nadu, India" in run_b["research_output"]["summary"]
    assert "Coimbatore Tech Cloud" not in str(run_b["research_output"])

    runs_list = api_client.get("/api/v1/workflows").json()["runs"]
    campaign_ids_in_runs = {r["campaign_id"] for r in runs_list}
    assert brief_a["campaign_id"] in campaign_ids_in_runs
    assert brief_b["campaign_id"] in campaign_ids_in_runs


def test_greenbasket_and_technova_full_campaign_isolation(
    api_client: TestClient,
) -> None:
    brief_a = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="GreenBasket Organic Store",
            industry="Organic Food Retail",
            location="Kallakurichi, Tamil Nadu, India",
            product_or_offer="Fresh organic vegetables and cold-pressed oils",
            target_audience="Health-conscious families in Kallakurichi",
            campaign_goal="250 local home delivery orders in 30 days",
            total_budget=20000.0,
            campaign_duration_days=30,
            target_conversions=250,
            auto_analyze=True,
        ),
    ).json()

    brief_b = api_client.post(
        "/api/v1/campaign-brief",
        json=_make_brief_payload(
            business_name="TechNova Solutions",
            industry="Information Technology",
            location="Coimbatore, Tamil Nadu, India",
            product_or_offer="Cloud migration and managed IT support",
            target_audience="Mid-size manufacturing & SaaS firms in Coimbatore",
            campaign_goal="400 enterprise consultation leads in 45 days",
            total_budget=30000.0,
            campaign_duration_days=45,
            target_conversions=400,
            auto_analyze=True,
        ),
    ).json()

    assert brief_a["campaign_id"] != brief_b["campaign_id"]
    assert brief_a["analysis"]["budget_analysis"]["total_campaign_budget"] == 20000.0
    assert brief_b["analysis"]["budget_analysis"]["total_campaign_budget"] == 30000.0

    run_a = api_client.post(
        "/api/v1/workflows/run",
        json={
            "business_name": brief_a["business_name"],
            "industry": brief_a["industry"],
            "product_or_offer": brief_a["product_or_offer"],
            "location": brief_a["location"],
            "target_audience": brief_a["target_audience"],
            "campaign_goal": brief_a["campaign_goal"],
            "campaign_duration_days": brief_a["campaign_duration_days"],
            "total_budget": brief_a["total_budget"],
            "target_registrations": brief_a["target_conversions"],
            "primary_conversion": brief_a["primary_conversion"],
            "secondary_conversion": brief_a["secondary_conversion"],
            "brand_tone": brief_a["brand_tone"],
            "approved_claims": brief_a["approved_claims"],
            "prohibited_claims": brief_a["prohibited_claims"],
            "custom_brand_notes": brief_a["custom_brand_notes"],
            "campaign_id": brief_a["campaign_id"],
            "business_analysis": brief_a["analysis"],
            "human_approval_decision": "PENDING",
        },
    ).json()

    run_b = api_client.post(
        "/api/v1/workflows/run",
        json={
            "business_name": brief_b["business_name"],
            "industry": brief_b["industry"],
            "product_or_offer": brief_b["product_or_offer"],
            "location": brief_b["location"],
            "target_audience": brief_b["target_audience"],
            "campaign_goal": brief_b["campaign_goal"],
            "campaign_duration_days": brief_b["campaign_duration_days"],
            "total_budget": brief_b["total_budget"],
            "target_registrations": brief_b["target_conversions"],
            "primary_conversion": brief_b["primary_conversion"],
            "secondary_conversion": brief_b["secondary_conversion"],
            "brand_tone": brief_b["brand_tone"],
            "approved_claims": brief_b["approved_claims"],
            "prohibited_claims": brief_b["prohibited_claims"],
            "custom_brand_notes": brief_b["custom_brand_notes"],
            "campaign_id": brief_b["campaign_id"],
            "business_analysis": brief_b["analysis"],
            "human_approval_decision": "PENDING",
        },
    ).json()

    assert run_a["campaign_id"] == brief_a["campaign_id"]
    assert run_a["business_name"] == "GreenBasket Organic Store"
    assert run_a["location"] == "Kallakurichi, Tamil Nadu, India"
    assert run_a["total_budget"] == 20000.0
    assert run_a["campaign_duration_days"] == 30
    assert "GreenBasket Organic Store" in run_a["research_output"]["summary"]
    assert "TechNova Solutions" not in str(run_a)

    assert run_b["campaign_id"] == brief_b["campaign_id"]
    assert run_b["business_name"] == "TechNova Solutions"
    assert run_b["location"] == "Coimbatore, Tamil Nadu, India"
    assert run_b["total_budget"] == 30000.0
    assert run_b["campaign_duration_days"] == 45
    assert "TechNova Solutions" in run_b["research_output"]["summary"]
    assert "GreenBasket Organic Store" not in str(run_b)

    # Approve Campaign A and verify Campaign B remains unaffected
    approved_a = api_client.post(
        f"/api/v1/workflows/{run_a['run_id']}/approval",
        json={"decision": "APPROVED"},
    ).json()
    assert approved_a["execution_output"]["simulated_rows"]
    analytics_a = api_client.get(f"/api/v1/workflows/{run_a['run_id']}/analytics").json()
    assert analytics_a["data_status"] == "SIMULATED"

    fetched_b = api_client.get(f"/api/v1/workflows/{run_b['run_id']}").json()
    assert fetched_b["approval_status"] == "PENDING"
    assert fetched_b["execution_output"] == {}
