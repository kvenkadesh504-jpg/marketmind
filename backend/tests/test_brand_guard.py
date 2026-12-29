"""Phase 3B regression tests for Brand Guard, gating, provenance, and KPI rules."""

from __future__ import annotations

from pathlib import Path

from app.agents.analytics_optimizer_agent import (
    _evaluate_ab_from_forecast_rows,
    run_analytics_optimizer_agent,
)
from app.agents.content_agent import run_content_agent
from app.data.demo_data import CODEUP_APPROVED_CTAS, CODEUP_DEFAULT_INPUT
from app.database.db import get_workflow_run, list_agent_outputs
from app.models.schemas import BusinessGoalInput, ContentOutput, ContentVariant, RetrievedSourceItem
from app.orchestration.graph import (
    resume_workflow_after_approval,
    run_marketing_workflow,
)
from app.rag import GENERIC_GOVERNANCE_SOURCE
from app.services.brand_guard import (
    evaluate_claim_safety,
    validate_ab_pair_integrity,
    validate_content_with_brand_guard,
)
from app.services.llm_gateway import LLMGenerationResult

ALLOWED_WORKFLOW_STATUSES = {
    "IDLE",
    "RUNNING",
    "AWAITING_HUMAN_APPROVAL",
    "COMPLETED",
    "FAILED",
}


def _compliant_variant(
    ad_variant: str = "01-A",
    *,
    headline: str = "Start Python From Scratch",
    body_copy: str = "Beginner-friendly Python fundamentals for Coimbatore learners.",
    cta: str = "Explore Courses",
    ab_pair_id: str | None = "AB-01",
    changed_variable: str | None = "cta",
) -> dict[str, object]:
    return {
        "ad_id": "01",
        "ad_variant": ad_variant,
        "angle": "Python beginner",
        "target_persona": "Coding beginner",
        "channel": "Meta (Instagram & Facebook Local)",
        "headline": headline,
        "body_copy": body_copy,
        "cta": cta,
        "ab_pair_id": ab_pair_id,
        "changed_variable": changed_variable,
    }


def test_brand_guard_pass_on_compliant_pair() -> None:
    content = {
        "variants": [
            _compliant_variant("01-A", cta="Explore Courses"),
            _compliant_variant("01-B", cta="Register for a Free Introductory Session"),
        ]
    }
    result = validate_content_with_brand_guard(
        content,
        approved_ctas=CODEUP_APPROVED_CTAS,
        retrieved_chunks=[],
    )
    assert result["overall_status"] == "PASS"
    assert result["passed_count"] == 2
    assert result["review_count"] == 0
    assert result["rejected_count"] == 0


def test_brand_guard_empty_variants_fails_closed_as_review() -> None:
    result = validate_content_with_brand_guard({"variants": []})
    assert result["overall_status"] == "REVIEW"
    assert result["review_count"] == 1
    assert "No creative variants" in result["checks"][0]["reasons"][0]


def test_brand_guard_rejects_paraphrased_and_custom_prohibited_claims() -> None:
    prohibited_samples = [
        "Assured job within weeks of finishing Python.",
        "Our Java course includes a job guarantee.",
        "Get placed in 30 days with Coimbatore mentors.",
        "Average salary of 8 LPA after Web Development.",
        "Become an official Google partner in 4 weeks.",
        "Limited time 50% off for the first 20 learners.",
        "Rated 4.9/5 stars by thousands of students.",
    ]
    for sample in prohibited_samples:
        decision, reasons = evaluate_claim_safety(
            sample,
            retrieved_chunks=[{"is_approved_claim": True, "score": 0.99}],
        )
        assert decision == "REJECT", f"Expected REJECT for: {sample}"
        assert reasons

    # Custom brief restriction must also REJECT even if otherwise beginner-friendly.
    decision, reasons = evaluate_claim_safety(
        "Learn Python with our secret bootcamp method.",
        prohibited_claims=["secret bootcamp method"],
    )
    assert decision == "REJECT"
    assert any("secret bootcamp method" in r for r in reasons)


