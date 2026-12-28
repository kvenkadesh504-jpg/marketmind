"""MarketMind AI — Enterprise AI Marketing Command Center (Streamlit UI Adapter)."""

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
    page_title="MarketMind AI — Neo-Luxury Intelligence",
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
            "Enter your business details below and run to generate Forecast / Estimated Results."
        )

        col_a, col_b = st.columns(2)
        with col_a:
            business_name = st.text_input(
                "Business name",
                value="",
                placeholder="Enter your business name",
                key="input_business_name",
            )
            industry = st.text_input(
                "Industry",
                value="",
                placeholder="e.g., Retail, SaaS, Education, Healthcare",
                key="input_industry",
            )
            location = st.text_input(
                "Location",
                value="",
                placeholder="e.g., City, State / Country",
                key="input_location",
            )
        with col_b:
            product_or_offer = st.text_input(
                "Product / offer",
                value="",
                placeholder="e.g., Core product, service, or offer",
                key="input_offer",
            )
            target_audience = st.text_input(
                "Target audience",
                value="",
                placeholder="e.g., Primary customer segment",
                key="input_audience",
            )
            campaign_goal = st.text_input(
                "Campaign goal",
                value="",
                placeholder="e.g., Generate 100 qualified leads in 30 days",
                key="input_goal",
            )

        human_approval = st.selectbox(
            "Human Approval checkpoint",
            options=["PENDING", "APPROVED", "REVISION_REQUESTED", "REJECTED"],
            index=0,
            key="input_approval",
            help="Controls whether LangGraph proceeds from Creative Content + Brand Guard into Simulated Execution & Analytics.",
        )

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
                "Campaign duration (days)",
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
                "Please fill in Business name, Location, Product/offer, Target audience, and Campaign goal."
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
            primary_conversion="Completed sign-up or lead form",
            secondary_conversion="General enquiry",
            brand_tone="Professional, clear, helpful, honest",
            approved_claims=[],
            prohibited_claims=[
                "Guaranteed jobs, placements, income, or outcomes",
                "Unverified certifications or accreditations",
                "Invented testimonials, ratings, partnerships, or discounts",
                "Invented statistics, unsupported superlatives, or false urgency",
            ],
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

        active_state = st.session_state.get("active_state")
        with st.card("Business Profile", icon=":material/business:", border=True):
            if active_state:
                st.markdown(f"**{active_state.get('business_name', 'Active Business')}**")
                st.caption(
                    f"{active_state.get('location', '')}\n\n"
                    f"Budget: ₹{float(active_state.get('total_budget', 0)):,.0f} · "
                    f"{active_state.get('campaign_duration_days', 30)}d\n\n"
                    "Verified Actuals: 0 live campaigns"
                )
            else:
                st.caption("No business entered yet. Fill in the form to launch a workflow.")

        with st.card("Architecture & security", icon=":material/shield:", border=True):
            st.caption(
                "Agents: 6 (LangGraph)\n\n"
                "Storage: SQLite (local)\n\n"
                f"Gemini API: {'Configured' if settings.has_gemini_key else 'Deferred (Offline Preview Mode)'}"
            )

    st.title("MarketMind AI — AI Marketing Command Center", icon=":material/hub:", anchor=False)
    st.caption(
        "Enterprise multi-agent marketing intelligence · "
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
