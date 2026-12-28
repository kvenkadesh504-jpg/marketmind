"""MarketMind AI — Enterprise AI Marketing Command Center (Streamlit UI)."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import streamlit as st  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.database import get_workflow_run, init_db, list_workflow_runs  # noqa: E402
from app.models import BusinessGoalInput  # noqa: E402
from app.orchestration import resume_workflow_after_approval, run_marketing_workflow  # noqa: E402
from dashboard import (  # noqa: E402
    render_agent_outputs,
    render_budget_and_performance_charts,
    render_data_separation_banner,
    render_demo_banner,
    render_execution_timeline,
    render_final_report,
    render_kpi_cards,
    render_run_history,
    render_six_agent_cards,
)
from dashboard.components import (  # noqa: E402
    format_approval_status,
    format_workflow_status,
    render_approval_controls,
)

st.set_page_config(
    page_title="MarketMind AI — Marketing Intelligence Platform",
    page_icon=":material/layers:",
    layout="wide",
    initial_sidebar_state="expanded",
)

_APPROVAL_OPTION_LABELS: dict[str, str] = {
    "PENDING": "Pause for review before preview (Recommended)",
    "APPROVED": "Approve & run full preview forecast immediately",
    "REVISION_REQUESTED": "Hold draft for revision",
    "REJECTED": "Block preview execution",
}

_DEFAULT_PROHIBITED_CLAIMS = (
    "Guaranteed jobs, placements, income, or outcomes\n"
    "Unverified certifications or accreditations\n"
    "Invented testimonials, ratings, partnerships, or discounts\n"
    "Invented statistics, unsupported superlatives, or false urgency"
)


def _init_session_state() -> None:
    if "active_state" not in st.session_state:
        st.session_state["active_state"] = None
    if "active_run_id" not in st.session_state:
        st.session_state["active_run_id"] = None


def _load_saved_run(run_id: str) -> None:
    settings = get_settings()
    record = get_workflow_run(run_id, db_path=settings.database_path)
    if record is not None:
        st.session_state["active_run_id"] = run_id
        st.session_state["active_state"] = record["state"]
        st.toast(f"Loaded {record['state'].get('business_name', run_id)}", icon=":material/history:")


def _handle_approval_decision(run_id: str, decision: str, feedback_note: str) -> None:
    settings = get_settings()
    updated = resume_workflow_after_approval(
        run_id,
        decision,
        feedback_note=feedback_note.strip() or None,
        persist=True,
        db_path=settings.database_path,
    )
    if updated is not None:
        st.session_state["active_run_id"] = run_id
        st.session_state["active_state"] = updated
        st.success(
            f"Approval updated to **{format_approval_status(decision)}** · "
            f"Workflow: {format_workflow_status(str(updated.get('workflow_status', '')))}",
            icon=":material/check_circle:",
        )
        st.rerun()


def _parse_lines(raw: str) -> list[str]:
    return [line.strip() for line in raw.replace(",", "\n").splitlines() if line.strip()]


def _render_goal_form() -> None:
    with st.form("business_goal_form", border=True):
        st.subheader("Create campaign brief", icon=":material/edit_document:")
        st.caption(
            "Complete the sections below to generate market research, personas, strategy, ad drafts, and Forecast / Estimated Results."
        )

        st.markdown("**1. Business & offer**")
        col_a, col_b = st.columns(2)
        with col_a:
            business_name = st.text_input(
                "Business name",
                value="",
                placeholder="e.g., Horizon Coffee Roasters",
                key="input_business_name",
            )
            location = st.text_input(
                "Location / market",
                value="",
                placeholder="e.g., Bengaluru, Karnataka",
                key="input_location",
            )
        with col_b:
            industry = st.text_input(
                "Industry",
                value="",
                placeholder="e.g., Retail, SaaS, Education, Healthcare",
                key="input_industry",
            )
            product_or_offer = st.text_input(
                "Product or offer",
                value="",
                placeholder="e.g., Core product, service, or campaign offer",
                key="input_offer",
            )

        st.markdown("**2. Audience & objective**")
        col_aud, col_goal = st.columns(2)
        with col_aud:
            target_audience = st.text_input(
                "Target audience",
                value="",
                placeholder="e.g., Primary customer segment to reach",
                key="input_audience",
            )
        with col_goal:
            campaign_goal = st.text_input(
                "Campaign goal",
                value="",
                placeholder="e.g., Generate 100 qualified leads in 30 days",
                key="input_goal",
            )

        st.markdown("**3. Budget, schedule & approval mode**")
        col_budget, col_days, col_target = st.columns(3)
        with col_budget:
            total_budget = st.number_input(
                "Proposed budget (₹)",
                min_value=0.0,
                value=0.0,
                step=500.0,
                key="input_budget",
            )
        with col_days:
            campaign_duration_days = st.number_input(
                "Duration (days)",
                min_value=1,
                max_value=365,
                value=30,
                step=1,
                key="input_duration",
            )
        with col_target:
            target_registrations = st.number_input(
                "Target conversions",
                min_value=1,
                value=100,
                step=10,
                key="input_target_registrations",
            )

        human_approval = st.selectbox(
            "Review & approval mode",
            options=["PENDING", "APPROVED", "REVISION_REQUESTED", "REJECTED"],
            format_func=lambda opt: _APPROVAL_OPTION_LABELS.get(opt, opt),
            index=0,
            key="input_approval",
            help="Choose whether to pause for manual review after Brand Guard checks before generating forecast projections.",
        )

        with st.expander("Brand guidelines & conversion rules (optional)", icon=":material/tune:"):
            col_tone, col_conv = st.columns(2)
            with col_tone:
                brand_tone = st.text_input(
                    "Brand tone",
                    value="Professional, clear, helpful, honest",
                    key="input_brand_tone",
                )
            with col_conv:
                primary_conversion = st.text_input(
                    "Primary conversion action",
                    value="Completed sign-up or lead form",
                    key="input_primary_conversion",
                )
            col_app, col_proh = st.columns(2)
            with col_app:
                approved_claims_text = st.text_area(
                    "Approved claims (one per line)",
                    value="",
                    placeholder="Add verified facts or claims Brand Guard may approve",
                    height=96,
                    key="input_approved_claims",
                )
            with col_proh:
                prohibited_claims_text = st.text_area(
                    "Prohibited claims (one per line)",
                    value=_DEFAULT_PROHIBITED_CLAIMS,
                    height=96,
                    key="input_prohibited_claims",
                )

        col_note, col_btn = st.columns([3, 1], vertical_alignment="center")
        with col_note:
            st.caption(
                "Simulation only — no live ads are published, no real budget is spent, and no emails are sent."
            )
        with col_btn:
            submitted = st.form_submit_button(
                "Run Campaign Preview",
                type="primary",
                icon=":material/play_arrow:",
                width="stretch",
            )

    if submitted:
        if (
            not business_name.strip()
            or not location.strip()
            or not product_or_offer.strip()
            or not target_audience.strip()
            or not campaign_goal.strip()
        ):
            st.warning(
                "Please fill in Business name, Location / market, Product or offer, Target audience, and Campaign goal.",
                icon=":material/warning:",
                title="Missing campaign details",
            )
            return

        if float(total_budget) <= 0:
            st.warning(
                "Enter a proposed campaign budget greater than ₹0 before launching.",
                icon=":material/warning:",
                title="Budget required",
            )
            return

        settings = get_settings()
        goal_payload = BusinessGoalInput(
            business_name=business_name.strip(),
            industry=industry.strip() or "General Business",
            product_or_offer=product_or_offer.strip(),
            location=location.strip(),
            target_audience=target_audience.strip(),
            campaign_goal=campaign_goal.strip(),
            campaign_duration_days=int(campaign_duration_days),
            total_budget=float(total_budget),
            target_registrations=int(target_registrations),
            primary_conversion=primary_conversion.strip() or "Completed sign-up or lead form",
            secondary_conversion="General enquiry",
            brand_tone=brand_tone.strip() or "Professional, clear, helpful, honest",
            approved_claims=_parse_lines(approved_claims_text),
            prohibited_claims=_parse_lines(prohibited_claims_text),
            human_approval_decision=human_approval,  # type: ignore[arg-type]
        )
        run_id, final_state = run_marketing_workflow(
            goal_payload,
            persist=True,
            db_path=settings.database_path,
        )
        st.session_state["active_run_id"] = run_id
        st.session_state["active_state"] = final_state
        st.success(
            f"Campaign workflow completed for **{business_name.strip()}** · "
            f"Status: {format_workflow_status(str(final_state.get('workflow_status', '')))}",
            icon=":material/check_circle:",
        )


def main() -> None:
    settings = get_settings()
    init_db(settings.database_path)
    _init_session_state()

    with st.sidebar:
        st.markdown("### :material/layers: MarketMind AI")
        st.caption("Marketing Intelligence Platform")

        nav_section = st.radio(
            "Navigation",
            options=[
                "Command Center",
                "Agent Workbench",
                "Campaign Intelligence Report",
                "SQLite History",
            ],
            captions=[
                "Overview & campaign brief",
                "Review outputs & approve",
                "Executive summary & export",
                "Saved campaign runs",
            ],
            label_visibility="collapsed",
            key="sidebar_nav",
        )

        st.space("small")

        active_state = st.session_state.get("active_state")
        with st.card("Business profile", icon=":material/storefront:", border=True):
            if active_state:
                st.markdown(f"**{active_state.get('business_name', 'Active Business')}**")
                st.caption(
                    f"{active_state.get('location', '')}\n\n"
                    f"Budget: ₹{float(active_state.get('total_budget', 0)):,.0f} · "
                    f"{active_state.get('campaign_duration_days', 30)} days\n\n"
                    f"Status: {format_workflow_status(str(active_state.get('workflow_status', 'IDLE')))}"
                )
            else:
                st.caption("No active business yet. Submit a brief to populate this profile.")

        with st.expander("System details", icon=":material/shield:"):
            st.caption(
                "Orchestration: 6 specialized agents\n\n"
                "Storage: Local SQLite history\n\n"
                f"Gemini API: {'Configured' if settings.has_gemini_key else 'Offline preview mode'}\n\n"
                "Execution: Simulation only"
            )

    if nav_section == "Command Center":
        st.title("Command Center", anchor=False)
        st.caption(
            "Plan campaigns, monitor workflow progress, and compare Forecast / Estimated Results separately from live data."
        )
        _render_goal_form()
        active_state = st.session_state.get("active_state")

        if active_state:
            render_demo_banner(active_state)
            render_approval_controls(active_state, _handle_approval_decision, key_prefix="cc")
            render_six_agent_cards(active_state)
            render_kpi_cards(active_state)
            render_budget_and_performance_charts(active_state)
            render_agent_outputs(active_state)
            render_final_report(active_state)
            render_execution_timeline(active_state)
        else:
            render_data_separation_banner(None)
            render_six_agent_cards({})
            render_kpi_cards({})

    elif nav_section == "Agent Workbench":
        st.title("Agent Workbench", anchor=False)
        st.caption("Inspect each stage output, compliance checks, and approve forecast execution.")
        active_state = st.session_state.get("active_state")
        if active_state:
            render_demo_banner(active_state)
            render_approval_controls(active_state, _handle_approval_decision, key_prefix="wb")
            render_six_agent_cards(active_state)
            render_agent_outputs(active_state)
            render_execution_timeline(active_state)
        else:
            st.info(
                "No active campaign run in this session. Submit a brief in Command Center or load a saved run from SQLite History.",
                icon=":material/info:",
            )

    elif nav_section == "Campaign Intelligence Report":
        st.title("Campaign Intelligence Report", anchor=False)
        st.caption("Executive summary, KPI scorecard, recommendations, and downloadable report.")
        active_state = st.session_state.get("active_state")
        if active_state:
            render_demo_banner(active_state)
            render_final_report(active_state)
        else:
            st.info(
                "No Campaign Intelligence Report generated yet. Run a campaign brief in Command Center first.",
                icon=":material/info:",
            )

    elif nav_section == "SQLite History":
        st.title("SQLite History", anchor=False)
        st.caption("Browse and reload previously saved marketing intelligence runs.")
        runs = list_workflow_runs(limit=25, db_path=settings.database_path)
        render_run_history(runs, _load_saved_run)
        if st.session_state.get("active_state"):
            render_demo_banner(st.session_state["active_state"])
            render_final_report(st.session_state["active_state"])


if __name__ == "__main__":
    main()
