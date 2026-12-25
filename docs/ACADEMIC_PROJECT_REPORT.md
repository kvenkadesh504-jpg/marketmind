# Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics

**Application Name:** MarketMind AI

---

## 1. Abstract
MarketMind AI is a governed multi-agent Generative AI framework designed to automate end-to-end marketing planning, simulated campaign execution, and evidence-based performance analytics from a single structured business brief. Built with Python, FastAPI, LangGraph, Google Gemini API (with optional Groq fallback), ChromaDB RAG, SQLite, and React/TypeScript (preserving a Day 1 Streamlit adapter), the system coordinates exactly six specialized AI agents under deterministic Brand Guard compliance validation and an auditable Human Approval checkpoint. All demo workflows operate safely in simulation mode using the fictional CodeUp Academy profile, strictly separating forecast metrics from verified actual outcomes.

## 2. Introduction
Digital marketing requires coordinated expertise across competitive research, audience segmentation, budget strategy, compliant copywriting, execution planning, and quantitative analytics. Small educational institutes often lack dedicated teams for these functions, while naive single-prompt AI assistants risk hallucinated guarantees, unverified claims, and misleading metrics. MarketMind AI addresses this gap through structured multi-agent orchestration with deterministic safety guardrails.

## 3. Problem Statement
1. Manual marketing planning across disconnected tools is slow and inconsistent.
2. Unconstrained LLM copywriting can emit prohibited claims (e.g., job/salary guarantees, invented discounts/ratings).
3. A/B tests are frequently called prematurely on insufficient sample sizes.
4. Projected forecasts are often conflated with verified actual campaign revenue and ROAS.

## 4. Objectives
- Orchestrate six specialized AI agents via LangGraph over a shared typed state.
- Ground customer, strategy, and content outputs in brand guideline RAG chunks with server-side provenance.
- Enforce deterministic Brand Guard (`PASS` / `REVIEW` / `REJECT`) and auditable Human Approval before execution.
- Provide reproducible simulated campaign execution and formula-transparent KPI analytics.
- Protect API credentials and maintain offline deterministic testability.

## 5. Existing System
Existing ad-hoc workflows rely on standalone spreadsheets, manual competitor lookups, or unguarded single-prompt chatbots with no schema validation, no RAG source control, no brand-compliance gate, and no human-in-the-loop audit trail.

## 6. Proposed System
A layered platform centered on a FastAPI + LangGraph backend driving a React Command Center (and optional Streamlit UI), using a centralized `LLMGateway` (Gemini primary, optional Groq fallback), deterministic local ChromaDB RAG, SQLite WAL persistence, and non-overridable governance rules.

## 7. System Requirements
- **OS:** Windows 10/11 (PowerShell 5.1+); portable to Linux/macOS.
- **Runtime:** Python 3.12 (`backend/.venv`, `streamlit_app/.venv`), Node.js (`frontend/`).
- **External API:** Gemini API key in `backend/.env` for live mode (`LLM_MODE=live`); none required for `LLM_MODE=offline`.

## 8. System Architecture
See [SYSTEM_ARCHITECTURE.md](SYSTEM_ARCHITECTURE.md) and [ARCHITECTURE_EXPLANATION.md](ARCHITECTURE_EXPLANATION.md).

## 9. Technical Architecture
See [TECHNICAL_ARCHITECTURE.md](TECHNICAL_ARCHITECTURE.md).

## 10. Multi-Agent Architecture
Six specialized agents communicate through `MarketingWorkflowState` via LangGraph edges and a conditional gate after Human Approval. Non-agent controls (Brand Guard and Human Approval) ensure deterministic governance.

## 11. Six Agent Responsibilities
See [SIX_AGENT_RESPONSIBILITIES.md](SIX_AGENT_RESPONSIBILITIES.md).

## 12. Workflow Documentation
See [WORKFLOW_DOCUMENTATION.md](WORKFLOW_DOCUMENTATION.md) and [PROJECT_FLOW_EXPLANATION.md](PROJECT_FLOW_EXPLANATION.md).

