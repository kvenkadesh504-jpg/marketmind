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
    """Create a SQLite connection with row factory and foreign keys enabled."""
    target_path = db_path or get_settings().database_path
    target_path.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(target_path))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db(db_path: Path | None = None) -> Path:
    """Initialize SQLite tables from schema.sql."""
    target_path = db_path or get_settings().database_path
    schema_sql = SCHEMA_PATH.read_text(encoding="utf-8")
    with get_connection(target_path) as conn:
        conn.executescript(schema_sql)
    return target_path


def save_workflow_run(
    run_id: str,
    state: dict[str, Any],
    db_path: Path | None = None,
) -> None:
    """Persist a completed or checkpointed workflow run and its agent outputs."""
    target_path = init_db(db_path)
    created_at = datetime.now(timezone.utc).isoformat()

    agent_records: list[tuple[int, str, str, str, dict[str, Any]]] = [
        (1, "market_research_agent", "Market Research Agent", "COMPLETED", state.get("research_output") or {}),
        (2, "customer_intelligence_agent", "Customer Intelligence Agent", "COMPLETED", state.get("customer_output") or {}),
        (3, "marketing_strategy_agent", "Marketing Strategy Agent", "COMPLETED", state.get("strategy_output") or {}),
        (4, "creative_content_agent", "Creative Content Agent", "COMPLETED", state.get("content_output") or {}),
        (
            5,
            "campaign_execution_agent",
            "Campaign Execution Agent",
            str(state.get("campaign_status", "PENDING")),
            state.get("execution_output") or {},
        ),
        (
            6,
            "analytics_optimization_agent",
            "Analytics & Optimization Agent",
            "COMPLETED" if state.get("analytics_output") else "SKIPPED",
            state.get("analytics_output") or {},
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
                   campaign_duration_days, approval_status, workflow_status, data_status
            FROM workflow_runs
            ORDER BY created_at DESC
            LIMIT ?
            """,
            (limit,),
        ).fetchall()
    return [dict(row) for row in rows]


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
