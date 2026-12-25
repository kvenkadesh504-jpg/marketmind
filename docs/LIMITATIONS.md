# MarketMind AI — Known Limitations

**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

## 1. Execution Boundaries
- **Simulation Mode Only:** Campaign Execution runs a deterministic local preview simulator (`data_status="SIMULATED"`). No live Meta, Google Ads, or email platform APIs are connected, no real ads are published, and no real money is spent.
- **No Real Customer PII:** All demo inputs and sign-up form rules use fictional assumptions only.

## 2. Data & Research Limitations
- **Sample Business Profile:** CodeUp Academy (Coimbatore, Tamil Nadu) and competitor baseline rows (`GUVI`, `Scaler`, `Great Learning`) are sample pre-audit placeholders marked `not publicly stated` until external citation checks are conducted.
- **No Verified Live Revenue:** Simulated rows carry `attributed_revenue=None`, so `ROAS` intentionally stays `None` (`Not set until revenue data exists`).
- **Conversion Rate Formula:** Uses post-click landing-page conversion (`Registrations ÷ landing_page_visitors × 100`) per the primary Day 1 Handoff specification rather than raw click-based conversion.

## 3. AI & RAG Limitations
- **Deterministic Hash Embeddings:** ChromaDB RAG uses `DeterministicHashEmbeddingFunction` (256-dim, zero network) for reproducible lexical/token matching rather than neural semantic embeddings. No neural semantic retrieval accuracy claim is made.
- **Optional Groq Fallback:** `GROQ_API_KEY` is currently not configured in the local `backend/.env`. Fallback behavior is verified through mocked provider tests in `tests/test_llm_gateway.py` rather than live Groq traffic.
- **Gemini Availability:** Live mode depends on external network reachability and API quota. Transient `503 UNAVAILABLE` / SSL EOF / disconnect spikes are retried with capped exponential backoff + jitter; sustained outages fail closed as `FAILED` in SQLite.

## 4. Operational Limitations
- **No User Authentication / RBAC:** Designed as a single-tenant local/company demo platform; multi-user login and role-based approval permissions are outside current scope.
- **Single Local SQLite Database:** Suitable for demonstrations and testing (`WAL` mode + `busy_timeout=5000`); production multi-instance deployment would migrate to PostgreSQL.
