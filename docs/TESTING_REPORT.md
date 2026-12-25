# MarketMind AI — Testing Report

## 1. Automated Backend Tests (`LLM_MODE=offline`)
- **Command:** `.\.venv\Scripts\python.exe -m pytest -v` (in `backend/`)
- **Result:** **`49 passed in 77.46s`** (zero failures, zero skipped, zero deleted tests)
- **Suites:**
  - `tests/test_api.py` (9 tests): health, CORS, default profile/6 agents, approved run, API approval blocking, resume/reblock, validation & 404.
  - `tests/test_brand_guard.py` (12 tests): `PASS`, empty variants `REVIEW`, paraphrased/custom `REJECT`, RAG non-override, A/B pair integrity, `REVIEW` audit persistence, initial/resume audit parity, non-overridable `REJECT` on initial & resume, authoritative RAG overwrite, per-variant A/B + `SIMULATED`/`REAL` isolation, `CPC`/zero-denominator KPI safety, and upstream agent context propagation.
  - `tests/test_llm_gateway.py` (10 tests): offline mode, Gemini primary success, timeout/429/invalid-output Groq fallback, secret redaction, sanitized workflow error, zero `additionalProperties` schema check, transient `503` backoff retry, non-transient `404` fail-fast.
  - `tests/test_rag.py` (7 tests): Chroma persistence, category retrieval & traceability, irrelevant empty results, missing docs, prohibited non-override, offline mode, context passing.
  - `tests/test_workflow.py` (11 tests): 6 agents importable, full approved workflow, approval blocking (`PENDING`/`REJECTED`/`REVISION_REQUESTED`), job-guarantee `REJECT`, A/B threshold suppression, forecast/actual separation, consent rules, SQLite trace status persistence, Streamlit import compatibility.

## 2. Frontend Checks (`frontend/`)
- `npm.cmd run typecheck` (`tsc -b --noEmit`): **PASS**
- `npm.cmd run lint` (`eslint .`): **PASS**
- `npm.cmd run format:check` (`prettier --check .`): **PASS**
- `npm.cmd run build` (`tsc -b && vite build`): **PASS** (`0` warnings; `index-Ca2mZ_AV.js` `316.69 kB`, `BudgetAndChannelCharts-BXWy9LjK.js` `436.03 kB`)

## 3. Streamlit Compatibility (`streamlit_app/`)
- Verified `_status_badge` mapping: `PAUSED_PENDING`, `PAUSED_REJECTED`, `AWAITING_HUMAN_APPROVAL` → `orange`; `COMPLETED` → `green`.

## 4. Live Gemini E2E Verification (`run_4413c8d2c0`)
- `LLM_MODE=live`, `GEMINI_MODEL=gemini-3.5-flash-lite`
- **Result:** `DAY3_LIVE_GEMINI_E2E=PASS` (5/5 Gemini calls, `used_fallback=False`, 1 transient `503` recovered automatically, `ROAS=None`, `actual_rows_count=0`).

## 5. Reproducible Demo Scenarios (`LLM_MODE=offline`)
- Scenario A (`PASS`): `SCENARIO_A=PASS` (`run_40397f7df6`)
- Scenario B (`REVIEW` w/ audit): `SCENARIO_B=PASS` (`run_aaad347b08`)
- Scenario C (`REJECT` non-overridable): `SCENARIO_C=PASS` (`run_34b1dc4933`)
