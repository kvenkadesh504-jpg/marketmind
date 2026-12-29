"""Multi-business isolation, dynamic KPI targets, and PDF report export tests."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from app.config.settings import get_settings
from app.database.db import init_db
from app.main import create_app


@pytest.fixture()
def multi_business_client(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> TestClient:
    db_file = tmp_path / "multi_biz.db"
    chroma_dir = tmp_path / "multi_chroma"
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
    ("business_name", "industry", "location", "offer", "audience", "goal", "budget", "target_regs"),
    [
        (
            "Loom & Thread Apparel",
            "Retail & Clothing",
            "Bengaluru, Karnataka",
            "Handloom linen shirts",
            "Urban professionals aged 25-40",
            "Generate 125 online orders in 30 days",
            25000.0,
            125,
        ),
        (
            "CarePlus Diagnostics",
            "Healthcare",
            "Kochi, Kerala",
            "Preventive annual health checkup",
            "Families and seniors aged 35-65",
            "Book 200 preventive checkup appointments in 30 days",
            40000.0,
            200,
        ),
        (
            "PulseOps Cloud",
            "B2B SaaS",
            "Pune, Maharashtra",
            "Automated incident response platform",
            "DevOps leads at mid-size tech firms",
            "Generate 60 qualified product demos in 30 days",
            60000.0,
            60,
        ),
    ],
)
def test_multi_business_workflow_dynamic_targets_and_pdf_export(
    multi_business_client: TestClient,
    business_name: str,
    industry: str,
    location: str,
    offer: str,
    audience: str,
    goal: str,
    budget: float,
    target_regs: int,
) -> None:
    payload = {
        "business_name": business_name,
        "industry": industry,
        "product_or_offer": offer,
        "location": location,
        "target_audience": audience,
        "campaign_goal": goal,
        "campaign_duration_days": 30,
        "total_budget": budget,
        "target_registrations": target_regs,
        "primary_conversion": "Completed booking or sign-up",
        "secondary_conversion": "General enquiry",
        "brand_tone": "Clear, helpful, honest",
        "approved_claims": [],
        "prohibited_claims": ["Guaranteed outcomes"],
        "human_approval_decision": "PENDING",
    }

    start_resp = multi_business_client.post("/api/v1/workflows/run", json=payload)
    assert start_resp.status_code == 201
    run_id = start_resp.json()["run_id"]
    assert start_resp.json()["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert start_resp.json()["execution_output"] == {}

    # Approve and run simulation + analytics
    approve_resp = multi_business_client.post(
        f"/api/v1/workflows/{run_id}/approval",
        json={"decision": "APPROVED", "feedback_note": f"Approved {business_name}"},
    )
    assert approve_resp.status_code == 200
    detail = approve_resp.json()
    assert detail["workflow_status"] == "COMPLETED"
    assert detail["campaign_status"] == "SIMULATED_COMPLETED"

    # Zero CodeUp / Coimbatore / Python / Java contamination across outputs
    blob = json.dumps(
        {
            "research": detail["research_output"],
            "customer": detail["customer_output"],
            "strategy": detail["strategy_output"],
            "content": detail["content_output"],
            "report": detail["final_report"],
        }
    ).lower()
    for leaked in ("codeup", "coimbatore", "python", "java", "free introductory session"):
        assert leaked not in blob
    assert business_name.lower() in blob

    # Dynamic CPL & CPC targets computed from actual budget and target conversions
    kpis = {k["kpi_name"]: k for k in detail["analytics_output"]["kpis"]}
    expected_cpl = budget / target_regs
    expected_cpc = budget / (target_regs / 0.05)
    assert f"₹{expected_cpl:,.2f}" == kpis["Cost per Registration (CPL)"]["target_display"]
    assert f"₹{expected_cpc:,.2f}" in kpis["CPC"]["target_display"]
    assert kpis["ROAS"]["numeric_value"] is None

    # PDF report export returns valid PDF bytes containing business info & disclosure
    pdf_resp = multi_business_client.get(f"/api/v1/workflows/{run_id}/report.pdf")
    assert pdf_resp.status_code == 200
    assert pdf_resp.headers["content-type"] == "application/pdf"
    assert pdf_resp.content.startswith(b"%PDF-")
    assert business_name.encode("latin-1", errors="ignore") in pdf_resp.content
    assert b"Forecast / Estimated Results" in pdf_resp.content
