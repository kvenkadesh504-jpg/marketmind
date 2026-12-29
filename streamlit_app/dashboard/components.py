"""Enterprise Streamlit UI components for MarketMind AI (Terracotta + Ink)."""

from __future__ import annotations

from datetime import datetime
from typing import Any, Callable

import pandas as pd
import streamlit as st

_PROVENANCE_DISPLAY_MAP: dict[str, str] = {
    "SIMULATED": "Forecast / Estimated Results",
    "REAL": "Verified Actuals",
}

_WORKFLOW_STATUS_LABELS: dict[str, str] = {
    "COMPLETED": "Completed",
    "AWAITING_HUMAN_APPROVAL": "Awaiting approval",
    "PAUSED_REJECTED": "Blocked",
    "FAILED": "Failed",
    "RUNNING": "Running",
    "IDLE": "Ready",
}

_APPROVAL_STATUS_LABELS: dict[str, str] = {
    "APPROVED": "Approved",
    "PENDING": "Pending review",
    "REVISION_REQUESTED": "Revision requested",
    "REJECTED": "Rejected",
    "IDLE": "Ready",
}

_GUARD_STATUS_LABELS: dict[str, str] = {
    "PASS": "Passed",
    "REVIEW": "Needs review",
    "REJECT": "Blocked",
    "PENDING": "Pending",
    "IDLE": "Ready",
}

_CAMPAIGN_STATUS_LABELS: dict[str, str] = {
    "SIMULATED_COMPLETED": "Campaign Preview Ready",
    "ACTIVE_SIMULATED": "Preview Active",
    "PAUSED_PENDING": "Paused — awaiting approval",
    "PAUSED_REJECTED": "Blocked — rejected",
    "PAUSED_REVISION": "Paused — revision requested",
    "NOT_STARTED": "Not started",
}


def format_workflow_status(status: str) -> str:
    return _WORKFLOW_STATUS_LABELS.get(status.upper(), status.replace("_", " ").title())


def format_approval_status(status: str) -> str:
    return _APPROVAL_STATUS_LABELS.get(status.upper(), status.replace("_", " ").title())


def format_guard_status(status: str) -> str:
    return _GUARD_STATUS_LABELS.get(status.upper(), status.replace("_", " ").title())


def format_campaign_status(status: str) -> str:
    return _CAMPAIGN_STATUS_LABELS.get(status.upper(), status.replace("_", " ").title())


def _status_badge(status: str) -> tuple[str, str, str]:
    """Return (label, color, material_icon) for a status value."""
    normalized = status.upper()
    if normalized in {"COMPLETED", "PASS", "APPROVED", "SIMULATED_COMPLETED"}:
        return format_campaign_status(normalized) if normalized == "SIMULATED_COMPLETED" else format_workflow_status(normalized) if normalized == "COMPLETED" else format_guard_status(normalized) if normalized == "PASS" else format_approval_status(normalized), "green", ":material/check_circle:"
    if normalized in {"AWAITING_HUMAN_APPROVAL", "PENDING", "REVIEW", "REVISION_REQUESTED"} or normalized.startswith("PAUSED"):
        if normalized in _APPROVAL_STATUS_LABELS:
            return _APPROVAL_STATUS_LABELS[normalized], "orange", ":material/pause_circle:"
        if normalized in _GUARD_STATUS_LABELS:
            return _GUARD_STATUS_LABELS[normalized], "orange", ":material/warning:"
        return format_workflow_status(normalized), "orange", ":material/schedule:"
    if normalized in {"FAILED", "REJECT", "REJECTED", "ERROR", "PAUSED_REJECTED"}:
        if normalized == "REJECT":
            return "Blocked", "red", ":material/block:"
        if normalized == "REJECTED":
            return "Rejected", "red", ":material/cancel:"
        return format_workflow_status(normalized), "red", ":material/error:"
    return "Ready", "gray", ":material/radio_button_unchecked:"


def _format_provenance_table(rows: list[dict[str, Any]]) -> pd.DataFrame:
    """Map internal status keys into business-friendly column names and labels."""
    df = pd.DataFrame(rows).copy()
    if "data_status" in df.columns:
        df["data_status"] = (
            df["data_status"]
            .astype(str)
            .map(lambda v: _PROVENANCE_DISPLAY_MAP.get(v, v))
        )
        df = df.rename(columns={"data_status": "Data classification"})
    return df


