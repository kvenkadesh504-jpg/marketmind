"""SQLite persistence layer for MarketMind AI workflow runs and six-agent outputs."""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from app.config.settings import get_settings

SCHEMA_PATH = Path(__file__).resolve().parent / "schema.sql"


def get_connection(db_path: Path | None = None) -> sqlite3.Connection:
    """Create a SQLite connection with WAL mode, busy timeout, and foreign keys enabled."""
    target_path = db_path or get_settings().database_path
    target_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    conn.execute("PRAGMA journal_mode = WAL;")
    conn.execute("PRAGMA busy_timeout = 5000;")
    return conn


def init_db(db_path: Path | None = None) -> Path:
    """Initialize SQLite tables from schema.sql."""
    target_path = db_path or get_settings().database_path
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    with get_connection(target_path) as conn:
        conn.executescript(schema_sql)
        cols = {
            row["name"]
            for row in conn.execute("PRAGMA table_info(campaign_briefs)").fetchall()
        }
        if "location_metadata_json" not in cols:
            conn.execute("ALTER TABLE campaign_briefs ADD COLUMN location_metadata_json TEXT")
    return target_path


def _resolve_agent_status(
    agent_name: str,
    trace_status_by_stage: dict[str, str],
    output: dict[str, Any],
    *,
    is_execution_agent: bool = False,
    campaign_status: str = "PENDING",
) -> str:
    """Resolve persisted agent status from the actual execution_trace rather than hardcoding COMPLETED."""
    trace_status = trace_status_by_stage.get(agent_name)
    if trace_status is not None:
        if trace_status == "FAILED":
            return "FAILED"
        if is_execution_agent and trace_status == "COMPLETED":
            return campaign_status or "COMPLETED"
        return trace_status

    if is_execution_agent:
        return campaign_status or "SKIPPED"
    return "COMPLETED" if output else "SKIPPED"


def save_workflow_run(
    run_id: str,
    state: dict[str, Any],
    db_path: Path | None = None,
) -> None:
    """Persist a completed or checkpointed workflow run and its agent outputs."""
    target_path = init_db(db_path)
    created_at = datetime.now(timezone.utc).isoformat()

    trace_status_by_stage: dict[str, str] = {}
    for entry in state.get("execution_trace") or []:
        stage = entry.get("stage")
        status = entry.get("status")
        if stage and status:
            trace_status_by_stage[str(stage)] = str(status)

    campaign_status = str(state.get("campaign_status", "PENDING"))

    research_out = state.get("research_output") or {}
    customer_out = state.get("customer_output") or {}
    strategy_out = state.get("strategy_output") or {}
    content_out = state.get("content_output") or {}
    execution_out = state.get("execution_output") or {}
    analytics_out = state.get("analytics_output") or {}

    agent_records: list[tuple[int, str, str, str, dict[str, Any]]] = [
        (
            1,
            "market_research_agent",
            "Market Research Agent",
            _resolve_agent_status("Market Research Agent", trace_status_by_stage, research_out),
            research_out,
        ),
        (
            2,
            "customer_intelligence_agent",
            "Customer Intelligence Agent",
            _resolve_agent_status("Customer Intelligence Agent", trace_status_by_stage, customer_out),
            customer_out,
        ),
        (
            3,
            "marketing_strategy_agent",
            "Marketing Strategy Agent",
            _resolve_agent_status("Marketing Strategy Agent", trace_status_by_stage, strategy_out),
            strategy_out,
        ),
        (
            4,
            "creative_content_agent",
            "Creative Content Agent",
            _resolve_agent_status("Creative Content Agent", trace_status_by_stage, content_out),
            content_out,
        ),
        (
            5,
            "campaign_execution_agent",
            "Campaign Execution Agent",
            _resolve_agent_status(
                "Campaign Execution Agent",
                trace_status_by_stage,
                execution_out,
                is_execution_agent=True,
                campaign_status=campaign_status,
            ),
            execution_out,
        ),
        (
            6,
            "analytics_optimization_agent",
            "Analytics & Optimization Agent",
            _resolve_agent_status("Analytics & Optimization Agent", trace_status_by_stage, analytics_out),
            analytics_out,
        ),
    ]

    with get_connection(target_path) as conn:
        conn.execute(
            """
            INSERT OR REPLACE INTO workflow_runs (
                run_id, created_at, business_name, campaign_goal, total_budget,
                campaign_duration_days, approval_status, workflow_status, data_status,
                state_json, final_report_json, errors_json
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                run_id,
                created_at,
                str(state.get("business_name", "")),
                str(state.get("campaign_goal", "")),
                float(state.get("total_budget", 0.0)),
                int(state.get("campaign_duration_days", 0)),
                str(state.get("approval_status", "PENDING")),
                str(state.get("workflow_status", "UNKNOWN")),
                "SIMULATED",
                json.dumps(state, default=str),
                json.dumps(state.get("final_report") or {}, default=str),
                json.dumps(state.get("errors") or [], default=str),
            ),
        )
        conn.execute("DELETE FROM agent_outputs WHERE run_id = ?", (run_id,))
        for order, agent_id, agent_name, status, output in agent_records:
            conn.execute(
                """
                INSERT INTO agent_outputs (
                    run_id, agent_order, agent_id, agent_name, status, output_json, executed_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    run_id,
                    order,
                    agent_id,
                    agent_name,
                    status,
                    json.dumps(output, default=str),
                    created_at,
                ),
            )
        conn.commit()


