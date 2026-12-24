"""MarketMind AI — Enterprise AI Marketing Command Center (Streamlit UI Adapter)."""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import streamlit as st  # noqa: E402

from app.config import get_settings  # noqa: E402
from app.data import CODEUP_DEFAULT_INPUT  # noqa: E402
from app.database import get_workflow_run, init_db, list_workflow_runs  # noqa: E402
from app.models import BusinessGoalInput  # noqa: E402
from app.orchestration import run_marketing_workflow  # noqa: E402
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

st.set_page_config(
    page_title="MarketMind AI — Enterprise AI Marketing Command Center",
    page_icon=":material/hub:",
    layout="wide",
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


def _render_goal_form() -> None:
    with st.form("business_goal_form"):
        st.subheader("Campaign Preview brief & orchestration trigger", icon=":material/tune:")
        st.caption(
            "Pre-filled with the Sample Business Profile (CodeUp Academy). Edit fields or run to generate Forecast / Estimated Results."
        )

        col_a, col_b = st.columns(2)
        with col_a:
            business_name = st.text_input(
                "Business name",
                value=CODEUP_DEFAULT_INPUT.business_name,
                key="input_business_name",
            )
            location = st.text_input(
                "Location",
                value=CODEUP_DEFAULT_INPUT.location,
                key="input_location",
            )
            product_or_offer = st.text_input(
                "Courses / offer",
                value=CODEUP_DEFAULT_INPUT.product_or_offer,
                key="input_offer",
            )
        with col_b:
            target_audience = st.text_input(
                "Target audience",
                value=CODEUP_DEFAULT_INPUT.target_audience,
                key="input_audience",
            )
            campaign_goal = st.text_input(
                "Campaign goal",
                value=CODEUP_DEFAULT_INPUT.campaign_goal,
                key="input_goal",
            )
            human_approval = st.selectbox(
                "Human Approval checkpoint",
                options=["APPROVED", "PENDING", "REVISION_REQUESTED", "REJECTED"],
                index=0,
                key="input_approval",
                help="Controls whether LangGraph proceeds from Creative Content + Brand Guard into Simulated Execution & Analytics.",
            )

        col_budget, col_days, col_target = st.columns(3)
        with col_budget:
            total_budget = st.number_input(
                "Proposed budget (₹)",
                min_value=0.0,
                value=float(CODEUP_DEFAULT_INPUT.total_budget),
                step=500.0,
                key="input_budget",
            )
        with col_days:
            campaign_duration_days = st.number_input(
                "Campaign duration (days)",
                min_value=1,
                max_value=365,
                value=int(CODEUP_DEFAULT_INPUT.campaign_duration_days),
                step=1,
                key="input_duration",
            )
        with col_target:
            target_registrations = st.number_input(
                "Registration target",
                min_value=1,
                value=int(CODEUP_DEFAULT_INPUT.target_registrations),
                step=10,
                key="input_target_registrations",
            )

        submitted = st.form_submit_button(
            "Run Campaign Preview",
            type="primary",
            icon=":material/play_arrow:",
            width="stretch",
        )

    if submitted:
        settings = get_settings()
        goal_payload = BusinessGoalInput(
            business_name=business_name.strip(),
            industry=CODEUP_DEFAULT_INPUT.industry,
            product_or_offer=product_or_offer.strip(),
            location=location.strip(),
            target_audience=target_audience.strip(),
            campaign_goal=campaign_goal.strip(),
            campaign_duration_days=int(campaign_duration_days),
            total_budget=float(total_budget),
            target_registrations=int(target_registrations),
            primary_conversion=CODEUP_DEFAULT_INPUT.primary_conversion,
            secondary_conversion=CODEUP_DEFAULT_INPUT.secondary_conversion,
            brand_tone=CODEUP_DEFAULT_INPUT.brand_tone,
            approved_claims=CODEUP_DEFAULT_INPUT.approved_claims,
            prohibited_claims=CODEUP_DEFAULT_INPUT.prohibited_claims,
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
            f"LangGraph workflow finished (`{final_state.get('workflow_status')}`) and persisted to SQLite as `{run_id}`.",
            icon=":material/check_circle:",
        )


def main() -> None:
    settings = get_settings()
    init_db(settings.database_path)
    _init_session_state()

    with st.sidebar:
        st.title("MarketMind AI", anchor=False)
        st.caption("AI Marketing Command Center")
        nav_section = st.radio(
            "Navigation",
            options=[
                "Command Center",
                "Agent Workbench",
                "Campaign Intelligence Report",
                "SQLite History",
            ],
            key="sidebar_nav",
        )

        with st.card("Sample Business Profile", icon=":material/school:", border=True):
            st.markdown(f"**{CODEUP_DEFAULT_INPUT.business_name}**")
            st.caption(
                f"{CODEUP_DEFAULT_INPUT.location}\n\n"
                f"Courses: Python · Java · Web Dev\n\n"
                f"Target: {CODEUP_DEFAULT_INPUT.target_registrations} Projected Registrations / "
                f"{CODEUP_DEFAULT_INPUT.campaign_duration_days}d · ₹{CODEUP_DEFAULT_INPUT.total_budget:,.0f}\n\n"
                "Verified Actuals: 0 live campaigns"
            )

        with st.card("Architecture & security", icon=":material/shield:", border=True):
            st.caption(
                "Agents: 6 (LangGraph)\n\n"
                "Storage: SQLite (local)\n\n"
                f"Gemini API: {'Configured' if settings.has_gemini_key else 'Deferred (Offline Preview Mode)'}"
            )

    st.title("MarketMind AI — AI Marketing Command Center", icon=":material/hub:", anchor=False)
    st.caption(
        "Enterprise multi-agent marketing intelligence · Sample Business Profile: CodeUp Academy (Coimbatore, Tamil Nadu) · "
        "Forecast / Estimated Results are strictly separated from Verified Actuals."
    )

    if nav_section == "Command Center":
        _render_goal_form()
        active_state = st.session_state.get("active_state")

        if active_state:
            render_demo_banner(active_state)
            render_six_agent_cards(active_state)
            render_kpi_cards(active_state)
            render_budget_and_performance_charts(active_state)
            render_execution_timeline(active_state)
            render_agent_outputs(active_state)
            render_final_report(active_state)
        else:
            render_data_separation_banner(None)
            render_six_agent_cards({})
            render_kpi_cards({})

    elif nav_section == "Agent Workbench":
        active_state = st.session_state.get("active_state")
        if active_state:
            render_demo_banner(active_state)
            render_six_agent_cards(active_state)
            render_agent_outputs(active_state)
        else:
            st.info(
                "No active Campaign Preview run in this session. Execute a run in Command Center or load one from SQLite History.",
                icon=":material/info:",
            )

    elif nav_section == "Campaign Intelligence Report":
        active_state = st.session_state.get("active_state")
        if active_state:
            render_demo_banner(active_state)
            render_final_report(active_state)
        else:
            st.info(
                "No Campaign Intelligence Report generated yet. Run the Campaign Preview workflow in Command Center first.",
                icon=":material/info:",
            )

    elif nav_section == "SQLite History":
        runs = list_workflow_runs(limit=25, db_path=settings.database_path)
        render_run_history(runs, _load_saved_run)
        if st.session_state.get("active_state"):
            render_demo_banner(st.session_state["active_state"])
            render_final_report(st.session_state["active_state"])


if __name__ == "__main__":
    main()
