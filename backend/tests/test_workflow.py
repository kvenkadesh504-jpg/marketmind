"""Day 2 Phase 1 QA suite covering canonical backend/app/ and Streamlit adapter."""

from __future__ import annotations

from pathlib import Path

import pytest
from streamlit.testing.v1 import AppTest

from app.agents.analytics_optimizer_agent import (
    evaluate_ab_test_result,
    run_analytics_optimizer_agent,
    separate_forecast_and_actual_rows,
)
from app.agents.content_agent import run_content_agent
from app.data import CODEUP_BENCHMARK_ADS, CODEUP_DEFAULT_INPUT
from app.database import get_workflow_run, init_db, list_agent_outputs, list_workflow_runs
from app.models import BusinessGoalInput
from app.orchestration import run_marketing_workflow
from app.services import validate_content_with_brand_guard

PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent
STREAMLIT_APP_PATH = PROJECT_ROOT / "streamlit_app" / "app.py"

FORBIDDEN_CUSTOMER_UI_TERMS = (
    "DEMO DATA",
    "SIMULATED DATA",
    "DEMO CAMPAIGN",
    "SIMULATED REGISTRATIONS",
)


def test_all_six_agents_importable() -> None:
    from app.agents import (
        run_analytics_optimizer_agent,
        run_content_agent,
        run_customer_agent,
        run_execution_agent,
        run_research_agent,
        run_strategy_agent,
    )

    assert all(
        callable(fn)
        for fn in (
            run_research_agent,
            run_customer_agent,
            run_strategy_agent,
            run_content_agent,
            run_execution_agent,
            run_analytics_optimizer_agent,
        )
    )


def test_full_langgraph_workflow_approved(tmp_path: Path) -> None:
    db_file = tmp_path / "test_marketmind.db"
    run_id, final_state = run_marketing_workflow(
        CODEUP_DEFAULT_INPUT,
        persist=True,
        db_path=db_file,
    )

    assert run_id.startswith("run_")
    assert final_state["workflow_status"] == "COMPLETED"
    assert final_state["errors"] == []

    assert final_state["research_output"]["data_label"] == "Unverified Baseline"
    assert final_state["customer_output"]["data_label"] == "Unverified Baseline"
    assert len(final_state["personas"]) >= 2
    assert final_state["strategy_output"]["data_label"] == "Unverified Baseline"
    assert final_state["content_output"]["data_label"] == "Sample Business Profile"
    assert final_state["execution_output"]["data_label"] == "Forecast / Estimated Results"
    assert final_state["analytics_output"]["data_label"] == "Forecast / Estimated Results"
    assert final_state["final_report"]["data_label"] == "Campaign Intelligence Report"
    assert "modeled estimates" in final_state["final_report"]["disclaimer"]

    assert all(
        row["data_status"] == "SIMULATED"
        for row in final_state["execution_output"]["simulated_rows"]
    )
    assert all(
        kpi["data_status"] == "SIMULATED"
        for kpi in final_state["analytics_output"]["kpis"]
    )

    kpis = {k["kpi_name"]: k for k in final_state["analytics_output"]["kpis"]}
    assert kpis["ROAS"]["numeric_value"] is None
    assert "Not set" in kpis["ROAS"]["value_display"]
    assert "winner NOT declared" in final_state["analytics_output"]["ab_test_assessment"]

    saved = get_workflow_run(run_id, db_path=db_file)
    assert saved is not None
    assert saved["business_name"] == "CodeUp Academy"
    assert saved["workflow_status"] == "COMPLETED"
    assert saved["data_status"] == "SIMULATED"

    agent_rows = list_agent_outputs(run_id, db_path=db_file)
    assert len(agent_rows) == 6
    assert [row["agent_order"] for row in agent_rows] == [1, 2, 3, 4, 5, 6]


