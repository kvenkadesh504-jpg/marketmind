"""Enterprise Streamlit UI components for MarketMind AI Command Center."""

from __future__ import annotations

from datetime import datetime
import sys
from pathlib import Path
from typing import Any

BACKEND_DIR = Path(__file__).resolve().parent.parent.parent / "backend"
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

import pandas as pd
import streamlit as st

from app.data import CODEUP_DEFAULT_INPUT

_PROVENANCE_DISPLAY_MAP: dict[str, str] = {
    "SIMULATED": "Forecast / Estimated Results",
    "REAL": "Verified Actuals",
}

_CAMPAIGN_STATUS_DISPLAY_MAP: dict[str, str] = {
    "SIMULATED_COMPLETED": "Campaign Preview Ready",
}


def _status_badge(status: str) -> tuple[str, str]:
    normalized = status.upper()
    if normalized in {"COMPLETED", "PASS", "APPROVED", "SIMULATED_COMPLETED"}:
        return _CAMPAIGN_STATUS_DISPLAY_MAP.get(normalized, status), "green"
    if normalized in {"AWAITING_HUMAN_APPROVAL", "PENDING", "REVIEW", "REVISION_REQUESTED"} or normalized.startswith("PAUSED"):
        return status, "orange"
    if normalized in {"FAILED", "REJECT", "REJECTED", "ERROR"}:
        return status, "red"
    return status, "gray"


def _format_provenance_table(rows: list[dict[str, Any]]) -> pd.DataFrame:
    """Format internal data_status values into customer-facing provenance labels for display."""
    df = pd.DataFrame(rows).copy()
    if "data_status" in df.columns:
        df["data_status"] = (
            df["data_status"]
            .astype(str)
            .map(lambda v: _PROVENANCE_DISPLAY_MAP.get(v, v))
        )
        df = df.rename(columns={"data_status": "Data Classification"})
    return df


def render_data_separation_banner(state: dict[str, Any] | None) -> None:
    """Clearly distinguish Sample Business Profile, Forecast / Estimated Results, and Verified Actuals."""
    with st.container(border=True):
        with st.container(horizontal=True, vertical_alignment="center"):
            st.badge(
                "Sample Business Profile: Brief, Research, Strategy, Content",
                icon=":material/business_center:",
                color="violet",
            )
            st.badge(
                "Forecast / Estimated Results: Campaign Preview & KPI Projections",
                icon=":material/analytics:",
                color="blue",
            )
            st.badge(
                "Verified Actuals: 0 live campaigns / 0 automated emails sent",
                icon=":material/verified:",
                color="green",
            )
        if state:
            st.caption(
                f"Active Run `{state.get('run_id', '—')}` · Workflow `{state.get('workflow_status', 'IDLE')}` · "
                f"Human Approval `{state.get('approval_status', 'PENDING')}` · "
                "Modeled forecasts are strictly isolated from verified live campaign performance."
            )
        else:
            st.caption(
                "Sample Business Profile (CodeUp Academy, Coimbatore) is loaded for Campaign Preview. "
                "Verified live campaign spend and external ad publishing are disabled."
            )


def render_demo_banner(state: dict[str, Any]) -> None:
    """Display top-level workflow status summary and data provenance separation banner."""
    render_data_separation_banner(state)

    brand_guard_status = (state.get("brand_guard_output") or {}).get("overall_status", "PENDING")
    raw_campaign_status = str(state.get("campaign_status", "NOT_STARTED"))
    display_campaign_status = _CAMPAIGN_STATUS_DISPLAY_MAP.get(raw_campaign_status, raw_campaign_status)

    with st.container(horizontal=True):
        st.metric("Workflow status", str(state.get("workflow_status", "IDLE")), border=True)
        st.metric("Brand Guard", str(brand_guard_status), border=True)
        st.metric("Human approval", str(state.get("approval_status", "PENDING")), border=True)
        st.metric("Campaign Preview status", display_campaign_status, border=True)