def _build_report_markdown(state: dict[str, Any]) -> str:
    report = state.get("final_report") or {}
    recs = report.get("recommendations") or []
    rec_lines = "\n".join(f"{idx}. {rec}" for idx, rec in enumerate(recs, start=1)) or "No recommendations recorded."
    kpis = report.get("kpis") or []
    kpi_lines = "\n".join(
        f"- **{k.get('kpi_name', 'KPI')}:** {k.get('value_display', '—')} (Target: {k.get('target_display', '—')})"
        for k in kpis
    ) or "- Awaiting approved campaign preview execution."
    return "\n".join(
        [
            f"# {report.get('business_name', 'Business')} — Campaign Intelligence Report",
            "",
            f"- **Location:** {report.get('location', '—')}",
            f"- **Duration:** {report.get('campaign_duration_days', 30)} days",
            f"- **Proposed budget:** ₹{float(report.get('total_budget', 0)):,.0f}",
            f"- **Workflow status:** {format_workflow_status(str(report.get('workflow_status', 'IDLE')))}",
            f"- **Brand Guard:** {format_guard_status(str(report.get('brand_guard_status', 'PENDING')))}",
            f"- **Approval:** {format_approval_status(str(report.get('approval_status', 'PENDING')))}",
            f"- **Data classification:** Forecast / Estimated Results",
            "",
            "## Executive summary",
            str(report.get("executive_summary", "")),
            "",
            "## KPI summary",
            kpi_lines,
            "",
            "## Recommendations",
            rec_lines,
            "",
            "## Disclosure",
            str(report.get("disclaimer", "")),
            "",
        ]
    )


def render_data_separation_banner(state: dict[str, Any] | None) -> None:
    """Display concise provenance classification separating input, forecast, and verified actuals."""
    with st.container(border=True):
        with st.container(horizontal=True, vertical_alignment="center"):
            st.badge(
                "Sample Business Profile",
                icon=":material/business_center:",
                color="violet",
            )
            st.badge(
                "Forecast / Estimated Results",
                icon=":material/analytics:",
                color="blue",
            )
            st.badge(
                "Verified Actuals: 0 live campaigns",
                icon=":material/verified:",
                color="green",
            )
        if state:
            st.caption(
                f"**{state.get('business_name', 'Active business')}** · "
                f"{state.get('location', '')} · "
                "Modeled estimates are kept strictly separate from live campaign results. "
                "No real ad spend or outbound emails occur."
            )
        else:
            st.caption(
                "Enter your business profile above to generate research, strategy, creative drafts, "
                "and Forecast / Estimated Results. Live ad publishing is disabled."
            )


def render_demo_banner(state: dict[str, Any]) -> None:
    """Display top-level executive campaign status strip and provenance classification."""
    render_data_separation_banner(state)

    brand_guard_status = str((state.get("brand_guard_output") or {}).get("overall_status", "PENDING"))
    raw_campaign_status = str(state.get("campaign_status", "NOT_STARTED"))

    with st.grid(4, gap="small"):
        st.metric(
            "Workflow status",
            format_workflow_status(str(state.get("workflow_status", "IDLE"))),
            border=True,
            height="stretch",
        )
        st.metric(
            "Brand Guard",
            format_guard_status(brand_guard_status),
            border=True,
            height="stretch",
        )
        st.metric(
            "Approval gate",
            format_approval_status(str(state.get("approval_status", "PENDING"))),
            border=True,
            height="stretch",
        )
        st.metric(
            "Campaign status",
            format_campaign_status(raw_campaign_status),
            border=True,
            height="stretch",
        )


