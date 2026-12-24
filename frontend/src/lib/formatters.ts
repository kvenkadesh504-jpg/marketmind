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