def render_six_agent_cards(state: dict[str, Any]) -> None:
    """Render exactly six specialized agent cards reflecting actual LangGraph state."""
    st.subheader("Six-agent orchestration status", icon=":material/smart_toy:")
    st.caption(
        "Exactly six logical AI agents execute in sequence. Brand Guard and Human Approval are workflow governance gates."
    )

    trace_map = {
        str(item.get("stage")): str(item.get("status"))
        for item in (state.get("execution_trace") or [])
    }

    research = state.get("research_output") or {}
    customer = state.get("customer_output") or {}
    strategy = state.get("strategy_output") or {}
    content = state.get("content_output") or {}
    execution = state.get("execution_output") or {}
    analytics = state.get("analytics_output") or {}
    brand_guard = state.get("brand_guard_output") or {}

    has_any_run = bool(state)

    def _resolve_agent_status(stage_name: str, has_output: bool, paused_label: str = "PAUSED") -> str:
        if stage_name in trace_map:
            return trace_map[stage_name]
        if has_output:
            return "COMPLETED"
        if has_any_run and state.get("approval_status") != "APPROVED":
            return paused_label
        return "IDLE"

    agents_meta = [
        {
            "order": "01",
            "name": "Market Research Agent",
            "icon": ":material/travel_explore:",
            "status": _resolve_agent_status("Market Research Agent", bool(research)),
            "label": str(research.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(research.get('competitors', []))} competitor baselines · "
                f"{len(research.get('candidate_search_terms', []))} local search terms"
                if research
                else "Awaiting Campaign Preview run"
            ),
        },
        {
            "order": "02",
            "name": "Customer Intelligence Agent",
            "icon": ":material/groups:",
            "status": _resolve_agent_status("Customer Intelligence Agent", bool(customer)),
            "label": str(customer.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(customer.get('personas', []))} persona hypotheses · "
                f"{len(customer.get('objections', []))} learner barriers"
                if customer
                else "Awaiting Campaign Preview run"
            ),
        },
        {
            "order": "03",
            "name": "Marketing Strategy Agent",
            "icon": ":material/strategy:",
            "status": _resolve_agent_status("Marketing Strategy Agent", bool(strategy)),
            "label": str(strategy.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(strategy.get('channel_split', []))} channels · "
                f"{len(strategy.get('calendar_phases', []))} calendar phases"
                if strategy
                else "Awaiting Campaign Preview run"
            ),
        },
        {
            "order": "04",
            "name": "Creative Content Agent",
            "icon": ":material/edit_note:",
            "status": _resolve_agent_status("Creative Content Agent", bool(content)),
            "label": str(content.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(content.get('variants', []))} ad variants · "
                f"Brand Guard: {brand_guard.get('overall_status', 'PENDING')}"
                if content
                else "Awaiting Campaign Preview run"
            ),
        },
        {
            "order": "05",
            "name": "Campaign Execution Agent",
            "icon": ":material/rocket_launch:",
            "status": _resolve_agent_status(
                "Campaign Execution Agent",
                bool(execution),
                paused_label=f"PAUSED ({state.get('approval_status', 'PENDING')})",
            ),
            "label": str(execution.get("data_label", "Forecast / Estimated Results")),
            "detail": (
                f"{len(execution.get('simulated_rows', []))} forecasted channels · Consented form rules"
                if execution
                else (
                    f"Halted at Human Approval ({state.get('approval_status', 'PENDING')})"
                    if has_any_run
                    else "Awaiting Campaign Preview run"
                )
            ),
        },
        {
            "order": "06",
            "name": "Analytics & Optimization Agent",
            "icon": ":material/monitoring:",
            "status": _resolve_agent_status(
                "Analytics & Optimization Agent",
                bool(analytics),
                paused_label="SKIPPED (Approval Required)",
            ),
            "label": str(analytics.get("data_label", "Forecast / Estimated Results")),
            "detail": (
                f"{len(analytics.get('kpis', []))} KPI formulas computed · Strategy feedback ready"
                if analytics
                else "Awaiting approved Campaign Preview output"
            ),
        },
    ]

    with st.grid(3, gap="medium"):
        for item in agents_meta:
            badge_text, badge_color = _status_badge(str(item["status"]))
            with st.card(
                f"{item['order']} · {item['name']}",
                icon=str(item["icon"]),
                caption=str(item["label"]),
                border=True,
                height="stretch",
            ):
                st.badge(badge_text, color=badge_color)
                st.write(item["detail"])

    with st.container(horizontal=True, vertical_alignment="center"):
        bg_status = str(brand_guard.get("overall_status", "IDLE" if not has_any_run else "PENDING"))
        _, bg_color = _status_badge(bg_status)
        st.badge(f"Brand Guard Gate: {bg_status}", icon=":material/verified_user:", color=bg_color)

        ap_status = str(state.get("approval_status", "IDLE" if not has_any_run else "PENDING"))
        _, ap_color = _status_badge(ap_status)
        st.badge(f"Human Approval Checkpoint: {ap_status}", icon=":material/how_to_reg:", color=ap_color)


