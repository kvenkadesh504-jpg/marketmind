# MarketMind AI — Project Presentation

## 1. Project Title
**Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics**

**Application Name:** MarketMind AI

## 2. Problem Statement
Educational and growing businesses struggle to coordinate market research, persona modeling, budget planning, compliant ad copywriting, A/B testing, and KPI analytics quickly and safely. Manual processes risk exaggerated claims (guaranteed jobs/salaries), premature A/B winners, and confusion between modeled forecasts and verified real results.

## 3. Proposed Solution
A governed multi-agent platform where one campaign brief triggers **six specialized AI agents** orchestrated by **LangGraph**, protected by deterministic **Brand Guard** validation, a **Human Approval** checkpoint, **ChromaDB RAG** brand guidelines, and strict **Forecast (`SIMULATED`) vs. Verified Actual (`REAL`)** separation.

## 4. Project Objectives
- Automate end-to-end marketing campaign planning from a single structured brief.
- Enforce brand compliance deterministically before any simulated execution.
- Require explicit human approval with an auditable trail before execution.
- Deliver transparent KPI formulas, A/B sample thresholds, and honest feasibility warnings.
- Maintain strict API key security and zero-network offline reproducibility.

## 5. Existing System Limitations
- Disconnected tools for research, copywriting, budgeting, and reporting.
- Uncontrolled LLM outputs that can hallucinate job guarantees, ratings, or sources.
- Mixing projected numbers with verified actual campaign revenue.
- No auditable human-in-the-loop governance gate.

## 6. Proposed System
- Single **FastAPI + LangGraph** backend powering both a **React + TypeScript + Vite** Enterprise Command Center and a preserved **Streamlit** companion UI.
- Centralized **LLMGateway** with **Gemini Flash** primary (`gemini-3.5-flash-lite`), optional **Groq** fallback, transient-only retries, and `LLM_MODE=offline`.

## 7. System Architecture
See [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) and [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md).

## 8. Six AI Agents
1. Market Research Agent
2. Customer Intelligence Agent (RAG)
3. Marketing Strategy Agent (RAG)
4. Creative Content Agent (RAG)
5. Campaign Execution Agent (deterministic simulation)
6. Analytics & Optimization Agent (KPI formulas + A/B rules + feedback)

*(Brand Guard and Human Approval are deterministic governance components, NOT extra AI agents.)*

## 9. Technology Stack
Python 3.12 · FastAPI · LangGraph · Pydantic v2 · Google GenAI SDK (`gemini-3.5-flash-lite`) · Groq fallback · ChromaDB · SQLite (WAL) · React 19 · TypeScript 5.9 · Vite 8 · Tailwind CSS v4 · Recharts 3 · Streamlit.

## 10. Workflow Explanation
Brief → Market Research → Customer Intelligence → Marketing Strategy → Creative Content → Brand Guard → Human Approval → *(if allowed)* Campaign Execution → Analytics & Optimization → Feedback to Strategy → Final Marketing Report.

## 11. Human Approval & Brand Guard
- `PASS` + `PENDING`: paused.
- `PASS` + `APPROVED`: executes simulation.
- `REVIEW` + `APPROVED`: executes simulation only with persisted `review_override_acknowledged=True` and audit trace event.
- **`REJECT`**: non-overridable hard block on both initial and resume paths (`workflow_status=AWAITING_HUMAN_APPROVAL`, `campaign_status=PAUSED_REJECTED`, analytics `SKIPPED`).

## 12. Gemini Integration
- Typed Pydantic schemas free of `additionalProperties` for Gemini Developer API compatibility.
- Transient-only exponential backoff + jitter for `timeout`, `rate_limit`, `500/502/503/504`, SSL EOF, and connection resets/disconnections.
- Live E2E verified (`run_4413c8d2c0`): 5/5 Gemini calls, `used_fallback=False`.

## 13. Analytics & Optimization
- Exact formulas with numerators, denominators, and reporting periods.
- Strict `SIMULATED` vs. `REAL` partitioning.
- `ROAS` stays `None` until verified positive revenue exists.
- Per-variant A/B evaluation requiring `>= 30` conversions per variant and `>= 0.005` lift before declaring a winner.

## 14. Security & Governance
- Keys stored exclusively in `backend/.env` (ignored/untracked).
- Zero secrets in frontend source or production bundle (`FRONTEND_SECRET_HITS=0`).
- Secret redaction in logs and error messages.
- No real customer PII; email consent defaults to `false`; one registration per unique email.

## 15. Demo Scenarios
- **Scenario A:** `PASS` → `PENDING` → `APPROVED` (`SCENARIO_A=PASS`).
- **Scenario B:** `REVIEW` → `PENDING` → `APPROVED` with audit acknowledgement (`SCENARIO_B=PASS`).
- **Scenario C:** `REJECT` non-overridable hard block (`SCENARIO_C=PASS`).

## 16. Testing Results
- Backend offline pytest: **47 passed in 15.91s**.
- Frontend `typecheck` / `lint` / `format:check` / `build`: **PASS** (`0` warnings).
- Streamlit compatibility: **PASS**.
- Live Gemini E2E: **PASS** (`run_4413c8d2c0`).

## 17. Limitations
- `GROQ_API_KEY` is currently unconfigured in local `backend/.env` (fallback tested via mocked provider tests).
- Competitor baseline records are sample placeholders pending live public audit citations.
- Embeddings use deterministic local hashing (zero-network) rather than remote semantic embedding models.

## 18. Future Enhancements
- Configure live Groq fallback credentials for multi-provider high availability.
- Add verified actual CSV/CRM ingestion for `REAL` campaign outcomes and live ROAS computation.
- Expand competitor citation verification and automated A/B copy regeneration after Brand Guard `REJECT`.

## 19. Conclusion
MarketMind AI delivers a reliable, auditable, enterprise-ready multi-agent marketing intelligence workflow that pairs live Gemini generation with deterministic safety gates, transparent KPI governance, and verified end-to-end tests.
