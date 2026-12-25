# MarketMind AI — Viva Questions and Answers

**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

---

### 1. What problem does MarketMind AI solve?
Growing businesses often rely on disconnected tools for research, audience modeling, strategy, ad copywriting, compliance checks, and reporting. MarketMind AI unifies these steps into one governed, auditable multi-agent pipeline driven by a single campaign brief.

### 2. Why did you choose a multi-agent architecture instead of a single LLM prompt?
A single prompt mixes research, budgeting, copywriting, and analytics into one fragile call with no intermediate validation. Specialized agents enforce separation of concerns, typed Pydantic schemas per stage, targeted RAG retrieval, and deterministic safety gates between stages.

### 3. Why are there exactly six AI agents?
Each maps to a distinct marketing lifecycle stage: (1) Market Research, (2) Customer Intelligence, (3) Marketing Strategy, (4) Creative Content, (5) Campaign Execution (simulation), and (6) Analytics & Optimization.

### 4. Why are Brand Guard and Human Approval NOT counted as AI agents?
They are deterministic governance controls, not generative reasoning agents. Brand Guard runs regex/phrase/integrity checks, and Human Approval is a LangGraph conditional checkpoint enforcing human oversight.

### 5. How does LangGraph orchestrate the workflow?
LangGraph compiles a typed `StateGraph(MarketingWorkflowState)` with explicit node edges and a conditional edge (`route_after_human_approval`) after the Human Approval Checkpoint. Both initial runs and approval-resume runs share the same checkpoint logic.

### 6. How is shared state managed across agents?
Every node receives and updates keys on `MarketingWorkflowState` (`TypedDict`), including brief fields, agent outputs, `brand_guard_output`, `approval_status`, `review_reasons`, `review_override_acknowledged`, `execution_trace`, and `errors`.

### 7. What happens if an LLM provider returns malformed JSON or extra keys?
`LLMGateway._validate_output()` validates responses against strict Pydantic v2 models (`schema.model_validate`). Invalid output triggers fallback to Groq (if configured) or a sanitized `LLMGatewayError` recorded as `FAILED`.

### 8. Why did you refactor `dict[str, object]` fields into Pydantic submodels?
The Gemini Developer API rejects JSON schemas containing `additionalProperties`. Replacing untyped dicts with `RetrievedSourceItem` and `CalendarPhaseItem` eliminated `additionalProperties` across all five LLM-facing schemas.

### 9. How does transient retry work in `LLMGateway`?
`_is_transient_error()` retries only transient errors (`timeout`, `rate_limit`, HTTP `500`/`502`/`503`/`504`, SSL EOF, connection reset/aborted, server disconnection, `remoteprotocolerror`) using capped exponential backoff with jitter. Non-transient errors (`400`/`401`/`403`/`404`) fail fast.

### 10. How is the optional Groq fallback configured and tested?
`LLMGateway` falls back to Groq's OpenAI-compatible chat completions endpoint if Gemini fails and `GROQ_API_KEY` is set. Locally `GROQ_API_KEY` is unconfigured, so fallback is verified through mocked provider tests in `test_llm_gateway.py`.

### 11. What is the role of ChromaDB RAG in MarketMind AI?
It stores chunked brand guidelines (`Day 1 Marketing Team Handoff.pdf`) locally so Customer Intelligence, Marketing Strategy, and Creative Content agents receive grounded brand voice, approved claims, approved CTAs, prohibited claims, and campaign restrictions.

### 12. Are your embeddings semantic neural embeddings?
No. To guarantee zero-network offline reproducibility and low resource overhead, `DeterministicHashEmbeddingFunction` computes 256-dimensional deterministic hash vectors. It supports repeatable lexical/token similarity matching, not deep semantic embeddings.

### 13. Can an LLM spoof RAG citations?
No. `customer_agent.py`, `strategy_agent.py`, and `content_agent.py` unconditionally overwrite `output_dict["retrieved_sources"]` with the authoritative server-side `retrieval.results`.

### 14. Can high RAG similarity automatically approve a prohibited claim?
No. Brand Guard runs deterministic prohibited-pattern and brief-restriction checks before checking approved claim keywords. Similarity scores never approve prohibited or ungrounded claims.