def render_kpi_cards(state: dict[str, Any]) -> None:
    """Display KPI cards for Registrations, CTR, Conversion Rate, CPL, and ROAS."""
    analytics = state.get("analytics_output") or {}
    kpis = analytics.get("kpis") or []
    duration = int(state.get("campaign_duration_days", CODEUP_DEFAULT_INPUT.campaign_duration_days))
    target_regs = int(state.get("target_registrations", CODEUP_DEFAULT_INPUT.target_registrations))

    st.subheader("Campaign KPI scorecard", icon=":material/speed:")

    if not kpis:
        st.caption(
            "Forecast / Estimated Results KPIs compute after Human Approval (`APPROVED`) and Campaign Preview execution. "
            "Target definitions from Sample Business Profile:"
        )
        placeholder_kpis = [
            ("Projected Registrations", "Awaiting run", f"Target: {target_regs} in {duration}d", "Completed forms, one per email"),
            ("CTR", "Awaiting run", "Target: 3.00%", "Ad clicks ÷ impressions × 100"),
            ("Conversion Rate", "Awaiting run", "Target: 5.00%", "Registrations ÷ visitors × 100"),
            ("Cost per Registration (CPL)", "Awaiting run", "Target: ₹50.00", "Campaign spend ÷ registrations"),
            ("ROAS", "Not set", "Not set until revenue data exists", "Attributed revenue ÷ ad spend"),
        ]
        with st.grid("auto", min_column_width=210, gap="medium"):
            for name, val, target, formula in placeholder_kpis:
                with st.card(name, caption="Target Definition", border=True, height="stretch"):
                    st.metric(name, val, border=False)
                    st.caption(f"{target} · `{formula}`")
        return

    st.caption(
        f"Reporting period: **{analytics.get('reporting_period', f'Forecast Period (Day 1–{duration})')}** · "
        f"Classification: **Forecast / Estimated Results** · "
        f"Verified Actual Records: `{analytics.get('actual_rows_count', 0)}`"
    )

    with st.grid("auto", min_column_width=210, gap="medium"):
        for item in kpis:
            raw_kpi_name = str(item.get("kpi_name", "KPI"))
            display_kpi_name = (
                "Projected Registrations" if raw_kpi_name == "Registrations" else raw_kpi_name
            )
            val_display = str(item.get("value_display", "—"))
            target_display = str(item.get("target_display", "—"))
            formula = str(item.get("formula", ""))
            num = item.get("numerator")
            den = item.get("denominator")
            period = str(item.get("reporting_period", ""))
            provenance_label = _PROVENANCE_DISPLAY_MAP.get(
                str(item.get("data_status", "SIMULATED")),
                "Forecast / Estimated Results",
            )

            short_value = "Not set" if raw_kpi_name == "ROAS" and item.get("numeric_value") is None else val_display
            with st.card(
                display_kpi_name,
                caption=f"{provenance_label} · {period}",
                help=f"Formula: {formula}",
                border=True,
                height="stretch",
            ):
                st.metric(
                    label=display_kpi_name,
                    value=short_value,
                    border=False,
                )
                if num is not None and den is not None:
                    st.caption(f"Numerator: `{num:,.0f}` · Denominator: `{den:,.0f}`")
                elif num is not None:
                    st.caption(f"Count: `{num:,.0f}`")
                else:
                    st.caption("Not set until verified revenue data exists")
                st.caption(f"Target: `{target_display}` · `{formula}`")


