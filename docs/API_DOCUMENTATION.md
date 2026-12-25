# MarketMind AI — API Documentation

Base URL (local): `http://127.0.0.1:8000`
API Prefix: `/api/v1`

## Endpoints
| Method | Path | Purpose |
| --- | --- | --- |
| `GET` | `/api/v1/health` | Returns `status`, `app_name`, `app_env`, `database_connected`, and boolean `providers` flags (`gemini_configured`, `groq_configured`). Never returns API keys. |
| `GET` | `/api/v1/business-profile/default` | Returns the CodeUp Academy sample brief, personas, competitors, benchmark ads, approved CTAs, and metadata for exactly 6 agents. |
| `GET` | `/api/v1/workflows` | Lists recent persisted workflow runs from SQLite ordered newest first. |
| `POST` | `/api/v1/workflows/run` | Executes the LangGraph workflow from a `BusinessGoalInput`, persists run & 6 agent statuses, and returns full detail. |
| `GET` | `/api/v1/workflows/{run_id}` | Retrieves full workflow state, outputs, execution trace, and persisted agent statuses (`404` if unknown). |
| `POST` | `/api/v1/workflows/{run_id}/approval` | Applies a Human Approval decision (`PENDING`, `APPROVED`, `REJECTED`, `REVISION_REQUESTED`) with optional `feedback_note` and resumes downstream graph if permitted. |
| `GET` | `/api/v1/workflows/{run_id}/analytics?data_status=SIMULATED\|REAL` | Returns strictly separated Forecast (`SIMULATED`) or Verified Actuals (`REAL`) KPIs and A/B test assessment. |
| `GET` | `/api/v1/workflows/{run_id}/report` | Returns the assembled `FinalMarketingReport` including Brand Guard status, approval status, summary, recommendations, and disclaimer. |

## Security & CORS
- Unlisted origins are blocked by FastAPI CORS middleware.
- Error responses are sanitized; raw API keys are never returned.
