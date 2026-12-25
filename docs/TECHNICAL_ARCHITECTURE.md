# MarketMind AI — Technical Architecture

## 1. Repository Structure
```
MarketMind AI/
├── backend/
│   ├── app/
│   │   ├── agents/           # Six specialized agent modules
│   │   ├── api/v1/           # health, business, workflows, router
│   │   ├── config/           # Pydantic Settings (env-backed)
│   │   ├── data/             # CodeUp Academy demo fixtures
│   │   ├── database/         # SQLite WAL persistence + schema.sql
│   │   ├── models/           # Typed Pydantic v2 request/response/LLM schemas
│   │   ├── orchestration/    # LangGraph state, supervisor, graph
│   │   ├── rag/              # ChromaDB store, chunker, hash embeddings
│   │   ├── services/         # brand_guard, llm_gateway, report_service
│   │   ├── simulator/        # Deterministic campaign preview simulator
│   │   └── main.py           # FastAPI app with CORS allowlist
│   └── tests/                # 47 pytest tests (API, Brand Guard, LLM, RAG, Workflow)
├── frontend/
│   └── src/
│       ├── app/              # App, routes (lazy loaded), WorkflowContext
│       ├── components/       # UI primitives, layout shell, Recharts tooltip
│       ├── features/         # Command Center, Agents Workbench, Analytics, Reports
│       ├── services/api/     # Typed HTTP client & endpoint helpers
│       └── types/            # TypeScript API and UI contracts
├── streamlit_app/            # Preserved thin Streamlit UI adapter
└── docs/                     # Architecture, API, demo, governance, testing docs
```

## 2. Typed LLM Schema Compatibility
Gemini Developer API rejects JSON schemas containing `additionalProperties`. All LLM-facing Pydantic models (`ResearchOutput`, `CustomerOutput`, `StrategyOutput`, `ContentOutput`, `_OptimizationNarrative`) use typed submodels (`RetrievedSourceItem`, `CalendarPhaseItem`) rather than `dict[str, object]` / `dict[str, str]`. This is guarded by `test_agent_schemas_have_no_additional_properties_for_gemini()`.

## 3. Centralized LLMGateway (`backend/app/services/llm_gateway.py`)
- Primary provider: Gemini (`GEMINI_MODEL`, default configured as `gemini-3.5-flash-lite` in `backend/.env`).
- Optional fallback: Groq (`GROQ_CHAT_COMPLETIONS_URL`).
- Transient-only retry classification (`timeout`, `rate_limit`, `http_500/502/503/504`, SSL EOF, connection reset/aborted, `server disconnected`, `remoteprotocolerror`) with capped exponential backoff + jitter.
- Non-transient errors (`http_400/401/403/404`) fail fast without retrying primary before fallback.
- Secret redaction via `sanitize_secret_text()`.

## 4. ChromaDB Brand Knowledge RAG (`backend/app/rag/`)
- Uses `DeterministicHashEmbeddingFunction` (256-dim, zero network calls) for reproducible local vector search.
- Supports `RAG_MODE=chroma` (persistent ChromaDB) and `RAG_MODE=offline` (in-memory deterministic scoring).
- Authoritative server-side `retrieval.results` always overwrite `retrieved_sources` on agent outputs.
