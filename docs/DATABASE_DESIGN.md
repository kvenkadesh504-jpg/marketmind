# MarketMind AI — Database Design

## 1. Engine & Configuration
- **Database:** SQLite (`backend/app/database/marketmind_demo.db`, ignored by Git via `*.db`).
- **PRAGMAs:** `foreign_keys = ON`, `journal_mode = WAL`, `busy_timeout = 5000`.

## 2. Tables (`schema.sql`)
### `workflow_runs`
| Column | Type | Purpose |
| --- | --- | --- |
| `run_id` | TEXT (PK) | Unique run identifier (`run_<hex>`) |
| `created_at` | TEXT | ISO-8601 UTC timestamp |
| `business_name` | TEXT | Business name from brief |
| `campaign_goal` | TEXT | Target objective |
| `total_budget` | REAL | Proposed budget (₹) |
| `campaign_duration_days` | INTEGER | Planned duration |
| `approval_status` | TEXT | `PENDING`, `APPROVED`, `REJECTED`, `REVISION_REQUESTED` |
| `workflow_status` | TEXT | `IDLE`, `RUNNING`, `AWAITING_HUMAN_APPROVAL`, `COMPLETED`, `FAILED` |
| `data_status` | TEXT | `SIMULATED` |
| `state_json` | TEXT | Full serialized LangGraph state (including audit fields) |
| `final_report_json` | TEXT | Serialized `FinalMarketingReport` |
| `errors_json` | TEXT | Sanitized workflow errors |

### `agent_outputs`
| Column | Type | Purpose |
| --- | --- | --- |
| `id` | INTEGER (PK) | Auto-increment row identifier |
| `run_id` | TEXT (FK) | References `workflow_runs.run_id` (`ON DELETE CASCADE`) |
| `agent_order` | INTEGER | `1`–`6` |
| `agent_id` | TEXT | Canonical agent ID |
| `agent_name` | TEXT | Display name |
| `status` | TEXT | Resolved from `execution_trace` (`COMPLETED`, `FAILED`, `SKIPPED`, or `campaign_status` for execution agent) |
| `output_json` | TEXT | Structured agent output |
| `executed_at` | TEXT | ISO-8601 UTC timestamp |

## 3. Accurate Status Persistence
`_resolve_agent_status()` in `backend/app/database/db.py` derives persisted statuses directly from `execution_trace` rather than hardcoding `COMPLETED`, ensuring failed, paused, and skipped agents match actual execution.