def list_workflow_runs(limit: int = 20, db_path: Path | None = None) -> list[dict[str, Any]]:
    """Return recent saved workflow runs ordered newest first."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        rows = conn.execute(
            """
            SELECT run_id, created_at, business_name, campaign_goal, total_budget,
                   campaign_duration_days, approval_status, workflow_status, data_status,
                   state_json
            FROM workflow_runs
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    summaries: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        raw_state = item.pop("state_json", None)
        campaign_id: str | None = None
        if raw_state:
            try:
                parsed = json.loads(raw_state)
                if isinstance(parsed, dict) and parsed.get("campaign_id"):
                    campaign_id = str(parsed["campaign_id"])
            except Exception:  # noqa: BLE001
                campaign_id = None
        item["campaign_id"] = campaign_id
        summaries.append(item)
    return summaries


def get_workflow_run(run_id: str, db_path: Path | None = None) -> dict[str, Any] | None:
    """Retrieve a single workflow run with parsed JSON state."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        row = conn.execute(
            "SELECT * FROM workflow_runs WHERE run_id = ?",
            (run_id,),
        ).fetchone()
    if row is None:
        return None
    record = dict(row)
    record["state"] = json.loads(record["state_json"])
    record["final_report"] = json.loads(record["final_report_json"])
    record["errors"] = json.loads(record["errors_json"])
    return record


def list_agent_outputs(run_id: str, db_path: Path | None = None) -> list[dict[str, Any]]:
    """Retrieve all persisted agent outputs for a given run_id."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        rows = conn.execute(
            """
            SELECT agent_order, agent_id, agent_name, status, output_json, executed_at
            FROM agent_outputs
            WHERE run_id = ?
            ORDER BY agent_order ASC
            """,
            (run_id,),
        ).fetchall()
    results: list[dict[str, Any]] = []
    for row in rows:
        item = dict(row)
        item["output"] = json.loads(item["output_json"])
        results.append(item)
    return results


def _row_to_campaign_brief(row: sqlite3.Row) -> dict[str, Any]:
    record = dict(row)
    record["approved_claims"] = json.loads(record.pop("approved_claims_json", "[]"))
    record["prohibited_claims"] = json.loads(record.pop("prohibited_claims_json", "[]"))
    raw_meta = record.pop("location_metadata_json", None)
    record["location_metadata"] = json.loads(raw_meta) if raw_meta else None
    raw_analysis = record.pop("analysis_json", None)
    record["analysis"] = json.loads(raw_analysis) if raw_analysis else None
    return record