def render_approval_controls(
    state: dict[str, Any],
    on_decision: Callable[[str, str, str], None],
    *,
    key_prefix: str = "main",
) -> None:
    """Render an interactive Human Approval Checkpoint wired directly to the backend supervisor."""
    run_id = str(state.get("run_id") or "")
    if not run_id:
        return

    approval_status = str(state.get("approval_status", "PENDING"))
    workflow_status = str(state.get("workflow_status", "AWAITING_HUMAN_APPROVAL"))
    guard_status = str((state.get("brand_guard_output") or {}).get("overall_status", "PENDING"))
    is_guard_blocked = guard_status == "REJECT"
    is_awaiting_decision = (
        workflow_status == "AWAITING_HUMAN_APPROVAL"
        and approval_status in {"PENDING", "REVISION_REQUESTED"}
    )

    with st.card(
        "Human approval checkpoint",
        icon=":material/how_to_reg:",
        caption="Approve to unlock campaign forecast simulation, or hold/reject execution.",
        border=True,
    ):
        if is_guard_blocked:
            st.error(
                "Brand Guard blocked this campaign due to prohibited claims. "
                "Update the creative brief and re-run validation before approval can release execution.",
                icon=":material/block:",
                title="Blocked by Brand Guard",
            )
        elif approval_status == "REJECTED":
            st.error(
                "This campaign was permanently rejected. Simulation and analytics remain blocked.",
                icon=":material/cancel:",
                title="Decision recorded: Rejected",
            )
        elif approval_status != "APPROVED":
            st.warning(
                "Campaign preview simulation and performance forecasts are paused pending your decision.",
                icon=":material/pause_circle:",
                title=f"Current decision: {format_approval_status(approval_status)}",
            )
        else:
            st.success(
                "Approved for Forecast / Estimated Results simulation. Zero live ad spend occurs.",
                icon=":material/check_circle:",
            )

        if is_awaiting_decision:
            with st.container(horizontal=True, vertical_alignment="bottom"):
                note = st.text_input(
                    "Reviewer note (optional)",
                    placeholder="Add a brief approval or revision note",
                    key=f"{key_prefix}_approval_note",
                )
                if st.button(
                    "Approve",
                    type="primary",
                    icon=":material/check_circle:",
                    disabled=is_guard_blocked,
                    key=f"{key_prefix}_approve_btn",
                ):
                    on_decision(run_id, "APPROVED", note)
                if st.button(
                    "Request revision",
                    icon=":material/edit_note:",
                    key=f"{key_prefix}_revision_btn",
                ):
                    on_decision(run_id, "REVISION_REQUESTED", note)
                if st.button(
                    "Reject",
                    icon=":material/cancel:",
                    key=f"{key_prefix}_reject_btn",
                ):
                    on_decision(run_id, "REJECTED", note)


def render_six_agent_cards(state: dict[str, Any]) -> None:
    """Render AI workflow progress bar plus the six specialized agent cards."""
    st.subheader("AI workflow progress", icon=":material/account_tree:")
    st.caption(
        "Six specialized agents run in sequence, governed by Brand Guard and Human Approval."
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
            "name": "Market Research",
            "icon": ":material/travel_explore:",
            "status": _resolve_agent_status("Market Research Agent", bool(research)),
            "label": str(research.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(research.get('competitors', []))} competitor baselines · "
                f"{len(research.get('candidate_search_terms', []))} search terms"
                if research
                else "Market scope & demand research"
            ),
        },
        {
            "order": "02",
            "name": "Customer Intelligence",
            "icon": ":material/groups:",
            "status": _resolve_agent_status("Customer Intelligence Agent", bool(customer)),
            "label": str(customer.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(customer.get('personas', []))} audience personas · "
                f"{len(customer.get('objections', []))} objections"
                if customer
                else "Audience segments & messaging"
            ),
        },
        {
            "order": "03",
            "name": "Marketing Strategy",
            "icon": ":material/strategy:",
            "status": _resolve_agent_status("Marketing Strategy Agent", bool(strategy)),
            "label": str(strategy.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(strategy.get('channel_split', []))} channels · "
                f"{len(strategy.get('calendar_phases', []))} campaign phases"
                if strategy
                else "Budget allocation & roadmap"
            ),
        },
        {
            "order": "04",
            "name": "Creative Content",
            "icon": ":material/edit_note:",
            "status": _resolve_agent_status("Creative Content Agent", bool(content)),
            "label": str(content.get("data_label", "Sample Business Profile")),
            "detail": (
                f"{len(content.get('variants', []))} ad variants · "
                f"Guard: {format_guard_status(str(brand_guard.get('overall_status', 'PENDING')))}"
                if content
                else "Ad copy & A/B test variants"
            ),
        },
        {
            "order": "05",
            "name": "Campaign Execution",
            "icon": ":material/rocket_launch:",
            "status": _resolve_agent_status(
                "Campaign Execution Agent",
                bool(execution),
                paused_label=f"PAUSED_{state.get('approval_status', 'PENDING')}",
            ),
            "label": str(execution.get("data_label", "Forecast / Estimated Results")),
            "detail": (
                f"{len(execution.get('simulated_rows', []))} forecast channels · Consent rules ready"
                if execution
                else (
                    f"Awaiting approval ({format_approval_status(str(state.get('approval_status', 'PENDING')))})"
                    if has_any_run
                    else "Preview forecast & form rules"
                )
            ),
        },
        {
            "order": "06",
            "name": "Analytics & Optimization",
            "icon": ":material/monitoring:",
            "status": _resolve_agent_status(
                "Analytics & Optimization Agent",
                bool(analytics),
                paused_label="PAUSED_PENDING",
            ),
            "label": str(analytics.get("data_label", "Forecast / Estimated Results")),
            "detail": (
                f"{len(analytics.get('kpis', []))} KPI metrics · Optimization ready"
                if analytics
                else "KPI formulas & feedback loop"
            ),
        },
    ]

    completed_count = sum(1 for item in agents_meta if str(item["status"]).upper() == "COMPLETED")
    st.progress(
        completed_count / 6.0,
        text=f"{completed_count} of 6 marketing stages completed",
    )

    with st.grid(3, gap="medium"):
        for item in agents_meta:
            badge_text, badge_color, badge_icon = _status_badge(str(item["status"]))
            with st.card(
                f"{item['order']} · {item['name']}",
                icon=str(item["icon"]),
                caption=str(item["label"]),
                border=True,
                height="stretch",
            ):
                st.badge(badge_text, icon=badge_icon, color=badge_color)
                st.caption(str(item["detail"]))

    with st.container(horizontal=True, vertical_alignment="center"):
        bg_status = str(brand_guard.get("overall_status", "IDLE" if not has_any_run else "PENDING"))
        bg_text, bg_color, bg_icon = _status_badge(bg_status)
        st.badge(f"Brand Guard: {bg_text}", icon=bg_icon, color=bg_color)

        ap_status = str(state.get("approval_status", "IDLE" if not has_any_run else "PENDING"))
        ap_text, ap_color, ap_icon = _status_badge(ap_status)
        st.badge(f"Human approval: {ap_text}", icon=ap_icon, color=ap_color)


