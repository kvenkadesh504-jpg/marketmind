# MarketMind AI

Enterprise Multi-Agent Generative AI Marketing Intelligence Platform.

## Business Context (Demo Assumptions)

Primary business requirements follow **Day 1 Marketing Team Handoff.pdf**:

- **Demo Business:** CodeUp Academy (fictional demo business), Coimbatore, Tamil Nadu
- **Courses:** Python, Java, Web Development
- **Objective:** 200 completed registrations for a free introductory session in 30 days on a proposed ₹10,000 budget
- **Guardrails:** Strictly separate `REAL` and `SIMULATED` data; count one registration per email; email consent unchecked by default; no unsupported job, salary, placement, or certification claims; calculate ROAS only when verified revenue data exists.

## Six AI Agent Architecture

1. **Market Research Agent** — Competitive landscape (GUVI, Scaler, Great Learning) & cited market intelligence.
2. **Customer Intelligence Agent** — Persona validation (College student, Fresh graduate, Coding beginner) & buyer barriers.
3. **Marketing Strategy Agent** — Channel split, ₹10,000 budget allocation, 30-day calendar & feasibility assessment.
4. **Creative Content Agent** — Brand-aligned copy, single-variable A/B variants & Brand Guard checks (`PASS` / `REVIEW` / `REJECT`).
5. **Campaign Execution Agent** — Consented registration intake, UTM attribution & launch pacing.
6. **Analytics & Optimization Agent** — KPI formulas (`CTR`, `Conversion Rate`, `CPL`, `ROAS`) with numerator, denominator, formula & reporting period.

Planned backend stack: Python, FastAPI, LangGraph, Gemini API, PostgreSQL, Redis, and Pandas (not implemented in Step 2).

## Frontend Stack

- **React 19** + **TypeScript** (strict mode)
- **Vite 8**
- **Tailwind CSS v4**
- **React Router DOM**
- **Lucide React**
- **Recharts**

## Local Development (Windows)

If PowerShell script execution is restricted (`ExecutionPolicy: Restricted`), invoke npm via `npm.cmd`:

```powershell
npm.cmd install
npm.cmd run dev
```

### Available Scripts

| Command                    | Purpose                                            |
| :------------------------- | :------------------------------------------------- |
| `npm.cmd run dev`          | Start Vite development server                      |
| `npm.cmd run build`        | Type-check and build production bundle             |
| `npm.cmd run typecheck`    | Run TypeScript compiler checks (`tsc -b --noEmit`) |
| `npm.cmd run lint`         | Run ESLint across the repository                   |
| `npm.cmd run format:check` | Verify formatting with Prettier                    |
