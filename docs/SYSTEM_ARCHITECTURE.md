# MarketMind AI — System Architecture

## 1. High-Level Architecture
```
React + TypeScript + Vite (port 5173)   Streamlit Companion UI (port 8501)
                \                                   /
                 \  HTTP / REST (/api/v1)          /  Direct Python imports
                  v                               v
                     FastAPI Backend (port 8000)
                                |
                    LangGraph StateGraph Pipeline
  ------------------------------------------------------------------
  [1] Market Research Agent       -> research_output
  [2] Customer Intelligence Agent -> customer_output, personas  (RAG)
  [3] Marketing Strategy Agent    -> strategy_output            (RAG)
  [4] Creative Content Agent      -> content_output             (RAG)
  --- Brand Guard Validation (deterministic component, NOT an agent)
  --- Human Approval Checkpoint (workflow gate, NOT an agent)
  [5] Campaign Execution Agent    -> execution_output (SIMULATED)
  [6] Analytics & Optimization    -> analytics_output, feedback_to_strategy
  --- Final Marketing Report      -> final_report
  ------------------------------------------------------------------
         |                  |                     |
    LLMGateway        BrandKnowledgeStore     SQLite (WAL)
  Gemini -> Groq       ChromaDB / Offline    workflow_runs
  (or offline)         (hash embeddings)     agent_outputs
```

## 2. Core Design Principles
- **Exactly six AI agents:** No extra agents are created for Brand Guard, Human Approval, or Optimization.
- **Single source of truth:** Business logic, orchestration, RAG, persistence, and LLM calls live strictly inside `backend/app/`.
- **Strict governance:** Brand Guard `REJECT` is a hard block on both initial runs and approval-resume runs.
- **Offline reproducibility:** `LLM_MODE=offline` and `RAG_MODE=offline` run deterministically with zero external network calls.
- **Zero frontend secrets:** All API keys reside solely in `backend/.env` and are redacted in logs and error messages.