def render_kpi_cards(state: dict[str, Any]) -> None:
    """Display KPI cards for Projected Registrations, CTR, Conversion Rate, CPL, and ROAS."""
    analytics = state.get("analytics_output") or {}
    kpis = analytics.get("kpis") or []
    duration = int(state.get("campaign_duration_days", 30))
    target_regs = int(state.get("target_registrations", 100))

    st.subheader("Campaign KPI scorecard", icon=":material/speed:")

    if not kpis:
        st.caption(
            "Forecast / Estimated Results KPIs appear once the campaign is approved for preview execution."
        )
        placeholder_kpis = [
            ("Projected Registrations", "Pending", f"Target: {target_regs:,} in {duration}d", "Completed forms per unique email"),
            ("CTR", "Pending", "Benchmark after run", "Clicks ÷ impressions × 100"),
            ("Conversion Rate", "Pending", "Benchmark after run", "Conversions ÷ visitors × 100"),
            ("Cost per Registration (CPL)", "Pending", "Derived from budget", "Spend ÷ conversions"),
            ("ROAS", "Not set", "Requires revenue data", "Attributed revenue ÷ spend"),
        ]
        with st.grid("auto", min_column_width=195, gap="small"):
            for name, val, target, formula in placeholder_kpis:
                with st.card(name, caption=target, border=True, height="stretch"):
                    st.metric(name, val, label_visibility="collapsed", border=False)
                    st.caption(formula)
        return

    st.caption(
        f"**{analytics.get('reporting_period', f'Forecast Period (Day 1–{duration})')}** · "
        "Forecast / Estimated Results · "
        f"Verified live records: {analytics.get('actual_rows_count', 0)}"
    )

    with st.grid("auto", min_column_width=195, gap="small"):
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
            provenance_label = _PROVENANCE_DISPLAY_MAP.get(
                str(item.get("data_status", "SIMULATED")),
                "Forecast / Estimated Results",
            )

            short_value = (
                "Not set"
                if raw_kpi_name == "ROAS" and item.get("numeric_value") is None
                else val_display
            )
            basis = (
                f"{num:,.0f} / {den:,.0f}"
                if num is not None and den is not None
                else f"Count {num:,.0f}" if num is not None else "Awaiting revenue data"
            )
            with st.card(
                display_kpi_name,
                caption=f"{provenance_label} · Goal: {target_display}",
                help=f"Formula: {formula}",
                border=True,
                height="stretch",
            ):
                st.metric(
                    label=display_kpi_name,
                    value=short_value,
                    label_visibility="collapsed",
                    border=False,
                )
                st.caption(f"{basis} · {formula}")


