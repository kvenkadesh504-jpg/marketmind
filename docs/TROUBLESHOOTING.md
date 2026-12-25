# MarketMind AI — Troubleshooting Guide

## 1. Port 8000 already in use (`WinError 10048`)
An older `uvicorn` process is still listening on port `8000`.
```powershell
Get-NetTCPConnection -LocalPort 8000 -State Listen -ErrorAction SilentlyContinue |
  ForEach-Object { Stop-Process -Id $_.OwningProcess -Force }
```

## 2. PowerShell blocks `npm` (`ExecutionPolicy Restricted`)
Always use `npm.cmd` and `npx.cmd` instead of `npm` or `npx` on Windows. Do not alter the system execution policy.

## 3. Gemini returns `503 UNAVAILABLE` or SSL EOF
Transient spikes happen on live Gemini calls. `LLMGateway` automatically retries transient errors with capped exponential backoff + jitter. If Gemini has a sustained outage and `GROQ_API_KEY` is not set, the workflow fails closed and records `FAILED` in SQLite. Switch to `LLM_MODE=offline` for zero-network demos.

## 4. Gemini returns `404` on model ID
Verify `GEMINI_MODEL` in `backend/.env` is set to a supported model supporting `generateContent` (currently verified: `gemini-3.5-flash-lite`).

## 5. `marketmind_demo.db` locked on Windows
Ensure no leftover Python process holds a SQLite handle. SQLite uses WAL mode with `busy_timeout = 5000`.

## 6. `streamlit` not found in root folder
Run Streamlit from `streamlit_app/` using its own virtual environment:
```powershell
cd "D:\project\MarketMind AI\streamlit_app"
.\.venv\Scripts\streamlit.exe run app.py
```