def render_budget_and_performance_charts(state: dict[str, Any]) -> None:
    """Render Plotly visualizations for Sample Business Profile budget split and Forecast channel metrics."""
    import plotly.graph_objects as go

    strategy = state.get("strategy_output") or {}
    execution = state.get("execution_output") or {}
    channel_split = strategy.get("channel_split") or []
    sim_rows = execution.get("simulated_rows") or []

    if not channel_split and not sim_rows:
        return

    st.subheader(
        "Budget allocation (Sample Business Profile) & Projected Registrations (Forecast / Estimated Results)",
        icon=":material/bar_chart:",
    )
    col_budget, col_sim = st.columns(2)

    with col_budget.card(
        "Proposed campaign budget split",
        icon=":material/pie_chart:",
        caption="Sample Business Profile · Strategy Agent allocation",
        border=True,
    ):
        if channel_split:
            split_df = pd.DataFrame(channel_split)
            fig_budget = go.Figure(
                data=[
                    go.Bar(
                        x=split_df["budget_inr"].tolist(),
                        y=split_df["channel"].tolist(),
                        orientation="h",
                        text=[
                            f"₹{b:,.0f} ({p:.0f}%)"
                            for b, p in zip(split_df["budget_inr"], split_df["share_pct"])
                        ],
                        textposition="auto",
                        marker_color=["#7659DC", "#17B890", "#3B82F6"][: len(split_df)],
                    )
                ]
            )
            fig_budget.update_layout(
                height=290,
                xaxis_title="Proposed Budget (₹)",
                yaxis_title="",
                paper_bgcolor="#151D30",
                plot_bgcolor="#0B1020",
                font=dict(color="#F8FAFC", family="Inter, sans-serif", size=12),
                margin=dict(l=16, r=20, t=20, b=32),
                yaxis=dict(autorange="reversed"),
            )
            st.plotly_chart(
                fig_budget,
                width="stretch",
                alt="Horizontal bar chart showing proposed budget split across Meta, Google Search, and Campus Community",
            )
        else:
            st.caption("No strategy budget allocation available yet.")

    with col_sim.card(
        "Projected Registrations & leads by channel",
        icon=":material/analytics:",
        caption="Forecast / Estimated Results · Modeled estimates, not live results",
        border=True,
    ):
        if sim_rows:
            sim_df = pd.DataFrame(sim_rows)
            fig_sim = go.Figure(
                data=[
                    go.Bar(
                        name="Projected Registrations",
                        x=sim_df["channel"].tolist(),
                        y=sim_df["registrations"].tolist(),
                        marker_color="#17B890",
                    ),
                    go.Bar(
                        name="Estimated Leads (Enquiries)",
                        x=sim_df["channel"].tolist(),
                        y=sim_df["leads"].tolist(),
                        marker_color="#7659DC",
                    ),
                ]
            )
            fig_sim.update_layout(
                barmode="group",
                height=290,
                xaxis_title="Channel",
                yaxis_title="Count (Forecast / Estimated Results)",
                paper_bgcolor="#151D30",
                plot_bgcolor="#0B1020",
                font=dict(color="#F8FAFC", family="Inter, sans-serif", size=12),
                legend=dict(orientation="h", yanchor="bottom", y=1.02, xanchor="right", x=1),
                margin=dict(l=16, r=16, t=36, b=32),
            )
            st.plotly_chart(
                fig_sim,
                width="stretch",
                alt="Grouped bar chart comparing Projected Registrations and estimated leads by channel",
            )
        else:
            st.info(
                "Forecast / Estimated Results are unavailable while Human Approval is not `APPROVED`.",
                icon=":material/pause_circle:",
            )


