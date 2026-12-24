# MarketMind AI — Day 2 Phase 1 Migration Architecture

## Overview

Phase 1 separates the repository into decoupled **frontend** (`frontend/`) and **backend** (`backend/app/`) directories while preserving the Day 1 **Streamlit** application (`streamlit_app/`) as a thin UI adapter importing directly from the canonical Python core.

## Target Folder Responsibilities

- `frontend/` — React 19 + TypeScript + Vite + Tailwind CSS v4 + React Router + Recharts + Lucide React application. Communicates with backend strictly via REST APIs (wired in later phases); contains zero LLM credentials or Python business logic.
- `backend/app/` — Single canonical Python business logic package:
  - `agents/` — Exact six specialized agents (`Market Research`, `Customer Intelligence`, `Marketing Strategy`, `Creative Content`, `Campaign Execution`, `Analytics & Optimization`).
  - `orchestration/` — LangGraph `StateGraph`, `MarketingWorkflowState`, supervisor error/trace wrapper, and Human Approval conditional checkpoint (`APPROVED`, `PENDING`, `REVISION_REQUESTED`, `REJECTED`).
  - `services/` — Brand Guard validation component (not an AI agent) and `Campaign Intelligence Report` builder.
  - `simulator/` — Deterministic forecast model (`data_status = "SIMULATED"`, `attributed_revenue = None`).
  - `database/` — SQLite schema (`workflow_runs`, `agent_outputs`) and persistence helpers (`marketmind_demo.db`).
  - `models/` — Pydantic v2 schemas and strict `SIMULATED` vs `REAL` provenance definitions.
  - `data/` — CodeUp Academy Sample Business Profile, 3 persona hypotheses, 3 competitor baselines, and 10 benchmark ads.
  - `config/` — Environment loading (`backend/.env`) without exposing keys to the UI.
  - `api/` & `main.py` — Phase 1 structural placeholders prepared for Phase 2 FastAPI endpoints.
  - `rag/` — Phase 1 structural placeholder prepared for ChromaDB brand-guide retrieval.
- `backend/tests/` — Canonical `pytest` suite covering all six agents, LangGraph transitions, Human Approval gates, Brand Guard, A/B minimum-sample threshold (`30` conversions/variant), forecast vs. actual separation, consent rules, SQLite persistence, and Streamlit UI (`AppTest`).
- `streamlit_app/` — Preserved operational Streamlit UI adapter importing `backend/app` via `sys.path` with zero duplicated business logic.

## Rollback & Migration Decisions

- **Git Rollback Point:** Created tag `day1-baseline-rollback` (commit `dff79b2`) prior to moving files.
- **Zero Duplication:** Python modules were moved (not copied) from `streamlit_app/` into `backend/app/`, and `streamlit_app/app.py` + `streamlit_app/dashboard/components.py` resolve `app.*` directly from `backend/`.
- **Deferred to Later Phases:** FastAPI HTTP endpoints, Gemini Flash / Groq fallback LLM gateway, ChromaDB indexing, and React UI API wiring.