## 13. Algorithm / Workflow Explanation
1. Validate `BusinessGoalInput` and create `MarketingWorkflowState`.
2. Execute Agents 1–4 sequentially with structured Pydantic validation (via `LLMGateway`).
3. Overwrite `retrieved_sources` on Agents 2–4 with authoritative server-side RAG chunks.
4. Execute deterministic Brand Guard checks (prohibited regexes, dynamic brief restrictions, approved CTAs, empty-variant check, single-variable A/B integrity).
5. Evaluate Human Approval checkpoint: hard-block `REJECT`, pause non-`APPROVED`, record acknowledgement audit on `REVIEW + APPROVED`.
6. On allowed runs, execute Agent 5 (deterministic simulation) and Agent 6 (partitioned KPI formulas + A/B threshold check + advisory narrative).
7. Persist workflow state, final report, and trace-resolved agent statuses to SQLite.

## 14. Database Design
See [DATABASE_DESIGN.md](DATABASE_DESIGN.md).

## 15. API Documentation
See [API_DOCUMENTATION.md](API_DOCUMENTATION.md).

## 16. Implementation Details
- **Schema compatibility:** `RetrievedSourceItem` and `CalendarPhaseItem` prevent `additionalProperties` rejections on Gemini Developer API.
- **Transient retry:** `LLMGateway` retries transient network/5xx/429/timeout errors with capped exponential backoff + jitter and fails fast on 400/401/403/404.
- **Frontend code splitting:** React `lazy()` route splitting keeps main JS entry chunk at ~317 kB.

## 17. Testing Methodology
Unit, integration, API, RAG, Brand Guard, governance parity, SQLite trace persistence, frontend static checks/build, Streamlit badge compatibility, and isolated live Gemini E2E verification.

## 18. Testing Results
- Backend offline suite: **`47 passed`** (0 failed, 0 skipped).
- Frontend `typecheck` / `lint` / `format:check` / `build`: **PASS** (0 warnings).
- Live HTTP startup (`uvicorn` port `8019`): **PASS** (`200 OK`, DB connected, 6 agents).
- Streamlit compatibility: **PASS**.
- Live Gemini E2E (`run_4413c8d2c0`): **PASS** (5/5 Gemini calls, `used_fallback=False`, transient `503` recovered).
- Demo Scenarios A/B/C: **PASS** (isolated temp SQLite DB).

## 19. Results and Discussion
The system reliably enforces governance boundaries even under live API spikes: transient `503`/disconnect errors recovered automatically, spoofed RAG citations are overwritten, `REJECT` cannot be overridden, `ROAS` stays `None` without verified revenue, and all UI views distinguish sample/forecast data from verified actuals.

## 20. Limitations
- **Simulated execution only:** No live ad account integration or real ad spend.
- **Sample business data:** CodeUp Academy and competitor baselines are illustrative placeholders pending external citations.
- **Embedding method:** Uses deterministic 256-dim local hashing embeddings (zero-network), not neural semantic embeddings.
- **Groq fallback:** Currently unconfigured in local `backend/.env` (verified via mocked tests only).
- **Gemini dependency:** Live generation requires internet access and a valid API key.
- **Conversion Rate denominator:** Uses post-click `landing_page_visitors` per the primary Day 1 Handoff specification rather than raw ad clicks.

## 21. Future Enhancements
- Configure live Groq fallback credentials.
- Ingest verified CSV/CRM outcomes for `REAL` KPI and ROAS tracking.
- Integrate verified public citation auditing for competitor analysis.
- Add automated copy regeneration loop after Brand Guard `REJECT`.

## 22. Conclusion
MarketMind AI fulfills the official project title by uniting six specialized GenAI agents, LangGraph orchestration, Gemini structured generation, ChromaDB RAG, deterministic brand governance, auditable human approval, simulated campaign execution, and honest analytics in one verified full-stack platform.

## 23. References
1. Google GenAI SDK (`google-genai`) & Gemini Developer API documentation.
2. LangGraph `StateGraph` documentation.
3. FastAPI & Pydantic v2 documentation.
4. ChromaDB persistent vector store documentation.
5. React 19, TypeScript, Vite, Tailwind CSS, and Recharts documentation.
6. Project primary specification: *Day 1 Marketing Team Handoff.pdf* (internal project artifact).