@pytest.mark.parametrize("decision", ["PENDING", "REJECTED", "REVISION_REQUESTED"])
def test_human_approval_checkpoint_blocks_execution(
    tmp_path: Path,
    decision: str,
) -> None:
    db_file = tmp_path / f"test_checkpoint_{decision}.db"
    blocked_input = BusinessGoalInput(
        **{**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": decision}
    )

    run_id, final_state = run_marketing_workflow(
        blocked_input,
        persist=True,
        db_path=db_file,
    )

    assert final_state["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert final_state["campaign_status"] == f"PAUSED_{decision}"
    assert final_state["execution_output"] == {}
    assert final_state["analytics_output"] == {}
    assert final_state["final_report"]["approval_status"] == decision
    assert len(list_workflow_runs(db_path=db_file)) == 1
    assert get_workflow_run(run_id, db_path=db_file) is not None


def test_brand_guard_rejects_prohibited_job_guarantee() -> None:
    bad_content = {
        "variants": [
            {
                "ad_variant": "BAD-01",
                "headline": "100% Guaranteed Job in Python",
                "body_copy": "Join now for guaranteed placement.",
                "cta": "Explore Courses",
            }
        ]
    }
    guard = validate_content_with_brand_guard(bad_content)
    assert guard["overall_status"] == "REJECT"
    assert guard["rejected_count"] == 1
    assert any("Prohibited claim" in r for r in guard["checks"][0]["reasons"])


def test_ab_testing_suppresses_winner_on_insufficient_data() -> None:
    insufficient = evaluate_ab_test_result(
        pair_id="AB-01",
        variant_a="01-A",
        variant_b="01-B",
        conversions_a=18,
        conversions_b=8,
        visitors_a=300,
        visitors_b=300,
    )
    assert insufficient["has_sufficient_data"] is False
    assert insufficient["winner"] is None
    assert "winner NOT declared" in insufficient["assessment"]

    sufficient = evaluate_ab_test_result(
        pair_id="AB-01",
        variant_a="01-A",
        variant_b="01-B",
        conversions_a=35,
        conversions_b=52,
        visitors_a=800,
        visitors_b=800,
    )
    assert sufficient["has_sufficient_data"] is True
    assert sufficient["winner"] == "01-B"

    content = run_content_agent({})
    pairs: dict[str, list[dict[str, str]]] = {}
    for variant in content["variants"]:
        pairs.setdefault(variant["ab_pair_id"], []).append(variant)

    assert len(pairs) >= 3
    for pair_id, items in pairs.items():
        assert len(items) == 2, f"Expected A/B pair for {pair_id}"
        a, b = items[0], items[1]
        assert a["target_persona"] == b["target_persona"]
        assert a["body_copy"] == b["body_copy"]
        headline_changed = a["headline"] != b["headline"]
        cta_changed = a["cta"] != b["cta"]
        assert headline_changed ^ cta_changed, f"{pair_id} must change exactly one variable"


def test_forecast_and_actual_data_separation() -> None:
    mixed_rows = [
        {
            "channel": "Meta",
            "impressions": 10000,
            "clicks": 300,
            "landing_page_visitors": 280,
            "registrations": 14,
            "spend": 4500.0,
            "attributed_revenue": None,
            "data_status": "SIMULATED",
        },
        {
            "channel": "Real Consented Email",
            "impressions": 500,
            "clicks": 100,
            "landing_page_visitors": 95,
            "registrations": 25,
            "spend": 0.0,
            "attributed_revenue": 15000.0,
            "data_status": "REAL",
        },
    ]

    separated = separate_forecast_and_actual_rows(mixed_rows)
    assert len(separated["forecast_rows"]) == 1
    assert len(separated["actual_rows"]) == 1

    analytics = run_analytics_optimizer_agent(
        {
            "campaign_duration_days": 30,
            "target_registrations": 200,
            "total_budget": 10000.0,
            "execution_output": {"simulated_rows": mixed_rows},
        }
    )

    assert analytics["forecast_rows_count"] == 1
    assert analytics["actual_rows_count"] == 1
    kpis = {k["kpi_name"]: k for k in analytics["kpis"]}
    assert kpis["Registrations"]["numeric_value"] == 14.0
    assert kpis["ROAS"]["numeric_value"] is None
    assert "Not set" in kpis["ROAS"]["value_display"]


def test_benchmark_ads_and_consent_rules(tmp_path: Path) -> None:
    assert len(CODEUP_BENCHMARK_ADS) == 10
    assert [ad["ad_id"] for ad in CODEUP_BENCHMARK_ADS] == [f"{i:02d}" for i in range(1, 11)]
    assert all(ad["data_label"] == "Sample Business Profile" for ad in CODEUP_BENCHMARK_ADS)

    db_file = tmp_path / "consent.db"
    _, state = run_marketing_workflow(CODEUP_DEFAULT_INPUT, persist=True, db_path=db_file)
    rules = state["execution_output"]["signup_form_rules"]
    assert rules["email_consent_default"] is False
    assert rules["email_requires_consent"] is True
    assert rules["real_personal_data_used"] is False
    assert "one registration per unique email" in rules["deduplication_rule"].lower()


def test_sqlite_save_workflow_run_persists_actual_trace_statuses(tmp_path: Path) -> None:
    from app.database.db import save_workflow_run

    db_file = tmp_path / "trace_status.db"
    state = {
        "business_name": "CodeUp Academy",
        "campaign_goal": "Test failure logging",
        "total_budget": 10000.0,
        "campaign_duration_days": 30,
        "approval_status": "PENDING",
        "workflow_status": "FAILED",
        "campaign_status": "PAUSED_PENDING",
        "research_output": {"summary": "ok"},
        "customer_output": {},
        "strategy_output": {},
        "content_output": {},
        "execution_output": {},
        "analytics_output": {},
        "execution_trace": [
            {"stage": "Market Research Agent", "status": "COMPLETED", "timestamp": "2026-12-25T00:00:00+00:00"},
            {"stage": "Customer Intelligence Agent", "status": "FAILED", "timestamp": "2026-12-25T00:00:01+00:00"},
            {"stage": "Marketing Strategy Agent", "status": "FAILED", "timestamp": "2026-12-25T00:00:02+00:00"},
            {"stage": "Campaign Execution Agent", "status": "FAILED", "timestamp": "2026-12-25T00:00:03+00:00"},
        ],
        "errors": ["Customer Intelligence Agent failed: simulated error"],
    }

    save_workflow_run("run_trace_bug_check", state, db_path=db_file)
    rows = {r["agent_id"]: r["status"] for r in list_agent_outputs("run_trace_bug_check", db_path=db_file)}

    assert rows["market_research_agent"] == "COMPLETED"
    assert rows["customer_intelligence_agent"] == "FAILED"
    assert rows["marketing_strategy_agent"] == "FAILED"
    assert rows["creative_content_agent"] == "SKIPPED"
    assert rows["campaign_execution_agent"] == "FAILED"
    assert rows["analytics_optimization_agent"] == "SKIPPED"


def test_streamlit_command_center_imports_shared_backend_and_runs(
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    temp_db = tmp_path / "apptest.db"
    monkeypatch.setenv("DATABASE_PATH", str(temp_db))

    from app.config.settings import get_settings

    get_settings.cache_clear()
    init_db(temp_db)

    at = AppTest.from_file(str(STREAMLIT_APP_PATH), default_timeout=30).run()
    assert not at.exception
    assert len(at.card) >= 6

    # Submitting blank form warns instead of running with hardcoded demo data
    at.form_submit_button[0].click().run()
    assert not at.exception
    assert at.warning

    # Fill generic user-provided business details and approve simulation
    at.text_input(key="input_business_name").set_value("Test Studio")
    at.text_input(key="input_industry").set_value("Education")
    at.text_input(key="input_location").set_value("Chennai, Tamil Nadu")
    at.text_input(key="input_offer").set_value("Introductory Workshop")
    at.text_input(key="input_audience").set_value("University students")
    at.text_input(key="input_goal").set_value("100 completed registrations in 30 days")
    at.number_input(key="input_budget").set_value(10000.0)
    at.selectbox(key="input_approval").set_value("APPROVED")

    at.form_submit_button[0].click().run()
    assert not at.exception
    assert at.success

    metric_labels = {m.label for m in at.metric}
    assert {
        "Projected Registrations",
        "CTR",
        "Conversion Rate",
        "Cost per Registration (CPL)",
        "ROAS",
    }.issubset(metric_labels)
    assert len(at.get("plotly_chart")) == 2

    ui_text_blob = "\n".join(
        [m.value for m in at.markdown]
        + [c.value for c in at.caption]
        + [s.value for s in at.subheader]
        + [t.value for t in at.title]
        + [c.label or "" for c in at.card]
        + [c.caption_text or "" for c in at.card]
    )
    assert "Sample Business Profile" in ui_text_blob
    assert "Forecast / Estimated Results" in ui_text_blob
    assert "Campaign Intelligence Report" in ui_text_blob
    assert "Projected Registrations" in ui_text_blob
    for forbidden in FORBIDDEN_CUSTOMER_UI_TERMS:
        assert forbidden not in ui_text_blob.upper(), f"Found forbidden UI term: {forbidden}"

    runs = list_workflow_runs(db_path=temp_db)
    assert len(runs) == 1
    assert len(list_agent_outputs(runs[0]["run_id"], db_path=temp_db)) == 6

    at.selectbox(key="input_approval").select("PENDING")
    at.form_submit_button[0].click().run()
    assert not at.exception
    assert len(list_workflow_runs(db_path=temp_db)) == 2
    get_settings.cache_clear()
