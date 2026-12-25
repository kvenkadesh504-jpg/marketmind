# MarketMind AI — Six-Agent Responsibilities

MarketMind AI enforces **exactly six specialized AI agents**.

| # | Agent | Module | Responsibility | RAG? | LLM? |
| --- | --- | --- | --- | --- | --- |
| 1 | **Market Research Agent** | `app/agents/research_agent.py` | Local EdTech demand scope, candidate search terms, validation questions, and baseline competitor profiles. | No | Yes (`ResearchOutput`) |
| 2 | **Customer Intelligence Agent** | `app/agents/customer_agent.py` | Learner personas (College student, Fresh graduate, Coding beginner), objections, and encouraging messaging guidelines. | Yes | Yes (`CustomerOutput`) |
| 3 | **Marketing Strategy Agent** | `app/agents/strategy_agent.py` | Channel budget split within `total_budget`, 4-phase campaign calendar, and feasibility risk check. | Yes | Yes (`StrategyOutput`) |
| 4 | **Creative Content Agent** | `app/agents/content_agent.py` | Brand-aligned ad variants and 3 single-variable A/B pairs using approved CTAs and tone. | Yes | Yes (`ContentOutput`) |
| 5 | **Campaign Execution Agent** | `app/agents/execution_agent.py` | Sign-up form governance rules (`email_consent_default=False`, deduplication per email) and simulated channel preview rows (`SIMULATED`). Never publishes live ads or sends emails. | No | No (deterministic simulator) |
| 6 | **Analytics & Optimization Agent** | `app/agents/analytics_optimizer_agent.py` | Deterministic KPI calculations (Registrations, CTR, CVR, CPL, ROAS=`None` without verified revenue), strict `SIMULATED`/`REAL` separation, per-variant A/B evaluation (`>= 30` conversions, `0.005` lift), and advisory narrative. | No | Yes (`_OptimizationNarrative`) |

## Non-Agent Governance Components
- **Brand Guard Validation** (`app/services/brand_guard.py`): Deterministic rule-based check returning `PASS`, `REVIEW`, or `REJECT`. Not an AI agent.
- **Human Approval Checkpoint** (`app/orchestration/graph.py`): LangGraph conditional checkpoint pausing execution until explicit approval (and never allowing override of `REJECT`). Not an AI agent.
