# MarketMind AI — Security & Governance

## 1. Secret & API Key Management
- API keys (`GEMINI_API_KEY`, optional `GROQ_API_KEY`) live exclusively in `backend/.env`.
- `backend/.env` is ignored via `.gitignore` (`.gitignore:13:.env`) and untracked in Git.
- Zero secrets exist in React source files or `frontend/dist` production bundles (`FRONTEND_SECRET_HITS=0`).
- `sanitize_secret_text()` redacts known key values and token patterns (`AIza...`, `gsk_...`, `Bearer ...`) from logs, errors, and workflow state.

## 2. Brand Guard Governance (`backend/app/services/brand_guard.py`)
- **Deterministic component (not an AI agent).**
- Blocks prohibited claims (`REJECT`): job/placement/salary guarantees, assured/average salary, `CTC`/`LPA`, unverified certifications/accreditations, `official Google/Microsoft/Meta/AWS partner`, invented discounts (`50% off`, `flat discount`), unverified ratings (`4.9/5`, `rated #1`), unsupported superlatives, and false urgency.
- Checks user-provided `prohibited_claims`.
- Fails closed as `REVIEW` on empty `variants`.
- Enforces single-variable A/B pair integrity (incomplete pairs, mismatched `changed_variable`, or multi-variable changes → `REVIEW`).
- RAG similarity **never** overrides prohibited or ungrounded claims.

## 3. Human Approval Checkpoint
- `PENDING` / `REJECTED` / `REVISION_REQUESTED` always pause execution.
- `REVIEW + APPROVED` proceeds only with persisted `review_override_acknowledged=True`, `review_reasons`, `approval_feedback_note`, and `Human Approval Review Acknowledged` trace entry.
- **`REJECT` is non-overridable** on both initial execution and approval-resume paths.

## 4. Data Privacy & Honest Reporting
- No real customer PII is used in demo fixtures.
- Sign-up form rules enforce `email_consent_default=False`, `email_requires_consent=True`, and one registration per unique email.
- `SIMULATED` and `REAL` metrics are strictly partitioned; `ROAS` stays `None` without verified positive revenue.
- No real advertising spend or automated external emails occur.
