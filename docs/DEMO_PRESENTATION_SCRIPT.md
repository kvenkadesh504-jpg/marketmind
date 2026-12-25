# MarketMind AI — 5–7 Minute Demo Presentation Script

## Opening (0:00 – 0:45)
- **On screen:** React Command Center (`http://localhost:5173`).
- **Say:** "This is **MarketMind AI**, a multi-agent Generative AI Marketing Intelligence Platform. Instead of using one unguarded prompt, it takes a single campaign brief—here our fictional demo business, **CodeUp Academy** in Coimbatore—and coordinates **six specialized AI agents** through **LangGraph**, protected by deterministic **Brand Guard** validation and a **Human Approval** checkpoint."

## Step 1 — Launch Campaign Brief (`PENDING`) (0:45 – 2:00)
- **On screen:** Command Center → Campaign Brief Form (30 days, ₹10,000 budget, 200 free intro session registrations, approval set to `PENDING`). Click **Run Workflow**.
- **Say:** "Notice the workflow executes agents 1 through 4—Market Research, Customer Intelligence, Marketing Strategy, and Creative Content—then runs Brand Guard. Because Human Approval is `PENDING`, agents 5 and 6 remain **paused/skipped**. No ads are launched and no emails are sent."

## Step 2 — Inspect Agents Workbench & Brand Guard (2:00 – 3:15)
- **On screen:** Navigate to **Agents Workbench**. Click through tabs 1–4.
- **Say:** "Every agent produces structured, typed output validated against Pydantic schemas for Gemini compatibility. Customer Intelligence, Strategy, and Content are grounded in our **ChromaDB RAG** brand guidelines—and the server always overwrites retrieved source metadata so the LLM cannot spoof citations. Under **Content & Guard**, our deterministic Brand Guard checks prohibited claims, approved CTAs, and single-variable A/B pair integrity."

## Step 3 — Human Approval & Audit Trail (3:15 – 4:15)
- **On screen:** Command Center → Human Approval section. Click **Approve** with a short note (e.g., `"M1 confirmed practical exercises"`).
- **Say:** "Once a human explicitly approves a `REVIEW` item, the platform records the decision, review reasons, feedback note, and `review_override_acknowledged=True` in both SQLite and the execution trace. Critically, if Brand Guard returns **`REJECT`**—for example, a guaranteed-job or salary claim—even an `APPROVED` decision **cannot override it**. Execution stays blocked at `PAUSED_REJECTED` and analytics remains `SKIPPED`."

## Step 4 — Analytics: Forecast vs. Actuals (4:15 – 5:30)
- **On screen:** Navigate to **Analytics**. Toggle between **Forecast (SIMULATED)** and **Verified Actuals (REAL)**.
- **Say:** "MarketMind AI strictly separates modeled forecasts from verified actuals. Here you see exact formulas—Registrations, CTR, Conversion Rate, and CPL—plus our A/B testing guardrail: a winner is never declared without at least 30 conversions per variant and meaningful lift. And **ROAS remains unavailable** until verified positive revenue exists. When we toggle to **Verified Actuals**, it honestly shows zero real rows."

## Step 5 — Report, History & Closing (5:30 – 6:30)
- **On screen:** Navigate to **Reports & History**. Show the Campaign Intelligence Report and SQLite persisted run list.
- **Say:** "Finally, every run is persisted in **SQLite** with accurate per-agent trace statuses and an executive **Campaign Intelligence Report**. All API keys stay strictly in `backend/.env` with zero secrets in the frontend bundle. Thank you—happy to take questions."