def render_budget_and_performance_charts(state: dict[str, Any]) -> None:
    """Render Terracotta + Ink Plotly charts for budget split and forecast channel metrics."""
    import plotly.graph_objects as go

    strategy = state.get("strategy_output") or {}
    execution = state.get("execution_output") or {}
    channel_split = strategy.get("channel_split") or []
    sim_rows = execution.get("simulated_rows") or []

    if not channel_split and not sim_rows:
        return

    st.subheader("Budget & channel projections", icon=":material/bar_chart:")
    col_budget, col_sim = st.columns(2)

    with col_budget.card(
        "Budget allocation by channel",
        icon=":material/pie_chart:",
        caption="Proposed INR split from Marketing Strategy",
        border=True,
        height="stretch",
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
                        marker_color=["#B65338", "#D98B68", "#202124", "#77716A"][
                            : len(split_df)
                        ],
                        hovertemplate="%{y}<br>₹%{x:,.0f}<extra></extra>",
                    )
                ]
            )
            fig_budget.update_layout(
                height=290,
                xaxis_title="Proposed budget (₹)",
                yaxis_title="",
                paper_bgcolor="#FCF9F4",
                plot_bgcolor="#FCF9F4",
                font=dict(color="#202124", family="Plus Jakarta Sans, sans-serif", size=12),
                xaxis=dict(gridcolor="#E6DED1", zeroline=False),
                yaxis=dict(autorange="reversed", showgrid=False),
                margin=dict(l=12, r=18, t=12, b=36),
            )
            st.plotly_chart(
                fig_budget,
                width="stretch",
                alt="Horizontal bar chart comparing proposed budget allocation across marketing channels",
            )
        else:
            st.caption("No channel budget allocation available yet.")

    with col_sim.card(
        "Projected conversions & leads",
        icon=":material/analytics:",
        caption="Forecast / Estimated Results — modeled estimates only",
        border=True,
        height="stretch",
    ):
        if sim_rows:
            sim_df = (
                pd.DataFrame(sim_rows)
                .groupby("channel", as_index=False, sort=False)[["registrations", "leads"]]
                .sum()
            )
            fig_sim = go.Figure(
                data=[
                    go.Bar(
                        name="Projected Registrations",
                        x=sim_df["channel"].tolist(),
                        y=sim_df["registrations"].tolist(),
                        marker_color="#D98B68",
                        hovertemplate="%{x}<br>Projected Registrations: %{y:,.0f}<extra></extra>",
                    ),
                    go.Bar(
                        name="Estimated Leads",
                        x=sim_df["channel"].tolist(),
                        y=sim_df["leads"].tolist(),
                        marker_color="#B65338",
                        hovertemplate="%{x}<br>Estimated Leads: %{y:,.0f}<extra></extra>",
                    ),
                ]
            )
            fig_sim.update_layout(
                barmode="group",
                height=290,
                xaxis_title="",
                yaxis_title="Estimated count",
                paper_bgcolor="#FCF9F4",
                plot_bgcolor="#FCF9F4",
                font=dict(color="#202124", family="Plus Jakarta Sans, sans-serif", size=12),
                xaxis=dict(showgrid=False),
                yaxis=dict(gridcolor="#E6DED1", zeroline=False),
                legend=dict(
                    orientation="h",
                    yanchor="bottom",
                    y=1.02,
                    xanchor="right",
                    x=1,
                    font=dict(size=11),
                ),
                margin=dict(l=12, r=12, t=34, b=36),
            )
            st.plotly_chart(
                fig_sim,
                width="stretch",
                alt="Grouped bar chart comparing projected registrations and estimated leads by channel",
            )
        else:
            st.info(
                "Projected metrics will appear once the campaign is approved for preview execution.",
                icon=":material/pause_circle:",
            )


def render_execution_timeline(state: dict[str, Any]) -> None:
    """Render technical execution timeline tucked cleanly inside a collapsible expander."""
    trace = state.get("execution_trace") or []
    errors = state.get("errors") or []

    if errors:
        for err in errors:
            st.error(err, icon=":material/error:", title="Workflow execution error")

    if not trace:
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
            formatted_ts = current_dt.strftime("%Y-%m-%d %H:%M:%S UTC")
        except ValueError:
            pass

        parsed_rows.append(
            {
                "Step": idx,
                "Stage": str(entry.get("stage", "")),
                "Status": format_workflow_status(str(entry.get("status", ""))),
                "Elapsed": elapsed_ms,
                "Timestamp": formatted_ts,
            }
        )

    with st.expander(
        f"Technical execution log ({len(parsed_rows)} stages recorded)",
        icon=":material/history:",
    ):
        with st.container(horizontal=True):
            for row in parsed_rows:
                _, color, icon = _status_badge(str(row["Status"]))
                st.badge(f"{row['Step']}. {row['Stage']}", icon=icon, color=color)

        st.dataframe(
            pd.DataFrame(parsed_rows),
            width="stretch",
            hide_index=True,
            alt="Chronological workflow execution log with stage statuses and timestamps",
        )


