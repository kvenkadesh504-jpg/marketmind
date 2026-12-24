# MarketMind AI

Enterprise Multi-Agent Generative AI Marketing Intelligence Platform.

## Repository Structure

- `frontend/` — React 19 + TypeScript + Vite + Tailwind CSS + React Router + Recharts foundation.
- `backend/` — Canonical Python core (six agents, LangGraph orchestration, Brand Guard, Human Approval, KPI rules, simulator, and SQLite persistence; FastAPI endpoints and LLM/RAG integration planned for Phase 2+).
- `streamlit_app/` — Operational Day 1 Streamlit UI adapter importing `backend/app/` directly.
- `docs/` — Architecture and migration documentation.

## Six Specialized AI Agents

1. **Market Research Agent** — Competitive landscape (GUVI, Scaler, Great Learning) & market intelligence.
2. **Customer Intelligence Agent** — Persona validation (College student, Fresh graduate, Coding beginner) & buyer barriers.
3. **Marketing Strategy Agent** — Channel split, ₹10,000 budget allocation, 30-day calendar & feasibility check.
4. **Creative Content Agent** — Brand-aligned copy & 3 single-variable A/B pairs checked by Brand Guard.
5. **Campaign Execution Agent** — Consented sign-up rules & Campaign Preview forecasting.
6. **Analytics & Optimization Agent** — KPI formulas (`CTR`, `Conversion Rate`, `CPL`, `ROAS`), A/B minimum-sample guardrail, and strategy feedback.

## Launch & Verification Commands

### 1. Frontend (`frontend/`)

On Windows PowerShell with `Restricted` execution policy, invoke npm via `npm.cmd`:

```powershell
cd frontend
npm.cmd ci
npm.cmd run typecheck
npm.cmd run lint
npm.cmd run build
npm.cmd run dev
```

### 2. Backend Tests (`backend/`)

Using the existing Python 3.12 virtual environment:

```powershell
cd backend
..\streamlit_app\.venv\Scripts\python.exe -m pytest -v
```

### 3. Streamlit Application (`streamlit_app/`)

```powershell
cd streamlit_app
.\.venv\Scripts\streamlit.exe run app.py
```

Default local URL: `http://127.0.0.1:8501`

## Documentation

- See [docs/architecture-migration.md](docs/architecture-migration.md) for the Day 2 Phase 1 migration layout and architecture decisions.
