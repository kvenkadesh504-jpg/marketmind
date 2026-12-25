# MarketMind AI — Workflow Documentation

## 1. End-to-End Stage Order
1. **Business Goal Input** (`BusinessGoalInput`)
2. **Market Research Agent** (`research_output`)
3. **Customer Intelligence Agent** (`customer_output`, `personas`)
4. **Marketing Strategy Agent** (`strategy_output`)
5. **Creative Content Agent** (`content_output`)
6. **Brand Guard Validation** (`brand_guard_output`, `review_reasons`)
7. **Human Approval Checkpoint** (`approval_status`, `campaign_status`, audit trace events)
8. *(Conditional Gate)* — Proceeds only when `errors` is empty, `brand_guard_output.overall_status != "REJECT"`, AND `approval_status == "APPROVED"`:
   - **Campaign Execution Agent** (`execution_output`, `campaign_status = "SIMULATED_COMPLETED"`)
   - **Analytics & Optimization Agent** (`analytics_output`)
   - **Feedback to Strategy** (`feedback_to_strategy`)
9. **Final Marketing Report** (`final_report`)

## 2. Governance Matrix (Preserving Existing Contracts)
| Brand Guard | Human Approval | `workflow_status` | `campaign_status` | Exec / Analytics Run? |
| --- | --- | --- | --- | --- |
| `PASS` | `PENDING` | `AWAITING_HUMAN_APPROVAL` | `PAUSED_PENDING` | No |
| `PASS` | `REJECTED` / `REVISION_REQUESTED` | `AWAITING_HUMAN_APPROVAL` | `PAUSED_REJECTED` / `PAUSED_REVISION_REQUESTED` | No |
| `PASS` | `APPROVED` | `COMPLETED` | `SIMULATED_COMPLETED` | Yes |
| `REVIEW` | `PENDING` | `AWAITING_HUMAN_APPROVAL` | `PAUSED_PENDING` | No |
| `REVIEW` | `APPROVED` | `COMPLETED` | `SIMULATED_COMPLETED` | Yes (persists `review_override_acknowledged=True` & audit event) |
| **`REJECT`** | **Any (`PENDING` / `APPROVED` / etc.)** | **`AWAITING_HUMAN_APPROVAL`** | **`PAUSED_REJECTED`** | **No (non-overridable hard block)** |

## 3. Initial vs. Resume Parity
Both `run_marketing_workflow()` and `resume_workflow_after_approval()` execute `_human_approval_node()` and `route_after_human_approval()`. Identical audit trace entries (`Human Approval Review Acknowledged` or `Human Approval Override Blocked`) are emitted on both paths.
