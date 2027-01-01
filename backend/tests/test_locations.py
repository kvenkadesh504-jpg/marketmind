"""Tests for Location Autocomplete API, place metadata persistence, and workflow handoff."""

from __future__ import annotations

from pathlib import Path
from typing import Any

import httpx
import pytest
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.database.db import init_db
from app.main import create_app


@pytest.fixture()
def api_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "location_test.db"
    chroma_dir = tmp_path / "location_chroma"
    monkeypatch.setenv("DATABASE_PATH", str(db_file))
    monkeypatch.setenv("CHROMA_PERSIST_DIR", str(chroma_dir))
    monkeypatch.setenv("LLM_MODE", "offline")
    monkeypatch.delenv("GOOGLE_PLACES_API_KEY", raising=False)

    get_settings.cache_clear()
    init_db(db_file)
    app = create_app()

    with TestClient(app) as client:
        yield client

    get_settings.cache_clear()


@pytest.mark.parametrize(
    ("query", "mock_rows"),
    [
        (
            "Coimbatore",
            [
                {
                    "osm_type": "relation",
                    "osm_id": 1001,
                    "name": "Coimbatore",
                    "lat": "11.0168",
                    "lon": "76.9558",
                    "address": {
                        "city": "Coimbatore",
                        "state": "Tamil Nadu",
                        "country": "India",
                    },
                },
                {
                    "osm_type": "node",
                    "osm_id": 1002,
                    "name": "RS Puram",
                    "lat": "11.0089",
                    "lon": "76.9499",
                    "address": {
                        "city": "Coimbatore",
                        "state": "Tamil Nadu",
                        "country": "India",
                    },
                },
            ],
        ),
        (
            "Chennai",
            [
                {
                    "osm_type": "relation",
                    "osm_id": 2001,
                    "name": "Chennai",
                    "lat": "13.0827",
                    "lon": "80.2707",
                    "address": {
                        "city": "Chennai",
                        "state": "Tamil Nadu",
                        "country": "India",
                    },
                },
                {
                    "osm_type": "node",
                    "osm_id": 2002,
                    "name": "T. Nagar",
                    "lat": "13.0418",
                    "lon": "80.2341",
                    "address": {
                        "city": "Chennai",
                        "state": "Tamil Nadu",
                        "country": "India",
                    },
                },
            ],
        ),
        (
            "Erode",
            [
                {
                    "osm_type": "relation",
                    "osm_id": 3001,
                    "name": "Erode",
                    "lat": "11.3410",
                    "lon": "77.7172",
                    "address": {
                        "city": "Erode",
                        "state": "Tamil Nadu",
                        "country": "India",
                    },
                },
                {
                    "osm_type": "node",
                    "osm_id": 3002,
                    "name": "Perundurai",
                    "lat": "11.2756",
                    "lon": "77.5872",
                    "address": {
                        "town": "Perundurai",
                        "state": "Tamil Nadu",
                        "country": "India",
                    },
                },
            ],
        ),
    ],
)
def test_autocomplete_nominatim_returns_multiple_suggestions(
    api_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
    query: str,
    mock_rows: list[dict[str, Any]],
) -> None:
    class _MockResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> list[dict[str, Any]]:
            return mock_rows

    class _MockClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        def __enter__(self) -> _MockClient:
            return self

        def __exit__(self, *args: object) -> None:
            return None

        def get(self, url: str, params: dict[str, Any] | None = None) -> _MockResponse:
            assert "nominatim.openstreetmap.org" in url
            assert params is not None and params["q"] == query
            return _MockResponse()

    monkeypatch.setattr(httpx, "Client", _MockClient)

    resp = api_client.get(f"/api/v1/locations/autocomplete?query={query}")
    assert resp.status_code == 200
    body = resp.json()
    assert body["provider"] == "nominatim"
    assert len(body["suggestions"]) == 2
    assert body["suggestions"][0]["name"] == query
    assert body["suggestions"][0]["state"] == "Tamil Nadu"
    assert body["suggestions"][0]["country"] == "India"