def save_campaign_brief(
    campaign_id: str,
    payload: dict[str, Any],
    *,
    analysis: dict[str, Any] | None = None,
    analysis_source: str | None = None,
    analysis_error: str | None = None,
    db_path: Path | None = None,
) -> dict[str, Any]:
    """Insert a new persistent Campaign Brief record into SQLite."""
    target_path = init_db(db_path)
    now = datetime.now(timezone.utc).isoformat()
    with get_connection(target_path) as conn:
        conn.execute(
            """
            INSERT INTO campaign_briefs (
                campaign_id, created_at, updated_at,
                business_name, industry, location, location_metadata_json, product_or_offer,
                target_audience, campaign_goal, total_budget,
                campaign_duration_days, target_conversions,
                brand_tone, primary_conversion, secondary_conversion,
                approved_claims_json, prohibited_claims_json, custom_brand_notes,
                analysis_json, analysis_source, analysis_error
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                campaign_id,
                now,
                now,
                str(payload["business_name"]),
                str(payload["industry"]),
                str(payload["location"]),
                json.dumps(payload["location_metadata"])
                if payload.get("location_metadata") is not None
                else None,
                str(payload["product_or_offer"]),
                str(payload["target_audience"]),
                str(payload["campaign_goal"]),
                float(payload["total_budget"]),
                int(payload["campaign_duration_days"]),
                int(payload["target_conversions"]),
                str(payload.get("brand_tone", "Professional, clear, helpful, honest")),
                str(payload.get("primary_conversion", "Completed sign-up or lead form")),
                str(payload.get("secondary_conversion", "General enquiry")),
                json.dumps(list(payload.get("approved_claims") or [])),
                json.dumps(list(payload.get("prohibited_claims") or [])),
                str(payload.get("custom_brand_notes", "")),
                json.dumps(analysis) if analysis is not None else None,
                analysis_source,
                analysis_error,
            ),
        )
        row = conn.execute(
            "SELECT * FROM campaign_briefs WHERE campaign_id = ?",
            (campaign_id,),
        ).fetchone()
    assert row is not None
    return _row_to_campaign_brief(row)


def update_campaign_brief(
    campaign_id: str,
    payload: dict[str, Any],
    *,
    analysis: dict[str, Any] | None = None,
    analysis_source: str | None = None,
    analysis_error: str | None = None,
    preserve_existing_analysis: bool = False,
    db_path: Path | None = None,
) -> dict[str, Any] | None:
    """Update an existing Campaign Brief record by campaign_id without affecting other records."""
    target_path = init_db(db_path)
    now = datetime.now(timezone.utc).isoformat()
    with get_connection(target_path) as conn:
        existing = conn.execute(
            "SELECT * FROM campaign_briefs WHERE campaign_id = ?",
            (campaign_id,),
        ).fetchone()
        if existing is None:
            return None

        if preserve_existing_analysis and analysis is None:
            analysis_json = existing["analysis_json"]
            final_source = existing["analysis_source"]
            final_error = analysis_error if analysis_error is not None else existing["analysis_error"]
        else:
            analysis_json = json.dumps(analysis) if analysis is not None else None
            final_source = analysis_source
            final_error = analysis_error

        conn.execute(
            """
            UPDATE campaign_briefs
            SET updated_at = ?,
                business_name = ?,
                industry = ?,
                location = ?,
                location_metadata_json = ?,
                product_or_offer = ?,
                target_audience = ?,
                campaign_goal = ?,
                total_budget = ?,
                campaign_duration_days = ?,
                target_conversions = ?,
                brand_tone = ?,
                primary_conversion = ?,
                secondary_conversion = ?,
                approved_claims_json = ?,
                prohibited_claims_json = ?,
                custom_brand_notes = ?,
                analysis_json = ?,
                analysis_source = ?,
                analysis_error = ?
            WHERE campaign_id = ?
            """,
            (
                now,
                str(payload["business_name"]),
                str(payload["industry"]),
                str(payload["location"]),
                json.dumps(payload["location_metadata"])
                if payload.get("location_metadata") is not None
                else None,
                str(payload["product_or_offer"]),
                str(payload["target_audience"]),
                str(payload["campaign_goal"]),
                float(payload["total_budget"]),
                int(payload["campaign_duration_days"]),
                int(payload["target_conversions"]),
                str(payload.get("brand_tone", "Professional, clear, helpful, honest")),
                str(payload.get("primary_conversion", "Completed sign-up or lead form")),
                str(payload.get("secondary_conversion", "General enquiry")),
                json.dumps(list(payload.get("approved_claims") or [])),
                json.dumps(list(payload.get("prohibited_claims") or [])),
                str(payload.get("custom_brand_notes", "")),
                analysis_json,
                final_source,
                final_error,
                campaign_id,
            ),
        )
        row = conn.execute(
            "SELECT * FROM campaign_briefs WHERE campaign_id = ?",
            (campaign_id,),
        ).fetchone()
    return _row_to_campaign_brief(row) if row is not None else None


def list_campaign_briefs(
    limit: int = 25,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """List persisted Campaign Briefs ordered newest first."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        rows = conn.execute(
            """
            SELECT * FROM campaign_briefs
            ORDER BY updated_at DESC, created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [_row_to_campaign_brief(row) for row in rows]


def get_campaign_brief(campaign_id: str, db_path: Path | None = None) -> dict[str, Any] | None:
    """Retrieve a single persisted Campaign Brief by campaign_id."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        row = conn.execute(
            "SELECT * FROM campaign_briefs WHERE campaign_id = ?",
            (campaign_id,),
        ).fetchone()
    return _row_to_campaign_brief(row) if row is not None else None


def list_campaign_briefs(
    limit: int = 25,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """List persisted Campaign Briefs ordered newest first."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        rows = conn.execute(
            """
            SELECT * FROM campaign_briefs
            ORDER BY updated_at DESC, created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [_row_to_campaign_brief(row) for row in rows]


def get_latest_campaign_brief(db_path: Path | None = None) -> dict[str, Any] | None:
    """Retrieve the most recently updated persisted Campaign Brief."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        row = conn.execute(
            """
            SELECT * FROM campaign_briefs
            ORDER BY updated_at DESC, created_at DESC
            LIMIT 1
            """
        ).fetchone()
    return _row_to_campaign_brief(row) if row is not None else None


def list_campaign_briefs(
    limit: int = 25,
    db_path: Path | None = None,
) -> list[dict[str, Any]]:
    """List persisted Campaign Briefs ordered newest first."""
    target_path = init_db(db_path)
    with get_connection(target_path) as conn:
        rows = conn.execute(
            """
            SELECT * FROM campaign_briefs
            ORDER BY updated_at DESC, created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [_row_to_campaign_brief(row) for row in rows]
