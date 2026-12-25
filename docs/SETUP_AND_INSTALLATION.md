# MarketMind AI — Setup and Installation Guide

**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

## 1. Prerequisites
- **OS:** Windows 10/11 (PowerShell 5.1+); portable to Linux/macOS.
- **Python:** 3.12+
- **Node.js:** 20+ (LTS recommended) with `npm`
- **Git**

## 2. Backend Setup (`backend/`)
```powershell
cd "D:\project\MarketMind AI\backend"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```
Edit `backend/.env` locally (never commit it):
- Set `LLM_MODE=live` and add your `GEMINI_API_KEY` (with `GEMINI_MODEL=gemini-3.5-flash-lite`) for live Gemini calls.
- Optional: set `GROQ_API_KEY` to enable automatic fallback.
- For zero-network deterministic demos, set `LLM_MODE=offline` and `RAG_MODE=offline`.

## 3. Frontend Setup (`frontend/`)
On Windows PowerShell with `Restricted` execution policy, always use `npm.cmd` and `npx.cmd`:
```powershell
cd "D:\project\MarketMind AI\frontend"
npm.cmd ci
```

## 4. Optional Streamlit Setup (`streamlit_app/`)
```powershell
cd "D:\project\MarketMind AI\streamlit_app"
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
```

## 5. Running the Platform
```powershell
# Terminal 1 — FastAPI Backend (http://127.0.0.1:8000)
cd "D:\project\MarketMind AI\backend"
.\.venv\Scripts\uvicorn.exe app.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — React + Vite Frontend (http://localhost:5173)
cd "D:\project\MarketMind AI\frontend"
npm.cmd run dev

# Terminal 3 (Optional) — Streamlit Companion UI (http://localhost:8501)
cd "D:\project\MarketMind AI\streamlit_app"
.\.venv\Scripts\streamlit.exe run app.py
```

## 6. Running Verification Suites
```powershell
# Backend tests (offline mode)
cd "D:\project\MarketMind AI\backend"
$env:LLM_MODE = "offline"
.\.venv\Scripts\python.exe -m pytest -v

# Frontend checks
cd "D:\project\MarketMind AI\frontend"
npm.cmd run typecheck; npm.cmd run lint; npm.cmd run format:check; npm.cmd run build
```