def render_workflow_trace(state: dict[str, Any]) -> None:
    """Backward-compatible wrapper for execution timeline."""
    render_execution_timeline(state)


def render_agent_outputs(state: dict[str, Any]) -> None:
    """Render structured outputs from all six agents and Brand Guard in polished tabs."""
    st.subheader("Agent workbench outputs", icon=":material/fact_check:")
    tabs = st.tabs(
        [
            ":material/travel_explore: Research",
            ":material/groups: Audience",
            ":material/strategy: Strategy",
            ":material/verified_user: Content & Guard",
            ":material/rocket_launch: Preview",
            ":material/monitoring: Analytics",
        ]
    )

    with tabs[0]:
        research = state.get("research_output") or {}
        st.badge(str(research.get("data_label", "Sample Business Profile")), color="violet")
        st.write(research.get("summary", "No research output yet."))
        col_q, col_kw = st.columns(2)
        with col_q.card("Key validation questions", icon=":material/quiz:", border=True, height="stretch"):
            for q in research.get("key_questions_to_validate", []):
                st.markdown(f"- {q}")
        with col_kw.card("Candidate search terms", icon=":material/search:", border=True, height="stretch"):
            with st.container(horizontal=True):
                for kw in research.get("candidate_search_terms", []):
                    st.badge(kw, color="gray")
        competitors = research.get("competitors", [])
        if competitors:
            st.dataframe(
                pd.DataFrame(competitors),
                width="stretch",
                hide_index=True,
                alt="Competitor baseline observations for the active business market",
            )
        if research.get("notes"):
            st.caption(research["notes"])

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
                alt="Target customer persona hypotheses and validation statuses",
            )
        col_obj, col_msg = st.columns(2)
        with col_obj.card("Barriers & objections", icon=":material/report_problem:", border=True, height="stretch"):
            for item in customer.get("objections", []):
                st.markdown(f"- {item}")
        with col_msg.card("Messaging guidelines", icon=":material/forum:", border=True, height="stretch"):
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
                title="Feasibility note",
            )
        col_split, col_cal = st.columns(2)
        with col_split.card("Channel & budget split", icon=":material/pie_chart:", border=True, height="stretch"):
            channel_split = strategy.get("channel_split", [])
            if channel_split:
                st.dataframe(
                    pd.DataFrame(channel_split),
                    width="stretch",
                    hide_index=True,
                    column_config={
                        "budget_inr": st.column_config.NumberColumn("Budget (₹)", format="₹%,.0f"),
                        "share_pct": st.column_config.NumberColumn("Share", format="%.0f%%"),
                    },
                    alt="Proposed channel budget allocation table",
                )
        with col_cal.card("Campaign roadmap phases", icon=":material/calendar_month:", border=True, height="stretch"):
            calendar_phases = strategy.get("calendar_phases", [])
            if calendar_phases:
                st.dataframe(
                    pd.DataFrame(calendar_phases),
                    width="stretch",
                    hide_index=True,
                    alt="Phased campaign schedule roadmap",
                )

    with tabs[3]:
        content = state.get("content_output") or {}
        brand_guard = state.get("brand_guard_output") or {}
        with st.container(horizontal=True, vertical_alignment="center"):
            st.badge(str(content.get("data_label", "Sample Business Profile")), color="violet")
            st.caption(f"Tone applied: {content.get('brand_tone_applied', 'Standard')}")
        variants = content.get("variants", [])
        if variants:
            st.dataframe(
                pd.DataFrame(variants),
                width="stretch",
                hide_index=True,
                alt="Creative ad copy variants and single-variable A/B test pairs",
            )
        if content.get("ab_test_rule_note"):
            st.caption(content["ab_test_rule_note"])

        with st.card(
            "Brand Guard compliance review",
            icon=":material/verified_user:",
            caption="Deterministic rule gate verifying claims and A/B test integrity.",
            border=True,
        ):
            overall = str(brand_guard.get("overall_status", "REVIEW"))
            g_label, g_color, g_icon = _status_badge(overall)
            with st.container(horizontal=True, vertical_alignment="center"):
                st.badge(f"Overall: {g_label}", icon=g_icon, color=g_color)
                st.caption(
                    f"Passed: {brand_guard.get('passed_count', 0)} · "
                    f"Needs review: {brand_guard.get('review_count', 0)} · "
                    f"Blocked: {brand_guard.get('rejected_count', 0)}"
                )
            checks = brand_guard.get("checks", [])
            if checks:
                st.dataframe(
                    pd.DataFrame(checks),
                    width="stretch",
                    hide_index=True,
                    alt="Brand Guard validation results per creative variant",
                )

    with tabs[4]:
        execution = state.get("execution_output") or {}
        if not execution:
            st.warning(
                "Campaign preview forecasting is paused pending Human Approval.",
                icon=":material/pause_circle:",
                title="Awaiting approval",
            )
        else:
            st.badge(str(execution.get("data_label", "Forecast / Estimated Results")), color="blue")
            if execution.get("notes"):
                st.write(execution["notes"])
            sim_rows = execution.get("simulated_rows", [])
            if sim_rows:
                st.dataframe(
                    _format_provenance_table(sim_rows),
                    width="stretch",
                    hide_index=True,
                    column_config={
                        "spend": st.column_config.NumberColumn("Spend (₹)", format="₹%,.0f"),
                        "impressions": st.column_config.NumberColumn("Impressions", format="%,d"),
                        "clicks": st.column_config.NumberColumn("Clicks", format="%,d"),
                        "registrations": st.column_config.NumberColumn("Projected Regs", format="%,d"),
                    },
                    alt="Forecasted channel metrics classified as Forecast / Estimated Results",
                )
            form_rules = execution.get("signup_form_rules") or {}
            if form_rules:
                with st.expander("Consent & sign-up form rules", icon=":material/fact_check:"):
                    rows = [
                        {
                            "Rule": str(k).replace("_", " ").capitalize(),
                            "Setting": (
                                ", ".join(str(x) for x in v)
                                if isinstance(v, list)
                                else ("Yes" if v is True else "No" if v is False else str(v))
                            ),
                        }
                        for k, v in form_rules.items()
                    ]
                    st.dataframe(
                        pd.DataFrame(rows),
                        width="stretch",
                        hide_index=True,
                        alt="Sign-up form consent and validation rules",
                    )

    with tabs[5]:
        analytics = state.get("analytics_output") or {}
        if not analytics:
            st.warning(
                "Analytics and optimization guidance run once campaign preview execution is approved.",
                icon=":material/analytics:",
                title="Awaiting approved forecast",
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
                    alt="Computed campaign forecast KPIs with formulas and reporting periods",
                )
            if analytics.get("ab_test_assessment"):
                st.caption(analytics["ab_test_assessment"])
            if analytics.get("feedback_to_strategy"):
                st.info(
                    analytics["feedback_to_strategy"],
                    icon=":material/sync:",
                    title="Optimization feedback to strategy",
                )