def render_execution_timeline(state: dict[str, Any]) -> None:
    """Render actual LangGraph workflow execution timeline from state['execution_trace']."""
    trace = state.get("execution_trace") or []
    errors = state.get("errors") or []

    st.subheader("Workflow execution timeline", icon=":material/timeline:")

    if errors:
        for err in errors:
            st.error(err, icon=":material/error:", title="Workflow execution error")

    if not trace:
        st.caption("No LangGraph execution trace recorded yet.")
        return

    parsed_rows: list[dict[str, Any]] = []
    first_dt: datetime | None = None
    for idx, entry in enumerate(trace, start=1):
        ts_raw = str(entry.get("timestamp", ""))
        elapsed_ms = "0 ms"
        formatted_ts = ts_raw
        try:
            current_dt = datetime.fromisoformat(ts_raw)
            if first_dt is None:
                first_dt = current_dt
            delta_ms = int((current_dt - first_dt).total_seconds() * 1000)
            elapsed_ms = f"+{delta_ms} ms"
            formatted_ts = current_dt.strftime("%Y-%m-%d %H:%M:%S.%f")[:-3] + " UTC"
        except ValueError:
            pass

        parsed_rows.append(
            {
                "Step": idx,
                "Stage": str(entry.get("stage", "")),
                "Status": str(entry.get("status", "")),
                "Offset": elapsed_ms,
                "Timestamp": formatted_ts,
            }
        )

    with st.card(
        f"Actual LangGraph state transitions ({len(parsed_rows)} stages executed)",
        icon=":material/account_tree:",
        border=True,
    ):
        with st.container(horizontal=True):
            for row in parsed_rows:
                _, color = _status_badge(str(row["Status"]))
                st.badge(f"{row['Step']}. {row['Stage']}", color=color)

        st.dataframe(
            pd.DataFrame(parsed_rows),
            width="stretch",
            hide_index=True,
            alt="Chronological LangGraph execution trace with stage statuses and UTC timestamps",
        )


def render_workflow_trace(state: dict[str, Any]) -> None:
    """Backward-compatible wrapper for execution timeline."""
    render_execution_timeline(state)


