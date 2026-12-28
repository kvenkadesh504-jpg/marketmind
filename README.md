# MarketMind AI

**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

**Application Name:** MarketMind AI

## Overview
MarketMind AI is a business-agnostic, governed multi-agent Generative AI marketing intelligence platform. Users enter any business, industry, location, product/offer, audience, budget, duration, and conversion target, and the system orchestrates **six specialized AI agents** through **LangGraph**, backed by **FastAPI**, **Google Gemini API** (primary) with optional **Groq** fallback, **ChromaDB RAG** (deterministic 256-dim local hash embeddings), **SQLite** (WAL mode), a **React 19 + TypeScript + Vite** frontend (**Terracotta + Ink** Light/Dark theme), and a preserved **Streamlit** companion UI.

> **Simulation & Provenance Notice:** Campaign execution runs strictly in **SIMULATION MODE**. No real Meta Ads or Google Ads campaigns are published, no real advertising budgets are spent, and no automated external emails are sent. Offline research outputs carry `Unverified Baseline` with empty competitors (no fabricated citations), modeled performance rows are labeled `SIMULATED` / `Forecast / Estimated Results`, and `ROAS` stays unset until verified revenue exists. Automated backend test fixtures reside separately in `backend/app/data/demo_data.py` and are never prefilled as default UI business data.

## Six Specialized AI Agents
1. **Market Research Agent** — Demand scope, validation questions, search intent, and honest unverified baseline notes tailored to the user's business.
2. **Customer Intelligence Agent** — Hypothesis personas, objections, and RAG-grounded messaging guidelines.
3. **Marketing Strategy Agent** — Positioning, channel budget split, 4-phase campaign calendar, and mathematical feasibility check (RAG-grounded).
4. **Creative Content Agent** — Brand-aligned headlines, body copy, CTAs, and single-variable A/B pairs (RAG-grounded).
5. **Campaign Execution Agent** — Consented sign-up form governance (`email_consent_default=false`, one registration per unique email) and deterministic **SIMULATION MODE** execution rows.
6. **Analytics & Optimization Agent** — Six deterministic KPIs (`Registrations`, `CTR`, `CPC`, `Conversion Rate`, `CPL`, `ROAS=None` without verified revenue), strict `SIMULATED`/`REAL` separation, per-variant A/B evaluation (`>= 30` conversions per variant and `>= 0.005` lift), advisory recommendations, and feedback to strategy.

*Deterministic Supporting Components (NOT additional AI agents):*
- **Campaign Planning Service** — Validates budget allocation delta, schedule, channels, and A/B pair readiness.
- **Brand Guard** — Rule-based compliance validator (`PASS` / `REVIEW` / `REJECT`) checking prohibited claims, approved CTAs, empty variants, and single-variable A/B pair integrity.
- **Human Approval Checkpoint** — Auditable workflow gate (`PENDING` default; `REJECT` is non-overridable; `REVIEW` override requires explicit approval and audit trail).

## Application Routes (React Frontend)
`/` **Dashboard** · `/workspace` **Workspace** · `/workflow` **Workflow** (readable 10-stage report + collapsed technical JSON) · `/agents` **Agents** · `/campaigns` **Campaigns** · `/content` **Content Studio** · `/analytics` **Analytics** · `/optimization` **Optimization** · `/integrations` **Integrations** · `/reports` **Reports**

## Launch Commands

### 1. Backend (`backend/`)
```powershell
cd "D:\project\MarketMind AI\backend"
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```

### 2. Frontend (`frontend/`)
On Windows PowerShell, invoke npm via `npm.cmd`:
```powershell
cd "D:\project\MarketMind AI\frontend"
npm.cmd run dev
```

### 3. Optional Streamlit Companion UI (`streamlit_app/`)
```powershell
cd "D:\project\MarketMind AI\streamlit_app"
.\.venv\Scripts\streamlit.exe run app.py
```

## Verification Commands
```powershell
# Backend tests (52 tests, offline deterministic mode)
cd "D:\project\MarketMind AI\backend"
$env:LLM_MODE = "offline"
.\.venv\Scripts\python.exe -m pytest -v

# Frontend checks
cd "D:\project\MarketMind AI\frontend"
npm.cmd run typecheck; npm.cmd run lint; npm.cmd run format:check; npm.cmd run build
```

## Documentation Index
- **Academic & Presentation:** [ACADEMIC_PROJECT_REPORT.md](docs/ACADEMIC_PROJECT_REPORT.md) · [PROJECT_PRESENTATION.md](docs/PROJECT_PRESENTATION.md) · [DEMO_PRESENTATION_SCRIPT.md](docs/DEMO_PRESENTATION_SCRIPT.md) · [VIVA_QUESTIONS_AND_ANSWERS.md](docs/VIVA_QUESTIONS_AND_ANSWERS.md) · [PROJECT_FLOW_EXPLANATION.md](docs/PROJECT_FLOW_EXPLANATION.md) · [ARCHITECTURE_EXPLANATION.md](docs/ARCHITECTURE_EXPLANATION.md)
- **Setup & Limits:** [SETUP_AND_INSTALLATION.md](docs/SETUP_AND_INSTALLATION.md) · [LIMITATIONS.md](docs/LIMITATIONS.md) · [DEMO_GUIDE.md](docs/DEMO_GUIDE.md) · [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
- **Engineering & Governance:** [PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) · [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) · [TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) · [SIX_AGENT_RESPONSIBILITIES.md](docs/SIX_AGENT_RESPONSIBILITIES.md) · [WORKFLOW_DOCUMENTATION.md](docs/WORKFLOW_DOCUMENTATION.md) · [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) · [DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) · [SECURITY_AND_GOVERNANCE.md](docs/SECURITY_AND_GOVERNANCE.md) · [TESTING_REPORT.md](docs/TESTING_REPORT.md) · [llm-gateway-design.md](docs/llm-gateway-design.md) · [rag-design.md](docs/rag-design.md) · [architecture-migration.md](docs/architecture-migration.md)