def render_final_report(state: dict[str, Any]) -> None:
    """Render an editorial executive Campaign Intelligence Report with export."""
    report = state.get("final_report") or {}
    if not report:
        st.caption("Complete a workflow run to generate the Campaign Intelligence Report.")
        return

    st.subheader("Campaign Intelligence Report", icon=":material/summarize:")

    business_name = str(report.get("business_name", "Business"))
    slug = "".join(ch.lower() if ch.isalnum() else "-" for ch in business_name).strip("-") or "marketmind"

    with st.card(
        f"{business_name} — Campaign Intelligence Report",
        icon=":material/description:",
        caption=f"{report.get('location', '')} · {report.get('campaign_duration_days', 30)}-day campaign plan",
        border=True,
    ):
        with st.container(horizontal=True, vertical_alignment="center"):
            st.badge("Sample Business Profile", color="violet")
            st.badge("Forecast / Estimated Results", color="blue")
            wf_txt, wf_color, wf_icon = _status_badge(str(report.get("workflow_status", "")))
            st.badge(f"Workflow: {wf_txt}", icon=wf_icon, color=wf_color)
            bg_txt, bg_color, bg_icon = _status_badge(str(report.get("brand_guard_status", "")))
            st.badge(f"Brand Guard: {bg_txt}", icon=bg_icon, color=bg_color)
            ap_txt, ap_color, ap_icon = _status_badge(str(report.get("approval_status", "")))
            st.badge(f"Approval: {ap_txt}", icon=ap_icon, color=ap_color)

        with st.grid(3, gap="small"):
            st.metric(
                "Proposed budget",
                f"₹{float(report.get('total_budget', 0)):,.0f}",
                border=True,
                height="stretch",
            )
            st.metric(
                "Campaign duration",
                f"{int(report.get('campaign_duration_days', 30))} days",
                border=True,
                height="stretch",
            )
            st.metric(
                "Recommendations",
                f"{len(report.get('recommendations') or [])}",
                border=True,
                height="stretch",
            )

        st.markdown("**Executive summary**")
        st.write(report.get("executive_summary", ""))

        report_kpis = report.get("kpis") or []
        if report_kpis:
            st.markdown("**KPI summary (Forecast / Estimated Results)**")
            st.dataframe(
                _format_provenance_table(report_kpis),
                width="stretch",
                hide_index=True,
                alt="Campaign Intelligence Report KPI summary table",
            )

        col_recs, col_fb = st.columns(2)
        with col_recs.card("Optimization recommendations", icon=":material/tips_and_updates:", border=True, height="stretch"):
            recs = report.get("recommendations") or []
            if recs:
                for idx, rec in enumerate(recs, start=1):
                    st.markdown(f"**{idx}.** {rec}")
            else:
                st.caption("No recommendations generated yet.")
        with col_fb.card("Strategy feedback & disclosure", icon=":material/info:", border=True, height="stretch"):
            feedback = state.get("feedback_to_strategy") or "Awaiting approved Campaign Preview feedback."
            st.write(feedback)
            st.caption(report.get("disclaimer", ""))

        with st.container(horizontal=True, horizontal_alignment="right"):
            st.download_button(
                "Download report (.md)",
                data=_build_report_markdown(state),
                file_name=f"{slug}-campaign-report.md",
                mime="text/markdown",
                icon=":material/download:",
                key=f"download_report_{state.get('run_id', 'active')}",
            )