def render_agent_outputs(state: dict[str, Any]) -> None:
    """Render structured outputs from all six agents and Brand Guard in organized sections."""
    st.subheader("Agent outputs & governance inspection", icon=":material/fact_check:")
    tabs = st.tabs(
        [
            "1. Market Research",
            "2. Customer Intel",
            "3. Strategy",
            "4. Content & Brand Guard",
            "5. Campaign Preview",
            "6. Analytics & Optimization",
        ]
    )

    with tabs[0]:
        research = state.get("research_output") or {}
        st.badge(str(research.get("data_label", "Sample Business Profile")), color="violet")
        st.write(research.get("summary", "No research output yet."))
        col_q, col_kw = st.columns(2)
        with col_q.card("Key validation questions (G2)", border=True):
            for q in research.get("key_questions_to_validate", []):
                st.markdown(f"- {q}")
        with col_kw.card("Candidate search terms", border=True):
            for kw in research.get("candidate_search_terms", []):
                st.markdown(f"- `{kw}`")
        competitors = research.get("competitors", [])
        if competitors:
            st.dataframe(
                pd.DataFrame(competitors),
                width="stretch",
                hide_index=True,
                alt="Competitor baseline table for GUVI, Scaler, and Great Learning",
            )
        st.caption(research.get("notes", ""))

    with tabs[1]:
        customer = state.get("customer_output") or {}
        st.badge(str(customer.get("data_label", "Sample Business Profile")), color="violet")
        st.write(customer.get("priority_segment", "No customer intelligence output yet."))
        personas = customer.get("personas", [])
        if personas:
            st.dataframe(
                pd.DataFrame(personas),
                width="stretch",
                hide_index=True,
                alt="Customer persona hypotheses for college students, fresh graduates, and coding beginners",
            )
        col_obj, col_msg = st.columns(2)
        with col_obj.card("Barriers & objections", border=True):
            for item in customer.get("objections", []):
                st.markdown(f"- {item}")
        with col_msg.card("Messaging guidelines", border=True):
            for item in customer.get("messaging_guidelines", []):
                st.markdown(f"- {item}")

    with tabs[2]:
        strategy = state.get("strategy_output") or {}
        st.badge(str(strategy.get("data_label", "Sample Business Profile")), color="violet")
        st.write(strategy.get("positioning_statement", "No strategy output yet."))
        if strategy.get("feasibility_warning"):
            st.warning(
                strategy["feasibility_warning"],
                icon=":material/warning:",
                title="Feasibility risk check (M4)",
            )
        col_split, col_cal = st.columns(2)
        with col_split.card("Channel & budget split", border=True):
            channel_split = strategy.get("channel_split", [])
            if channel_split:
                st.dataframe(
                    pd.DataFrame(channel_split),
                    width="stretch",
                    hide_index=True,
                    alt="Proposed channel budget allocation across Meta, Google Search, and Campus Community",
                )
        with col_cal.card("30-day calendar phases", border=True):
            calendar_phases = strategy.get("calendar_phases", [])
            if calendar_phases:
                st.dataframe(
                    pd.DataFrame(calendar_phases),
                    width="stretch",
                    hide_index=True,
                    alt="Four-phase 30-day campaign calendar outline",
                )

    with tabs[3]:
        content = state.get("content_output") or {}
        brand_guard = state.get("brand_guard_output") or {}
        with st.container(horizontal=True, vertical_alignment="center"):
            st.badge(str(content.get("data_label", "Sample Business Profile")), color="violet")
            st.caption(f"Brand tone applied: {content.get('brand_tone_applied', '')}")
        variants = content.get("variants", [])
        if variants:
            st.dataframe(
                pd.DataFrame(variants),
                width="stretch",
                hide_index=True,
                alt="Creative ad copy variants and single-variable A/B pairs",
            )
        st.caption(content.get("ab_test_rule_note", ""))

        with st.card(
            "Brand Guard validation (component, not a separate AI agent)",
            icon=":material/verified_user:",
            border=True,
        ):
            overall = str(brand_guard.get("overall_status", "REVIEW"))
            _, guard_color = _status_badge(overall)
            with st.container(horizontal=True, vertical_alignment="center"):
                st.badge(f"Overall: {overall}", color=guard_color)
                st.caption(
                    f"PASS: {brand_guard.get('passed_count', 0)} · "
                    f"REVIEW: {brand_guard.get('review_count', 0)} · "
                    f"REJECT: {brand_guard.get('rejected_count', 0)}"
                )
            checks = brand_guard.get("checks", [])
            if checks:
                st.dataframe(
                    pd.DataFrame(checks),
                    width="stretch",
                    hide_index=True,
                    alt="Brand Guard validation results per ad variant",
                )

    with tabs[4]:
        execution = state.get("execution_output") or {}
        if not execution:
            st.warning(
                "Campaign Preview forecasting was paused at the Human Approval checkpoint.",
                icon=":material/pause_circle:",
                title="Awaiting Human Approval",
            )
        else:
            st.badge(str(execution.get("data_label", "Forecast / Estimated Results")), color="blue")
            st.write(execution.get("notes", ""))
            sim_rows = execution.get("simulated_rows", [])
            if sim_rows:
                st.dataframe(
                    _format_provenance_table(sim_rows),
                    width="stretch",
                    hide_index=True,
                    alt="Channel forecast metrics classified as Forecast / Estimated Results",
                )
            with st.expander("Sign-up form governance & consent rules (M3)"):
                st.json(execution.get("signup_form_rules", {}))

    with tabs[5]:
        analytics = state.get("analytics_output") or {}
        if not analytics:
            st.warning(
                "Analytics & Optimization did not run because Campaign Preview execution was not approved.",
                icon=":material/analytics:",
                title="Analytics skipped at checkpoint",
            )
        else:
            with st.container(horizontal=True, vertical_alignment="center"):
                st.badge(str(analytics.get("data_label", "Forecast / Estimated Results")), color="blue")
                st.caption(f"Reporting period: {analytics.get('reporting_period', '')}")
            kpis = analytics.get("kpis", [])
            if kpis:
                st.dataframe(
                    _format_provenance_table(kpis),
                    width="stretch",
                    hide_index=True,
                    alt="Computed campaign forecast KPIs with numerator, denominator, formula, and reporting period",
                )
            if analytics.get("ab_test_assessment"):
                st.caption(analytics["ab_test_assessment"])
            if analytics.get("feedback_to_strategy"):
                st.info(
                    analytics["feedback_to_strategy"],
                    icon=":material/sync:",
                    title="Optimization feedback to Strategy",
                )