def test_autocomplete_uses_google_places_when_configured_without_exposing_key(
    api_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("GOOGLE_PLACES_API_KEY", "AIzaSyTestSecretKeyValue12345")

    class _MockResponse:
        def raise_for_status(self) -> None:
            return None

        def json(self) -> dict[str, Any]:
            return {
                "status": "OK",
                "predictions": [
                    {
                        "place_id": "gp_erode_1",
                        "description": "Erode, Tamil Nadu, India",
                        "structured_formatting": {"main_text": "Erode"},
                        "terms": [
                            {"value": "Erode"},
                            {"value": "Tamil Nadu"},
                            {"value": "India"},
                        ],
                    }
                ],
            }

    class _MockClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        def __enter__(self) -> _MockClient:
            return self

        def __exit__(self, *args: object) -> None:
            return None

        def get(self, url: str, params: dict[str, Any] | None = None) -> _MockResponse:
            assert "maps.googleapis.com" in url
            assert params is not None and params["key"] == "AIzaSyTestSecretKeyValue12345"
            return _MockResponse()

    monkeypatch.setattr(httpx, "Client", _MockClient)

    resp = api_client.get("/api/v1/locations/autocomplete?query=Erode")
    assert resp.status_code == 200
    body = resp.json()
    assert body["provider"] == "google_places"
    assert len(body["suggestions"]) == 1
    assert body["suggestions"][0]["display_name"] == "Erode, Tamil Nadu, India"
    assert "AIzaSyTestSecretKeyValue12345" not in resp.text


def test_autocomplete_returns_503_on_upstream_failure_without_fake_results(
    api_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    class _FailingClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        def __enter__(self) -> _FailingClient:
            return self

        def __exit__(self, *args: object) -> None:
            return None

        def get(self, url: str, params: dict[str, Any] | None = None) -> Any:
            raise httpx.ConnectTimeout("timed out")

    monkeypatch.setattr(httpx, "Client", _FailingClient)

    resp = api_client.get("/api/v1/locations/autocomplete?query=Coimbatore")
    assert resp.status_code == 503


def test_autocomplete_partial_comma_query_kallakurichi_tamilna(
    api_client: TestClient,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    calls: list[str] = []

    class _MockResponse:
        def __init__(self, payload: list[dict[str, Any]]) -> None:
            self._payload = payload

        def raise_for_status(self) -> None:
            return None

        def json(self) -> list[dict[str, Any]]:
            return self._payload

    class _MockClient:
        def __init__(self, *args: object, **kwargs: object) -> None:
            pass

        def __enter__(self) -> _MockClient:
            return self

        def __exit__(self, *args: object) -> None:
            return None

        def get(self, url: str, params: dict[str, Any] | None = None) -> _MockResponse:
            assert params is not None
            q = str(params["q"])
            calls.append(q)
            if q == "kallakurichi, tamilna":
                return _MockResponse([])
            return _MockResponse(
                [
                    {
                        "osm_type": "relation",
                        "osm_id": 4001,
                        "name": "Kallakurichi",
                        "lat": "11.7384",
                        "lon": "78.9639",
                        "address": {
                            "state_district": "Kallakurichi",
                            "state": "Tamil Nadu",
                            "country": "India",
                        },
                    },
                    {
                        "osm_type": "node",
                        "osm_id": 4002,
                        "name": "Kallakuruchi",
                        "lat": "11.7400",
                        "lon": "78.9600",
                        "address": {
                            "town": "Kallakuruchi",
                            "state": "Tamil Nadu",
                            "country": "India",
                        },
                    },
                ]
            )

    monkeypatch.setattr(httpx, "Client", _MockClient)

    resp = api_client.get("/api/v1/locations/autocomplete?query=kallakurichi,tamilna")
    assert resp.status_code == 200
    body = resp.json()
    assert calls == ["kallakurichi, tamilna", "kallakurichi"]
    assert [item["display_name"] for item in body["suggestions"]] == [
        "Kallakurichi, Tamil Nadu, India",
        "Kallakuruchi, Tamil Nadu, India",
    ]


def test_selected_location_and_metadata_persisted_and_isolated_per_campaign(
    api_client: TestClient,
) -> None:
    erode_meta = {
        "place_id": "osm:relation:3001",
        "display_name": "Erode, Tamil Nadu, India",
        "name": "Erode",
        "city": "Erode",
        "state": "Tamil Nadu",
        "country": "India",
        "latitude": 11.3410,
        "longitude": 77.7172,
        "source": "nominatim",
    }
    first = api_client.post(
        "/api/v1/campaign-brief",
        json={
            "business_name": "Kaveri Textiles",
            "industry": "Textiles",
            "location": "Erode, Tamil Nadu, India",
            "location_metadata": erode_meta,
            "product_or_offer": "Handloom cotton sarees",
            "target_audience": "Boutique buyers across Tamil Nadu",
            "campaign_goal": "150 wholesale enquiries in 30 days",
            "total_budget": 15000.0,
            "campaign_duration_days": 30,
            "target_conversions": 150,
            "auto_analyze": True,
        },
    )
    assert first.status_code == 201
    first_body = first.json()
    first_id = first_body["campaign_id"]

    second = api_client.post(
        "/api/v1/campaign-brief",
        json={
            "business_name": "Marina Roasters",
            "industry": "Food & Beverage",
            "location": "Chennai, Tamil Nadu, India",
            "product_or_offer": "Filter coffee subscriptions",
            "target_audience": "Working professionals in Chennai",
            "campaign_goal": "200 monthly subscribers",
            "total_budget": 20000.0,
            "campaign_duration_days": 30,
            "target_conversions": 200,
            "auto_analyze": True,
        },
    )
    assert second.status_code == 201
    second_id = second.json()["campaign_id"]
    assert first_id != second_id

    fetched_first = api_client.get(f"/api/v1/campaign-brief/{first_id}").json()
    assert fetched_first["location"] == "Erode, Tamil Nadu, India"
    assert fetched_first["location_metadata"]["place_id"] == "osm:relation:3001"
    assert (
        fetched_first["analysis"]["business_overview"]["business_location"]
        == "Erode, Tamil Nadu, India"
    )

    fetched_second = api_client.get(f"/api/v1/campaign-brief/{second_id}").json()
    assert fetched_second["location"] == "Chennai, Tamil Nadu, India"

    wf_resp = api_client.post(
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
    assert wf_resp.status_code == 201
    wf = wf_resp.json()
    assert wf["location"] == "Erode, Tamil Nadu, India"
    assert "Erode, Tamil Nadu, India" in wf["research_output"]["summary"]