def render_run_history(
    runs: list[dict[str, Any]],
    on_load_run: Callable[[str], None],
) -> None:
    """Render saved SQLite campaign history with clean business-first columns."""
    st.subheader("SQLite workflow run history", icon=":material/database:")
    if not runs:
        st.info(
            "No saved campaign runs found yet. Create a campaign brief in Command Center to get started.",
            icon=":material/inbox:",
        )
        return

    completed_count = sum(1 for r in runs if str(r.get("workflow_status", "")).upper() == "COMPLETED")
    awaiting_count = sum(
        1 for r in runs if str(r.get("workflow_status", "")).upper() == "AWAITING_HUMAN_APPROVAL"
    )
    with st.grid(3, gap="small"):
        st.metric("Saved campaigns", f"{len(runs)}", border=True, height="stretch")
        st.metric("Completed previews", f"{completed_count}", border=True, height="stretch")
        st.metric("Awaiting approval", f"{awaiting_count}", border=True, height="stretch")

    display_df = pd.DataFrame(runs).copy()
    if "workflow_status" in display_df.columns:
        display_df["workflow_status"] = display_df["workflow_status"].astype(str).map(format_workflow_status)
    if "approval_status" in display_df.columns:
        display_df["approval_status"] = display_df["approval_status"].astype(str).map(format_approval_status)
    if "data_status" in display_df.columns:
        display_df["data_status"] = (
            display_df["data_status"].astype(str).map(lambda v: _PROVENANCE_DISPLAY_MAP.get(v, v))
        )

    st.dataframe(
        display_df,
        width="stretch",
        hide_index=True,
        column_config={
            "run_id": st.column_config.TextColumn("Run ref"),
            "business_name": st.column_config.TextColumn("Business"),
            "campaign_goal": st.column_config.TextColumn("Campaign goal"),
            "total_budget": st.column_config.NumberColumn("Budget (₹)", format="₹%,.0f"),
            "approval_status": st.column_config.TextColumn("Approval"),
            "workflow_status": st.column_config.TextColumn("Status"),
            "data_status": st.column_config.TextColumn("Data classification"),
        },
        alt="Saved SQLite campaign runs ordered newest first",
    )

    label_map = {
        str(r["run_id"]): f"{r.get('business_name', 'Business')} · {format_workflow_status(str(r.get('workflow_status', '')))} ({r['run_id']})"
        for r in runs
    }
    run_ids = list(label_map.keys())
    with st.container(horizontal=True, vertical_alignment="bottom"):
        selected_id = st.selectbox(
            "Load a saved campaign",
            options=run_ids,
            format_func=lambda rid: label_map.get(rid, rid),
            key="history_run_select",
        )
        if st.button(
            "Load campaign",
            type="primary",
            icon=":material/history:",
            key="load_saved_run_btn",
        ):
            on_load_run(selected_id)
