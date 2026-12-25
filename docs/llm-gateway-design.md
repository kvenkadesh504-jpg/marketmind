# MarketMind AI — Centralized LLM Gateway Design (Phase 2B)

## Purpose

Provide a single, centralized `LLMGateway` service (`backend/app/services/llm_gateway.py`) for all AI model invocations across MarketMind AI agents, with strict secret isolation, Pydantic schema validation, configurable timeouts, and deterministic offline parity.

## Provider Hierarchy & Fallback Flow

```text
Agent Request (schema, system_instruction, prompt, offline_builder)
   │
   ├── LLM_MODE=offline (default)
   │      └─► Run deterministic offline_builder() → Validate Pydantic schema → Return
   │
   └── LLM_MODE=live
          │
          ▼
     [1] Gemini Flash (Primary: google-genai, configurable GEMINI_MODEL)
          │  • Timeout: LLM_TIMEOUT_SECONDS (default 15.0s)
          │  • Retries: up to LLM_MAX_RETRIES on transient error
          │  • Output validated strictly against target Pydantic schema
          │
          ├── Success ──► Return validated model (provider="gemini")
          │
          ▼ On missing key / timeout / 429 rate-limit / 5xx / invalid JSON or schema
     [2] Groq (Backup Fallback: HTTPS /chat/completions, configurable GROQ_MODEL)
          │  • Timeout: LLM_TIMEOUT_SECONDS (default 15.0s)
          │  • Output validated strictly against target Pydantic schema
          │
          ├── Success ──► Return validated model (provider="groq", used_fallback=True)
          │
          ▼ On failure
     [3] Raise sanitized LLMGatewayError (no API keys or auth headers in message)
```

## Security & Privacy Rules

- **Backend-Only Credentials:** `GEMINI_API_KEY` and `GROQ_API_KEY` are read solely from backend environment variables (`os.getenv`) inside `LLMGateway`; `Settings` exposes only boolean flags (`has_gemini_key`, `has_groq_key`).
- **Sanitized Errors & Logs:** `_sanitize_text()` strips Bearer tokens, known key prefixes (`AIza...`, `gsk_...`), and active secret values before logging or raising `LLMGatewayError`.
- **Supervisor Guard:** `execute_node_safely` sanitizes exception text before persisting `errors` in `MarketingWorkflowState` or SQLite.

## Preserved Guardrails

- **Six Agents Only:** Agents 1–4 call `LLMGateway.generate_structured(...)`; Agent 6 may enhance advisory narrative in `live` mode while all KPI math, `ROAS = None` without verified revenue, A/B minimum sample (`30`), `SIMULATED` vs `REAL` separation, M3 consent rules, Brand Guard, and Human Approval remain strictly deterministic.