def render_final_report(state: dict[str, Any]) -> None:
    """Render structured Campaign Intelligence Report presentation."""
    report = state.get("final_report") or {}
    if not report:
        st.caption("Run the Campaign Preview workflow to generate the Campaign Intelligence Report.")
        return

    st.subheader("Campaign Intelligence Report", icon=":material/summarize:")
    with st.card(
        f"{report.get('business_name', 'CodeUp Academy')} — Campaign Intelligence Report",
        icon=":material/description:",
        caption=f"{report.get('location', '')} · {report.get('campaign_duration_days', 30)} days · ₹{float(report.get('total_budget', 0)):,.0f}",
        border=True,
    ):
        with st.container(horizontal=True, vertical_alignment="center"):
            st.badge("Sample Business Profile", color="violet")
            st.badge("Forecast / Estimated Results", color="blue")
            _, wf_color = _status_badge(str(report.get("workflow_status", "")))
            st.badge(f"Workflow: {report.get('workflow_status', '')}", color=wf_color)
            _, bg_color = _status_badge(str(report.get("brand_guard_status", "")))
            st.badge(f"Brand Guard: {report.get('brand_guard_status', '')}", color=bg_color)
            _, ap_color = _status_badge(str(report.get("approval_status", "")))
            st.badge(f"Approval: {report.get('approval_status', '')}", color=ap_color)

        st.write(report.get("executive_summary", ""))

        report_kpis = report.get("kpis") or []
        if report_kpis:
            st.markdown("**KPI summary (Forecast / Estimated Results)**")
            st.dataframe(
                _format_provenance_table(report_kpis),
                width="stretch",
                hide_index=True,
                alt="Campaign Intelligence Report KPI summary table with formulas and reporting periods",
            )

        col_recs, col_fb = st.columns(2)
        with col_recs.card("Optimization recommendations", border=True):
            for rec in report.get("recommendations", []):
                st.markdown(f"- {rec}")
        with col_fb.card("Strategy feedback & governance notice", border=True):
            feedback = state.get("feedback_to_strategy") or "Awaiting approved Campaign Preview feedback."
            st.write(feedback)
            st.caption(report.get("disclaimer", ""))


def render_run_history(
    runs: list[dict[str, Any]],
    on_load_run: Any,
) -> None:
    """Render persisted SQLite workflow runs with an action to inspect any run."""
    st.subheader("SQLite workflow run history", icon=":material/database:")
    if not runs:
        st.caption("No workflow runs persisted in SQLite yet.")
        return

    st.dataframe(
        _format_provenance_table(runs),
        width="stretch",
        hide_index=True,
        alt="Persisted SQLite workflow runs for MarketMind AI",
    )

    run_ids = [str(r["run_id"]) for r in runs]
    with st.container(horizontal=True, vertical_alignment="bottom"):
        selected_id = st.selectbox(
            "Select a saved run to load into Command Center",
            options=run_ids,
            key="history_run_select",
        )
        if st.button("Load saved run", icon=":material/history:", key="load_saved_run_btn"):
            on_load_run(selected_id)