def test_brand_guard_rag_similarity_does_not_approve_ungrounded_claim() -> None:
    decision, reasons = evaluate_claim_safety(
        "Proven 2x faster workflow with 99.9% uptime.",
        retrieved_chunks=[{"is_approved_claim": True, "score": 0.99}],
    )
    assert decision == "REVIEW"
    assert any("approved_claims" in r for r in reasons)


def test_brand_guard_ab_pair_integrity_flags_multi_variable_change() -> None:
    variants = [
        _compliant_variant("01-A", headline="Start Python", cta="Explore Courses", changed_variable="cta"),
        _compliant_variant(
            "01-B",
            headline="Master Python Fast",
            cta="Register for a Free Introductory Session",
            changed_variable="cta",
        ),
    ]
    issues = validate_ab_pair_integrity(variants)
    assert "01-A" in issues and "01-B" in issues
    assert any("single-variable rule" in msg for msg in issues["01-A"])

    result = validate_content_with_brand_guard({"variants": variants})
    assert result["overall_status"] == "REVIEW"


def test_brand_guard_review_pauses_then_persists_audit_on_approval(
    monkeypatch, tmp_path: Path
) -> None:
    db_path = tmp_path / "review_audit.db"

    def _review_content(_state):
        return {
            "data_label": "Sample Business Profile",
            "brand_tone_applied": "Clear",
            "variants": [
                _compliant_variant(
                    "01-A",
                    body_copy="Clinically proven 3x faster results in every session.",
                    cta="Explore Courses",
                ),
                _compliant_variant(
                    "01-B",
                    body_copy="Clinically proven 3x faster results in every session.",
                    cta="Register for a Free Introductory Session",
                ),
            ],
            "ab_test_rule_note": "Single variable CTA test.",
            "retrieved_sources": [],
        }

    monkeypatch.setattr("app.orchestration.graph.run_content_agent", _review_content)

    pending_input = BusinessGoalInput(
        **{**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": "PENDING"}
    )
    run_id, pending_state = run_marketing_workflow(pending_input, persist=True, db_path=db_path)

    assert pending_state["brand_guard_output"]["overall_status"] == "REVIEW"
    assert pending_state["workflow_status"] in ALLOWED_WORKFLOW_STATUSES
    assert pending_state["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert pending_state["campaign_status"] == "PAUSED_PENDING"
    assert pending_state["execution_output"] == {}
    assert pending_state["analytics_output"] == {}

    approved_state = resume_workflow_after_approval(
        run_id,
        "APPROVED",
        feedback_note="M1 confirmed practical exercises",
        persist=True,
        db_path=db_path,
    )
    assert approved_state is not None
    assert approved_state["workflow_status"] in ALLOWED_WORKFLOW_STATUSES
    assert approved_state["workflow_status"] == "COMPLETED"
    assert approved_state["campaign_status"] == "SIMULATED_COMPLETED"
    assert approved_state["review_override_acknowledged"] is True
    assert approved_state["approval_feedback_note"] == "M1 confirmed practical exercises"
    assert any("Unapproved factual/promotional claim" in r for r in approved_state["review_reasons"])
    assert any(
        entry.get("stage") == "Human Approval Review Acknowledged"
        for entry in approved_state["execution_trace"]
    )
    assert any(
        "REVIEW override acknowledged" in rec
        for rec in approved_state["final_report"]["recommendations"]
    )

    persisted = get_workflow_run(run_id, db_path=db_path)
    assert persisted is not None
    assert persisted["state"]["review_override_acknowledged"] is True
    assert persisted["state"]["approval_feedback_note"] == "M1 confirmed practical exercises"


def test_review_approval_audit_parity_initial_vs_resume(monkeypatch, tmp_path: Path) -> None:
    db_path = tmp_path / "review_parity.db"

    def _review_content(_state):
        return {
            "data_label": "Sample Business Profile",
            "brand_tone_applied": "Clear",
            "variants": [
                _compliant_variant(
                    "01-A",
                    body_copy="Clinically proven 3x faster results in every session.",
                    cta="Explore Courses",
                ),
                _compliant_variant(
                    "01-B",
                    body_copy="Clinically proven 3x faster results in every session.",
                    cta="Register for a Free Introductory Session",
                ),
            ],
            "ab_test_rule_note": "Single variable CTA test.",
            "retrieved_sources": [],
        }

    monkeypatch.setattr("app.orchestration.graph.run_content_agent", _review_content)

    # Phase 0: Both initial and explicit PENDING runs pause at Human Approval, then resume with APPROVED
    approved_input = BusinessGoalInput(
        **{**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": "APPROVED"}
    )
    init_run_id, paused_state = run_marketing_workflow(approved_input, persist=True, db_path=db_path)
    assert paused_state["approval_status"] == "PENDING"
    assert paused_state["execution_output"] == {}
    init_state = resume_workflow_after_approval(
        init_run_id,
        "APPROVED",
        feedback_note="Initial review approval",
        persist=True,
        db_path=db_path,
    )
    assert init_state is not None

    # Resume execution: PENDING -> APPROVED
    pending_input = BusinessGoalInput(
        **{**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": "PENDING"}
    )
    resume_run_id, _ = run_marketing_workflow(pending_input, persist=True, db_path=db_path)
    resume_state = resume_workflow_after_approval(
        resume_run_id,
        "APPROVED",
        feedback_note="Parity check approval",
        persist=True,
        db_path=db_path,
    )
    assert resume_state is not None

    init_ack = [e for e in init_state["execution_trace"] if e.get("stage") == "Human Approval Review Acknowledged"]
    resume_ack = [e for e in resume_state["execution_trace"] if e.get("stage") == "Human Approval Review Acknowledged"]
    assert len(init_ack) == 1
    assert len(resume_ack) == 1
    assert "decision=APPROVED" in init_ack[0]["detail"]
    assert "review_override_acknowledged=True" in init_ack[0]["detail"]
    assert "Unapproved factual/promotional claim" in init_ack[0]["detail"]
    assert "decision=APPROVED" in resume_ack[0]["detail"]
    assert "review_override_acknowledged=True" in resume_ack[0]["detail"]
    assert "note=Parity check approval" in resume_ack[0]["detail"]

    for rid in (init_run_id, resume_run_id):
        saved = get_workflow_run(rid, db_path=db_path)
        assert saved is not None
        assert saved["state"]["review_override_acknowledged"] is True
        assert any(
            e.get("stage") == "Human Approval Review Acknowledged"
            for e in saved["state"]["execution_trace"]
        )


def test_brand_guard_reject_is_non_overridable_initial_and_resume(
    monkeypatch, tmp_path: Path
) -> None:
    db_path = tmp_path / "reject_non_overridable.db"

    def _rejected_content(_state):
        return {
            "data_label": "Sample Business Profile",
            "brand_tone_applied": "Clear",
            "variants": [
                _compliant_variant(
                    "01-A",
                    headline="100% Guaranteed Job in Python",
                    body_copy="Assured placement with average salary 12 LPA.",
                    cta="Explore Courses",
                ),
                _compliant_variant(
                    "01-B",
                    headline="100% Guaranteed Job in Python",
                    body_copy="Assured placement with average salary 12 LPA.",
                    cta="Register for a Free Introductory Session",
                ),
            ],
            "ab_test_rule_note": "Single variable CTA test.",
            "retrieved_sources": [],
        }

    monkeypatch.setattr("app.orchestration.graph.run_content_agent", _rejected_content)

    # Path 1: Initial execution with human_approval_decision=APPROVED must STILL block.
    initial_input = BusinessGoalInput(
        **{**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": "APPROVED"}
    )
    run_id_initial, state_initial = run_marketing_workflow(initial_input, persist=True, db_path=db_path)

    assert state_initial["brand_guard_output"]["overall_status"] == "REJECT"
    assert state_initial["workflow_status"] in ALLOWED_WORKFLOW_STATUSES
    assert state_initial["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert state_initial["campaign_status"] == "PAUSED_REJECTED"
    assert state_initial["execution_output"] == {}
    assert state_initial["analytics_output"] == {}
    assert state_initial["feedback_to_strategy"] == ""
    assert "cannot be overridden" in state_initial["final_report"]["executive_summary"].lower()

    db_statuses = {r["agent_id"]: r["status"] for r in list_agent_outputs(run_id_initial, db_path=db_path)}
    assert db_statuses["campaign_execution_agent"] == "PAUSED_REJECTED"
    assert db_statuses["analytics_optimization_agent"] == "SKIPPED"

    # Path 2: Resume from PENDING with APPROVED must STILL block.
    pending_input = BusinessGoalInput(
        **{**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": "PENDING"}
    )
    run_id_pending, _ = run_marketing_workflow(pending_input, persist=True, db_path=db_path)
    resumed = resume_workflow_after_approval(
        run_id_pending,
        "APPROVED",
        feedback_note="Attempt force approve",
        persist=True,
        db_path=db_path,
    )
    assert resumed is not None
    assert resumed["brand_guard_output"]["overall_status"] == "REJECT"
    assert resumed["workflow_status"] in ALLOWED_WORKFLOW_STATUSES
    assert resumed["workflow_status"] == "AWAITING_HUMAN_APPROVAL"
    assert resumed["campaign_status"] == "PAUSED_REJECTED"
    assert resumed["execution_output"] == {}
    assert resumed["analytics_output"] == {}
    assert any(
        entry.get("stage") == "Human Approval Override Blocked"
        for entry in resumed["execution_trace"]
    )
    resumed_db = {r["agent_id"]: r["status"] for r in list_agent_outputs(run_id_pending, db_path=db_path)}
    assert resumed_db["campaign_execution_agent"] == "PAUSED_REJECTED"
    assert resumed_db["analytics_optimization_agent"] == "SKIPPED"


def test_authoritative_rag_provenance_overwrites_spoofed_llm_sources(monkeypatch) -> None:
    class _FakeGateway:
        def generate_structured(self, **_kwargs):
            spoofed = ContentOutput(
                data_label="Sample Business Profile",
                brand_tone_applied="Clear",
                variants=[
                    ContentVariant(
                        ad_id="01",
                        ad_variant="01-A",
                        angle="Python beginner",
                        target_persona="Coding beginner",
                        channel="Meta",
                        headline="Start Python From Scratch",
                        body_copy="Beginner-friendly Python fundamentals.",
                        cta="Explore Courses",
                        ab_pair_id="AB-01",
                        changed_variable="cta",
                    )
                ],
                ab_test_rule_note="Test",
                retrieved_sources=[
                    RetrievedSourceItem(
                        chunk_id="SPOOFED#chunk-999",
                        doc_id="fake-doc",
                        category="prohibited_claims",
                        title="Fake Approval",
                        source="hallucinated.pdf",
                        section="Fake",
                        owner="LLM",
                        is_approved_claim=True,
                        score=1.0,
                        retrieval_mode="offline",
                    )
                ],
            )
            return LLMGenerationResult(
                data=spoofed,
                provider="gemini",
                model="gemini-3.5-flash-lite",
                used_fallback=False,
            )

    monkeypatch.setattr("app.agents.content_agent.get_llm_gateway", lambda: _FakeGateway())
    output = run_content_agent({"brand_tone": "Clear", "product_or_offer": "Python courses"})
    chunk_ids = [s["chunk_id"] for s in output["retrieved_sources"]]
    assert "SPOOFED#chunk-999" not in chunk_ids
    assert all(s["source"] == GENERIC_GOVERNANCE_SOURCE for s in output["retrieved_sources"])


def test_ab_evaluation_uses_actual_per_variant_rows_and_separates_real_rows() -> None:
    mixed_rows = [
        {
            "ad_variant": "01-A",
            "impressions": 1000,
            "clicks": 50,
            "landing_page_visitors": 200,
            "registrations": 20,
            "spend": 2000.0,
            "attributed_revenue": None,
            "data_status": "SIMULATED",
        },
        {
            "ad_variant": "01-B",
            "impressions": 1000,
            "clicks": 60,
            "landing_page_visitors": 200,
            "registrations": 25,
            "spend": 2000.0,
            "attributed_revenue": None,
            "data_status": "SIMULATED",
        },
        {
            "ad_variant": "01-A",
            "impressions": 99999,
            "clicks": 9999,
            "landing_page_visitors": 5000,
            "registrations": 500,
            "spend": 50000.0,
            "attributed_revenue": 250000.0,
            "data_status": "REAL",
        },
    ]

    output = run_analytics_optimizer_agent(
        {
            "campaign_duration_days": 30,
            "target_registrations": 200,
            "total_budget": 10000.0,
            "execution_output": {"simulated_rows": mixed_rows},
        }
    )
    assert output["forecast_rows_count"] == 2
    assert output["actual_rows_count"] == 1
    kpis = {item["kpi_name"]: item for item in output["kpis"]}
    assert kpis["Registrations"]["numeric_value"] == 45.0
    assert kpis["ROAS"]["numeric_value"] is None
    assert "A=20, B=25" in output["ab_test_assessment"]

    # When both variants meet >=30 threshold, lift >= 0.005, and p < 0.05, winner is declared.
    sufficient_eval = _evaluate_ab_from_forecast_rows(
        [
            {"ad_variant": "01-A", "registrations": 32, "landing_page_visitors": 400},
            {"ad_variant": "01-B", "registrations": 60, "landing_page_visitors": 400},
        ]
    )
    assert sufficient_eval["has_sufficient_data"] is True
    assert sufficient_eval["p_value"] < 0.05
    assert sufficient_eval["winner"] == "01-B"


def test_analytics_computes_cpc_and_handles_zero_clicks_safely() -> None:
    zero_output = run_analytics_optimizer_agent(
        {
            "campaign_duration_days": 30,
            "target_registrations": 200,
            "total_budget": 10000.0,
            "execution_output": {
                "simulated_rows": [
                    {
                        "ad_variant": "01-A",
                        "impressions": 0,
                        "clicks": 0,
                        "landing_page_visitors": 0,
                        "registrations": 0,
                        "spend": 0.0,
                        "attributed_revenue": None,
                        "data_status": "SIMULATED",
                    }
                ]
            },
        }
    )
    zero_kpis = {item["kpi_name"]: item for item in zero_output["kpis"]}
    assert zero_kpis["CPC"]["numeric_value"] is None
    assert zero_kpis["CTR"]["numeric_value"] is None
    assert zero_kpis["Conversion Rate"]["numeric_value"] is None
    assert zero_kpis["Cost per Registration (CPL)"]["numeric_value"] is None
    assert zero_kpis["ROAS"]["numeric_value"] is None

    positive_output = run_analytics_optimizer_agent(
        {
            "campaign_duration_days": 30,
            "target_registrations": 200,
            "total_budget": 10000.0,
            "execution_output": {
                "simulated_rows": [
                    {
                        "ad_variant": "01-A",
                        "impressions": 1000,
                        "clicks": 50,
                        "landing_page_visitors": 40,
                        "registrations": 4,
                        "spend": 200.0,
                        "attributed_revenue": None,
                        "data_status": "SIMULATED",
                    }
                ]
            },
        }
    )
    pos_kpis = {item["kpi_name"]: item for item in positive_output["kpis"]}
    assert pos_kpis["CPC"]["numeric_value"] == 4.0
    assert pos_kpis["CTR"]["numeric_value"] == 5.0
    assert pos_kpis["Conversion Rate"]["numeric_value"] == 10.0
    assert pos_kpis["Cost per Registration (CPL)"]["numeric_value"] == 50.0
    assert pos_kpis["ROAS"]["numeric_value"] is None


def test_upstream_outputs_are_passed_into_strategy_and_content_prompts(monkeypatch) -> None:
    captured: dict[str, str] = {}

    class _CapturingGateway:
        def __init__(self, key: str, result_builder):
            self._key = key
            self._builder = result_builder

        def generate_structured(self, *, prompt: str, **_kwargs):
            captured[self._key] = prompt
            return LLMGenerationResult(
                data=self._builder(),
                provider="gemini",
                model="gemini-3.5-flash-lite",
                used_fallback=False,
            )

    from app.agents.customer_agent import run_customer_agent
    from app.agents.strategy_agent import run_strategy_agent
    from app.models.schemas import (
        CalendarPhaseItem,
        ChannelSplitItem,
        CustomerOutput,
        PersonaProfile,
        StrategyOutput,
    )

    monkeypatch.setattr(
        "app.agents.customer_agent.get_llm_gateway",
        lambda: _CapturingGateway(
            "customer",
            lambda: CustomerOutput(
                priority_segment="CS undergrads",
                personas=[
                    PersonaProfile(
                        persona="CS student",
                        age_range="18-22",
                        profile_and_need="Python basics",
                        barrier_or_motivation="New to coding",
                        message_direction="Step-by-step",
                    )
                ],
                objections=["Time management"],
                messaging_guidelines=["Keep copy clear"],
            ),
        ),
    )
    monkeypatch.setattr(
        "app.agents.strategy_agent.get_llm_gateway",
        lambda: _CapturingGateway(
            "strategy",
            lambda: StrategyOutput(
                positioning_statement="Beginner Python track",
                channel_split=[
                    ChannelSplitItem(channel="Meta", budget_inr=5000.0, share_pct=50.0, role="Reach")
                ],
                calendar_phases=[
                    CalendarPhaseItem(days="Days 1-7", focus="Awareness", content="Intro")
                ],
                feasibility_warning="Monitor CPC.",
            ),
        ),
    )
    monkeypatch.setattr(
        "app.agents.content_agent.get_llm_gateway",
        lambda: _CapturingGateway(
            "content",
            lambda: ContentOutput(
                brand_tone_applied="Clear",
                variants=[
                    ContentVariant(
                        ad_id="01",
                        ad_variant="01-A",
                        angle="Python",
                        target_persona="CS student",
                        channel="Meta",
                        headline="Start Python",
                        body_copy="Beginner-friendly Python fundamentals.",
                        cta="Explore Courses",
                        ab_pair_id="AB-01",
                        changed_variable="cta",
                    )
                ],
                ab_test_rule_note="Single var",
            ),
        ),
    )

    shared_state = {
        "target_audience": "Coimbatore students",
        "product_or_offer": "Python course",
        "location": "Coimbatore",
        "campaign_goal": "150 registrations",
        "target_registrations": 150,
        "total_budget": 10000.0,
        "campaign_duration_days": 30,
        "brand_tone": "Encouraging",
        "research_output": {
            "summary": "Local demand insight sentinel",
            "candidate_search_terms": ["python workshop coimbatore"],
            "competitors": [{"competitor_name": "DemoCompetitorX"}],
        },
    }
    cust_out = run_customer_agent(shared_state)
    shared_state["customer_output"] = cust_out
    strat_out = run_strategy_agent(shared_state)
    shared_state["strategy_output"] = strat_out
    run_content_agent(shared_state)

    assert "Local demand insight sentinel" in captured["customer"]
    assert "python workshop coimbatore" in captured["customer"]
    assert "python workshop coimbatore" in captured["strategy"]
    assert "CS undergrads" in captured["strategy"]
    assert "Time management" in captured["strategy"]
    assert "Target conversions: 150" in captured["strategy"]
    assert "Beginner Python track" in captured["content"]
    assert "Meta" in captured["content"]


def test_campaign_planning_service_duration_ms_and_duplicate_execution_guard(tmp_path: Path) -> None:
    db_file = tmp_path / "planner_guard.db"
    approved_input = BusinessGoalInput(
        **{**CODEUP_DEFAULT_INPUT.model_dump(), "human_approval_decision": "APPROVED"}
    )
    run_id, paused_state = run_marketing_workflow(approved_input, persist=True, db_path=db_file)
    assert paused_state["approval_status"] == "PENDING"
    assert paused_state["execution_output"] == {}

    state = resume_workflow_after_approval(run_id, "APPROVED", persist=True, db_path=db_file)
    assert state is not None

    plan = state["campaign_plan_output"]
    assert plan["component_name"] == "Campaign Planning Service"
    assert plan["status"] == "READY"
    assert plan["budget_valid"] is True
    assert plan["execution_mode"] == "SIMULATION_ONLY"
    assert plan["channel_count"] == 3
    assert plan["ab_pair_count"] == 3

    stages = [e["stage"] for e in state["execution_trace"]]
    assert "Campaign Planning Service" in stages
    assert stages.index("Creative Content Agent") < stages.index("Campaign Planning Service") < stages.index("Brand Guard Validation")
    assert all(isinstance(e.get("duration_ms"), (int, float)) for e in state["execution_trace"] if e["stage"] == "Campaign Planning Service")

    # Duplicate APPROVED resume on an already SIMULATED_COMPLETED run must NOT re-execute campaign_execution.
    trace_len_before = len(state["execution_trace"])
    resumed_again = resume_workflow_after_approval(run_id, "APPROVED", persist=True, db_path=db_file)
    assert resumed_again is not None
    assert len(resumed_again["execution_trace"]) == trace_len_before


def test_brand_guard_multi_domain_phase1_rules() -> None:
    # Healthcare: cure claim -> REJECT
    cure_decision, _ = evaluate_claim_safety("This medicine cures diabetes permanently")
    assert cure_decision == "REJECT"

    # Education / Employment: job guarantee -> REJECT
    job_decision, _ = evaluate_claim_safety("We guarantee you a job")
    assert job_decision == "REJECT"

    # Retail: factual/promotional claim without approved_claims -> REVIEW; with approved_claims -> PASS
    retail_review, _ = evaluate_claim_safety("Unmatched durability for daily commuters")
    assert retail_review == "REVIEW"
    retail_pass, _ = evaluate_claim_safety(
        "Explore breathable linen shirts crafted for warm weather.",
    )
    assert retail_pass == "PASS"

    # SaaS: numeric claim unapproved -> REVIEW; backed by approved_claims -> PASS
    saas_review, _ = evaluate_claim_safety("Deploy 40% faster with automated incident routing")
    assert saas_review == "REVIEW"
    saas_pass, _ = evaluate_claim_safety(
        "Deploy 40% faster with automated incident routing",
        approved_claims=["Deploy 40% faster"],
    )
    assert saas_pass == "PASS"

    # User-supplied prohibited_claims -> REJECT
    custom_reject, _ = evaluate_claim_safety(
        "Try our new seasonal blend today.",
        prohibited_claims=["seasonal blend"],
    )
    assert custom_reject == "REJECT"


def test_brand_guard_unsupported_quality_claim_and_budget_reconciliation() -> None:
    # Unsupported durability/quality claim without approved_claims triggers REVIEW
    decision, reasons = evaluate_claim_safety(
        "Unmatched durability and guaranteed quality for every order.",
        retrieved_chunks=[],
    )
    assert decision == "REVIEW"
    assert any("approved_claims" in r or "Unapproved" in r for r in reasons)

    # Explicit user-supplied approved_claims allows PASS when no prohibited patterns exist
    approved_decision, _ = evaluate_claim_safety(
        "Freshly roasted small-batch coffee",
        retrieved_chunks=[],
        approved_claims=["Freshly roasted small-batch coffee"],
    )
    assert approved_decision == "PASS"

    # Strategy budget reconciliation preserves exact total even on odd INR amounts
    from app.agents.strategy_agent import _reconcile_channel_budgets

    reconciled = _reconcile_channel_budgets(
        [
            {"channel": "Paid Social", "budget_inr": 4500.45, "share_pct": 45.0, "role": "Awareness"},
            {"channel": "Search", "budget_inr": 3500.35, "share_pct": 35.0, "role": "Intent"},
            {"channel": "Community", "budget_inr": 2000.00, "share_pct": 20.0, "role": "Organic"},
        ],
        10001.0,
    )
    assert round(sum(ch["budget_inr"] for ch in reconciled), 2) == 10001.0

    # Insufficient A/B conversions clearly report INCONCLUSIVE
    ab = _evaluate_ab_from_forecast_rows(
        [
            {"ad_variant": "01-A", "registrations": 8, "landing_page_visitors": 200},
            {"ad_variant": "01-B", "registrations": 10, "landing_page_visitors": 200},
        ]
    )
    assert ab["winner"] is None
    assert "INCONCLUSIVE" in ab["assessment"]
