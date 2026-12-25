# MarketMind AI — Architecture Explanation

**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

## Layered Design
1. **Presentation Layer:**
   - **Primary UI:** React 19 + TypeScript 5.9 + Vite 8 + Tailwind CSS v4 + Recharts 3 (`frontend/`), communicating exclusively over REST (`/api/v1`). Routes are lazy-loaded for fast initial load (`index` bundle ~317 kB).
   - **Legacy Compatibility UI:** Streamlit app (`streamlit_app/`) importing `backend/app/` directly.
2. **API Layer (`backend/app/api/v1/`):**
   - Thin FastAPI routers (`health.py`, `business.py`, `workflows.py`) with Pydantic v2 validation, explicit CORS allowlist, and zero secret exposure.
3. **Orchestration Layer (`backend/app/orchestration/`):**
   - LangGraph `StateGraph` (`graph.py`) backed by typed `MarketingWorkflowState` (`state.py`) and supervisor helpers (`supervisor.py`).
4. **Agent & Governance Layer (`backend/app/agents/`, `backend/app/services/`):**
   - Exactly **6 specialized AI agents** for marketing lifecycle stages.
   - Deterministic **Brand Guard** validator and **Human Approval** checkpoint enforcing safety before simulated execution.
5. **AI & Knowledge Layer (`llm_gateway.py`, `backend/app/rag/`):**
   - Single centralized `LLMGateway` (Gemini primary `gemini-3.5-flash-lite`, optional Groq fallback, transient-only backoff retries, offline deterministic mode).
   - Local **ChromaDB** persistent vector store using deterministic 256-dim hash embeddings (`RAG_MODE=chroma|offline`) with authoritative server-side provenance.
6. **Persistence Layer (`backend/app/database/`):**
   - SQLite in WAL mode with `workflow_runs` and `agent_outputs` tables and foreign-key cascade integrity.
