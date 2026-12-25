# MarketMind AI

**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

**Application Name:** MarketMind AI

## Overview
MarketMind AI is a governed multi-agent Generative AI marketing platform that takes a single business campaign brief and orchestrates **six specialized AI agents** through **LangGraph**, backed by **FastAPI**, **Google Gemini API** (primary) with optional **Groq** fallback, **ChromaDB RAG** (deterministic 256-dim hash embeddings), **SQLite** (WAL mode), a **React 19 + TypeScript + Vite** frontend, and a preserved **Streamlit** companion UI.

> **Demo Disclaimer:** The included **CodeUp Academy** (Coimbatore, Tamil Nadu) business profile, competitor baselines, and simulated campaign rows are fictional sample assumptions (`Sample Business Profile` / `Forecast / Estimated Results`). No live advertising campaigns are launched and no real customer PII or ad spend is used.

## Six Specialized AI Agents
1. **Market Research Agent** — Demand scope, candidate search terms, validation questions, and baseline competitor profiles (sample placeholders pending external audit citations).
2. **Customer Intelligence Agent** — Learner personas, segmentation, objections, and encouraging messaging guidelines (RAG-grounded).
3. **Marketing Strategy Agent** — Positioning, channel recommendations, ₹10,000 budget split, 30-day calendar, and feasibility risk check (RAG-grounded).
4. **Creative Content Agent** — Brand-aligned headlines, copy, CTAs, and 3 single-variable A/B pairs (RAG-grounded).
5. **Campaign Execution Agent** — Consented sign-up form rules (`email_consent_default=false`, one registration per unique email) and deterministic **SIMULATION MODE** execution rows.
6. **Analytics & Optimization Agent** — KPI formulas (`CTR`, `Conversion Rate`, `CPL`, `ROAS=None` without verified revenue), strict `SIMULATED`/`REAL` separation, per-variant A/B evaluation (`>= 30` conversions, `>= 0.005` lift), and optimization feedback.

*Governance components (NOT AI agents):* **Brand Guard** (deterministic rule-based validation returning `PASS` / `REVIEW` / `REJECT`) and **Human Approval Checkpoint** (auditable gate where `REJECT` is non-overridable).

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
# Backend tests (offline deterministic mode)
cd "D:\project\MarketMind AI\backend"
$env:LLM_MODE = "offline"
.\.venv\Scripts\python.exe -m pytest -v

# Frontend checks
cd "D:\project\MarketMind AI\frontend"
npm.cmd run typecheck; npm.cmd run lint; npm.cmd run format:check; npm.cmd run build
```

## Documentation Index
- **Academic & Viva:** [ACADEMIC_PROJECT_REPORT.md](docs/ACADEMIC_PROJECT_REPORT.md) · [PROJECT_PRESENTATION.md](docs/PROJECT_PRESENTATION.md) · [DEMO_PRESENTATION_SCRIPT.md](docs/DEMO_PRESENTATION_SCRIPT.md) · [VIVA_QUESTIONS_AND_ANSWERS.md](docs/VIVA_QUESTIONS_AND_ANSWERS.md) · [PROJECT_FLOW_EXPLANATION.md](docs/PROJECT_FLOW_EXPLANATION.md) · [ARCHITECTURE_EXPLANATION.md](docs/ARCHITECTURE_EXPLANATION.md)
- **Technical & Engineering:** [PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) · [SYSTEM_ARCHITECTURE.md](docs/SYSTEM_ARCHITECTURE.md) · [TECHNICAL_ARCHITECTURE.md](docs/TECHNICAL_ARCHITECTURE.md) · [SIX_AGENT_RESPONSIBILITIES.md](docs/SIX_AGENT_RESPONSIBILITIES.md) · [WORKFLOW_DOCUMENTATION.md](docs/WORKFLOW_DOCUMENTATION.md) · [API_DOCUMENTATION.md](docs/API_DOCUMENTATION.md) · [DATABASE_DESIGN.md](docs/DATABASE_DESIGN.md) · [SECURITY_AND_GOVERNANCE.md](docs/SECURITY_AND_GOVERNANCE.md) · [DEMO_GUIDE.md](docs/DEMO_GUIDE.md) · [TESTING_REPORT.md](docs/TESTING_REPORT.md) · [TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md)
