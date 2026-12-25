# MarketMind AI — Project Flow Explanation

**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

## Step-by-Step Execution Flow

1. **User Input (React Command Center / Streamlit / REST API):**
   The user submits a `BusinessGoalInput` (e.g., CodeUp Academy, Coimbatore, 30 days, ₹10,000, 200 registrations) via `POST /api/v1/workflows/run`.
2. **State Initialization (`supervisor.create_initial_state`):**
   Creates a unique `run_id` and typed `MarketingWorkflowState` with default audit fields (`review_reasons=[]`, `review_override_acknowledged=False`).
3. **Agent 1 — Market Research (`research_agent.py`):**
   Generates category scope, search terms, validation questions, and baseline competitor profiles via `LLMGateway`.
4. **Agent 2 — Customer Intelligence (`customer_agent.py`):**
   Retrieves `brand_voice` and `prohibited_claims` chunks from `BrandKnowledgeStore`, calls `LLMGateway`, and overwrites `retrieved_sources` with authoritative server-side metadata.
5. **Agent 3 — Marketing Strategy (`strategy_agent.py`):**
   Retrieves `campaign_restrictions`, `approved_claims`, and `brand_voice` chunks; produces channel split, 4-phase calendar, and feasibility risk check; overwrites `retrieved_sources`.
6. **Agent 4 — Creative Content (`content_agent.py`):**
   Retrieves `approved_claims`, `prohibited_claims`, `brand_voice`, and `approved_ctas`; drafts 3 single-variable A/B pairs; overwrites `retrieved_sources`.
7. **Brand Guard Validation (`brand_guard.py` — Deterministic, NOT an agent):**
   Evaluates every variant against prohibited patterns, dynamic `prohibited_claims`, approved CTAs, empty-variant fail-closed check, and single-variable A/B pair integrity. Returns `PASS`, `REVIEW`, or `REJECT`.
8. **Human Approval Checkpoint (`_human_approval_node` — Gate, NOT an agent):**
   - If `REJECT`: forces `workflow_status="AWAITING_HUMAN_APPROVAL"`, `campaign_status="PAUSED_REJECTED"`, clears execution/analytics outputs, appends `Human Approval Override Blocked` trace entry (if approval was `APPROVED`).
   - If `REVIEW` + `APPROVED`: sets `review_override_acknowledged=True`, appends `Human Approval Review Acknowledged` trace entry, and allows simulation.
   - If `PASS` + `APPROVED`: sets `READY_FOR_SIMULATION`.
   - Otherwise (`PENDING`, `REJECTED`, `REVISION_REQUESTED`): pauses downstream execution.
9. **Conditional Routing (`route_after_human_approval`):**
   Routes to `campaign_execution` only when `errors` is empty, `brand_guard != "REJECT"`, AND `approval_status == "APPROVED"`; otherwise jumps to `final_report`.
10. **Agent 5 — Campaign Execution (`execution_agent.py`):**
    Runs deterministic simulation (`SIMULATED`) producing channel preview rows (`attributed_revenue=None`) and sign-up form governance rules (`email_consent_default=False`).
11. **Agent 6 — Analytics & Optimization (`analytics_optimizer_agent.py`):**
    Separates `SIMULATED` and `REAL` rows, computes KPIs (`ROAS=None` without verified revenue), aggregates per-variant A/B metrics (`>= 30` conversions, `>= 0.005` lift), and synthesizes advisory narrative + `feedback_to_strategy`.
12. **Final Report & SQLite Persistence (`report_service.py`, `db.py`):**
    Assembles `FinalMarketingReport` and persists both `workflow_runs` and trace-accurate `agent_outputs` rows to SQLite (WAL mode).
13. **Approval Resume (`resume_workflow_after_approval`):**
    Loads persisted state, updates `approval_status` and `approval_feedback_note`, and executes the downstream subgraph using the exact same checkpoint and routing rules.
