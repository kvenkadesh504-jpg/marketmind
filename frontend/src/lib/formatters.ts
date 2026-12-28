export function formatInrCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: Number.isInteger(amount) ? 0 : 2,
  }).format(amount);
}

export function formatIndianNumber(value: number): string {
  return new Intl.NumberFormat('en-IN').format(value);
}

export function formatPercentage(value: number, fractionDigits = 2): string {
  return `${value.toFixed(fractionDigits)}%`;
}

function titleCaseEnum(value: string): string {
  return value
    .replaceAll('_', ' ')
    .toLowerCase()
    .replace(/^\w/, (c) => c.toUpperCase());
}

export function formatCampaignStatus(status: string): string {
  const mapped: Record<string, string> = {
    SIMULATED_COMPLETED: 'Simulation Completed',
    ACTIVE_SIMULATED: 'Simulation Active',
    PAUSED_PENDING: 'Paused — Awaiting Approval',
    PAUSED_REJECTED: 'Blocked — Rejected',
    PAUSED_REVISION: 'Paused — Revision Requested',
    NOT_STARTED: 'Not Started',
  };
  return mapped[status] ?? titleCaseEnum(status);
}

export function formatWorkflowStatus(status: string): string {
  const mapped: Record<string, string> = {
    COMPLETED: 'Completed',
    AWAITING_HUMAN_APPROVAL: 'Awaiting Approval',
    PAUSED_REJECTED: 'Blocked',
    FAILED: 'Failed',
    RUNNING: 'Running',
  };
  return mapped[status] ?? titleCaseEnum(status);
}

export function formatApprovalStatus(status: string): string {
  const mapped: Record<string, string> = {
    APPROVED: 'Approved',
    PENDING: 'Pending Review',
    REVISION_REQUESTED: 'Revision Requested',
    REJECTED: 'Rejected',
  };
  return mapped[status] ?? titleCaseEnum(status);
}

export function formatBrandGuardStatus(status: string): string {
  const mapped: Record<string, string> = {
    PASS: 'Passed',
    REVIEW: 'Needs Review',
    REJECT: 'Blocked',
    PENDING: 'Pending',
  };
  return mapped[status] ?? titleCaseEnum(status);
}
