# MarketMind AI — Project Overview

## 1. Purpose
**Official Academic Project Title:** *Multi-Agent GenAI Framework for Autonomous Marketing Strategy, Campaign Execution & Performance Analytics*

**Application Name:** **MarketMind AI**

MarketMind AI is a multi-agent Generative AI Marketing Intelligence Platform that takes one structured business campaign brief and orchestrates **six specialized AI agents** through a governed LangGraph workflow to research the market, model target personas, design channel strategy, draft brand-aligned creative variants, simulate campaign execution, and synthesize KPI analytics & optimization feedback.

## 2. Problem Statement
Small and mid-sized educational businesses often lack coordinated marketing teams capable of running structured market research, persona modeling, A/B-tested copywriting, brand compliance review, budget feasibility analysis, and KPI reporting from a single brief. Manual workflows also risk unverified claims (job/salary guarantees), premature A/B winners, and blurred lines between forecasts and verified actual outcomes.

## 3. Proposed Solution
MarketMind AI combines:
- A **deterministic LangGraph orchestration pipeline** connecting six specialized agents over a shared typed state (`MarketingWorkflowState`).
- **Deterministic Brand Guard validation** (not an AI agent) enforcing approved claims, approved CTAs, prohibited-claim blocking, and single-variable A/B integrity.
- A **Human Approval checkpoint** (not an AI agent) gating simulated execution and recording auditable override acknowledgements for `REVIEW` items while keeping `REJECT` non-overridable.
- **ChromaDB RAG brand knowledge store** with authoritative server-side source provenance (`Day 1 Marketing Team Handoff.pdf`).
- **Centralized `LLMGateway`** routing structured Pydantic outputs through **Gemini Flash** (primary) with optional **Groq** fallback and deterministic `LLM_MODE=offline` mode.
- **Strict Forecast vs. Verified Actual KPI separation** (`SIMULATED` vs. `REAL`).

## 4. Demo Business Profile
- **Business:** CodeUp Academy (fictional demo business)
- **Location:** Coimbatore, Tamil Nadu
- **Courses:** Python, Java, Web Development
- **Offer:** Free introductory session
- **Target:** 200 completed registrations in 30 days on a proposed ₹10,000 budget
- **Data disclaimer:** All demo briefs, competitor baselines, and simulated campaign rows are labeled `Sample Business Profile` or `Forecast / Estimated Results` — never real client results.

## 5. Technology Stack
- **Backend:** Python 3.12, FastAPI, LangGraph, Pydantic v2, Google GenAI SDK (`gemini-3.5-flash-lite`), optional Groq REST fallback, ChromaDB (persistent local vector store with deterministic 256-dim hash embeddings), SQLite (WAL mode).
- **Frontend:** React 19, TypeScript 5.9, Vite 8, Tailwind CSS v4, React Router DOM 7, Lucide React, Recharts 3.
- **Companion UI:** Streamlit app (`streamlit_app/`) preserved as a thin adapter over `backend/app`.
