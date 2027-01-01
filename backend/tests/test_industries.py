"""Tests for Industry Autocomplete API, custom industry persistence, and workflow handoff."""

from __future__ import annotations

from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.database.db import init_db
from app.main import create_app


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "industry_test.db"
    chroma_dir = tmp_path / "industry_chroma"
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
    ("query", "expected_match"),
    [
        ("Tech", "Information Technology"),
        ("Education", "Education & EdTech"),
        ("Health", "Healthcare"),
        ("Food", "Food & Beverages"),
        ("Fashion", "Fashion & Apparel"),
        ("Finance", "Banking & Finance"),
        ("AI", "Artificial Intelligence & Machine Learning"),
    ],
)
def test_industry_autocomplete_partial_case_insensitive_queries(
    api_client: TestClient,
    query: str,
    expected_match: str,
) -> None:
    resp = api_client.get(f"/api/v1/industries/autocomplete?query={query.lower()}")
    assert resp.status_code == 200
    body = resp.json()
    names = [item["name"] for item in body["suggestions"]]
    assert expected_match in names


def test_industry_autocomplete_no_match_returns_empty_without_error(
    api_client: TestClient,
) -> None:
    resp = api_client.get("/api/v1/industries/autocomplete?query=Quantum%20Underwater%20Basketry")
    assert resp.status_code == 200
    assert resp.json()["suggestions"] == []


def test_custom_and_selected_industry_persisted_and_isolated_per_campaign(
    api_client: TestClient,
) -> None:
    first = api_client.post(
        "/api/v1/campaign-brief",
        json={
            "business_name": "NeuralForge Labs",
            "industry": "Artificial Intelligence & Machine Learning",
            "location": "Bengaluru, Karnataka, India",
            "product_or_offer": "Enterprise AI copilot",
            "target_audience": "CTOs and engineering leaders",
            "campaign_goal": "50 enterprise demos in 30 days",
            "total_budget": 25000.0,
            "campaign_duration_days": 30,
            "target_conversions": 50,
            "auto_analyze": True,
        },
    )
    assert first.status_code == 201
    first_id = first.json()["campaign_id"]

    second = api_client.post(
        "/api/v1/campaign-brief",
        json={
            "business_name": "Artisan Ceramic Studio",
            "industry": "Custom Pottery & Ceramics",
            "location": "Chennai, Tamil Nadu, India",
            "product_or_offer": "Handmade stoneware dining sets",
            "target_audience": "Home decor buyers",
            "campaign_goal": "80 studio orders in 30 days",
            "total_budget": 12000.0,
            "campaign_duration_days": 30,
            "target_conversions": 80,
            "auto_analyze": True,
        },
    )
    assert second.status_code == 201
    second_id = second.json()["campaign_id"]
    assert first_id != second_id

    fetched_first = api_client.get(f"/api/v1/campaign-brief/{first_id}").json()
    fetched_second = api_client.get(f"/api/v1/campaign-brief/{second_id}").json()
    assert fetched_first["industry"] == "Artificial Intelligence & Machine Learning"
    assert fetched_second["industry"] == "Custom Pottery & Ceramics"

    wf = api_client.post(
        "/api/v1/workflows/run",
        json={
            "business_name": fetched_first["business_name"],
            "industry": fetched_first["industry"],
            "product_or_offer": fetched_first["product_or_offer"],
            "location": fetched_first["location"],
            "target_audience": fetched_first["target_audience"],
            "campaign_goal": fetched_first["campaign_goal"],
            "campaign_duration_days": fetched_first["campaign_duration_days"],
            "total_budget": fetched_first["total_budget"],
            "target_registrations": fetched_first["target_conversions"],
            "primary_conversion": fetched_first["primary_conversion"],
            "secondary_conversion": fetched_first["secondary_conversion"],
            "brand_tone": fetched_first["brand_tone"],
            "approved_claims": fetched_first["approved_claims"],
            "prohibited_claims": fetched_first["prohibited_claims"],
            "custom_brand_notes": fetched_first["custom_brand_notes"],
            "campaign_id": first_id,
            "human_approval_decision": "PENDING",
        },
    )
    assert wf.status_code == 201
    run = wf.json()
    assert "Artificial Intelligence & Machine Learning" in run["research_output"]["summary"]
