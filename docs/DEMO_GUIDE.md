# MarketMind AI — Demo Guide

## 1. Prerequisites
- Python 3.12 with `backend/.venv` and `streamlit_app/.venv` installed.
- Node.js with `frontend/node_modules` installed.
- Optional: `GEMINI_API_KEY` set in `backend/.env` with `LLM_MODE=live` and `GEMINI_MODEL=gemini-3.5-flash-lite` (or set `LLM_MODE=offline` for zero-network deterministic demo).

## 2. Startup Commands
**Backend (FastAPI):**
```powershell
cd "D:\project\MarketMind AI\backend"
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000
```
**Frontend (React + Vite):**
```powershell
cd "D:\project\MarketMind AI\frontend"
npm.cmd run dev
```
**Optional Streamlit Companion UI:**
```powershell
cd "D:\project\MarketMind AI\streamlit_app"
.\.venv\Scripts\streamlit.exe run app.py
```

## 3. Three Verified Demo Scenarios
1. **Scenario A — Approved Campaign (`PASS` → `PENDING` → `APPROVED`):**
   - Verified in isolated DB (`run_40397f7df6`, `SCENARIO_A=PASS`).
   - Run the default CodeUp Academy brief with `PENDING`, inspect paused execution/analytics, then approve to run simulation, KPIs, and final report.
2. **Scenario B — Review Campaign (`REVIEW` → `PENDING` → `APPROVED` with Audit):**
   - Verified in isolated DB (`run_aaad347b08`, `SCENARIO_B=PASS`).
   - Copy containing `"guided practical exercises"` triggers Brand Guard `REVIEW`, pauses on `PENDING`, and records `review_override_acknowledged=True` + `Human Approval Review Acknowledged` trace entry upon explicit `APPROVED`.
3. **Scenario C — Rejected Campaign (`REJECT` Non-Overridable):**
   - Verified in isolated DB (`run_34b1dc4933`, `SCENARIO_C=PASS`).
   - Copy containing `"100% Guaranteed Job"` / `"average salary 12 LPA"` triggers `REJECT`. Even if Human Approval is `APPROVED`, `workflow_status` stays `AWAITING_HUMAN_APPROVAL`, `campaign_status` stays `PAUSED_REJECTED`, execution remains blocked, and analytics stays `SKIPPED`.