### 15. What are the three Brand Guard outcomes?
- **`PASS`:** All checks clean; proceeds to Human Approval.
- **`REVIEW`:** Assumption/unapproved CTA/empty variants/A/B integrity violation; requires explicit human approval with audit acknowledgement.
- **`REJECT`:** Prohibited claim matched; hard non-overridable block.

### 16. Why is Brand Guard `REJECT` non-overridable by Human Approval?
To enforce non-negotiable legal/ethical compliance (no guaranteed jobs, salaries, fake certifications, invented discounts, or ratings). Even an `APPROVED` call keeps `workflow_status="AWAITING_HUMAN_APPROVAL"`, `campaign_status="PAUSED_REJECTED"`, and skips execution and analytics.

### 17. How are `REVIEW` overrides audited?
`_human_approval_node()` persists `review_override_acknowledged=True`, `review_reasons`, `approval_feedback_note`, and a dedicated `Human Approval Review Acknowledged` entry in `execution_trace` on both initial and resumed runs, reflected in `final_report` and SQLite.

### 18. Why does Campaign Execution run in simulation mode?
This is an academic and demonstration platform; connecting to live ad accounts or spending real money introduces financial and compliance risk. All simulated rows are explicitly tagged `data_status="SIMULATED"`.

### 19. What privacy and consent rules are enforced?
No real customer PII is used. Sign-up form governance rules enforce `email_consent_default=False`, `email_requires_consent=True`, and one registration per unique email address.

### 20. How are KPIs calculated and guarded against division by zero?
- `CTR = (clicks / impressions) * 100` (if `impressions > 0`, else `None`)
- `Conversion Rate = (registrations / landing_page_visitors) * 100` (if `landing_page_visitors > 0`, else `None`)
- `CPL = spend / registrations` (if `registrations > 0`, else `None`)
- `ROAS = attributed_revenue / spend` (only if positive verified revenue exists and `spend > 0`, else `None`)

### 21. Why does ROAS stay `None` in demo runs?
Because simulated rows carry `attributed_revenue=None`. Inventing revenue to display an artificial ROAS would violate honest analytics reporting.

### 22. How does A/B testing prevent false winners?
`evaluate_ab_test_result()` aggregates actual per-variant rows from `simulated_rows`, requires both A and B variants with `>= 30` conversions each, and requires `abs(rate_a - rate_b) >= 0.005` lift before declaring a leading variant.

### 23. How are Forecast (`SIMULATED`) and Verified Actual (`REAL`) metrics separated?
`separate_forecast_and_actual_rows()` partitions rows strictly by `data_status` before computing KPIs, and `/api/v1/workflows/{run_id}/analytics?data_status=SIMULATED|REAL` serves each view independently.

### 24. How are agent statuses persisted accurately in SQLite?
`save_workflow_run()` calls `_resolve_agent_status()` using the actual `execution_trace` entries rather than hardcoding `COMPLETED`, ensuring `FAILED`, `PAUSED_PENDING`, `PAUSED_REJECTED`, and `SKIPPED` reflect truth.

### 25. How are API keys protected?
Keys live solely in `backend/.env` (ignored via `.gitignore`), never enter React source/dist bundles (`FRONTEND_SECRET_HITS=0`), and are masked by `sanitize_secret_text()` in logs, errors, and workflow state.

### 26. Why is Streamlit still in the repository?
Streamlit was the Day 1 prototype UI. It is preserved as a thin compatibility adapter importing `backend/app/` directly while React + Vite serves as the primary enterprise interface.

### 27. What happens during a sustained Gemini API outage?
`LLMGateway` retries transient failures up to `LLM_MAX_RETRIES`, tries Groq if configured, and otherwise raises a sanitized `LLMGatewayError`. The workflow marks the failing agent `FAILED` in SQLite and skips downstream execution rather than fabricating success.

### 28. What are the main limitations and planned future enhancements?
Limitations: `GROQ_API_KEY` is unconfigured locally; embeddings use deterministic local hashing instead of remote semantic embeddings; competitor baselines are sample placeholders; execution is simulated. Future enhancements: live Groq fallback, verified CSV/CRM actuals ingestion, real citation-backed competitor auditing, and automated copy regeneration after Brand Guard `REJECT`.
