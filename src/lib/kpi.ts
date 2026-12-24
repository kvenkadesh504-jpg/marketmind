import type {
  CampaignPerformanceMetric,
  ComputedKpiMetric,
  DataStatus,
  KpiDefinition,
} from '@/types';
import { formatIndianNumber, formatInrCurrency, formatPercentage } from './formatters';

export const CODEUP_KPI_DEFINITIONS: readonly KpiDefinition[] = [
  {
    id: 'registrations',
    label: 'Registrations',
    formula: 'Completed forms, one per email',
    demo_target_label: '200 in 30 days',
    demo_target_value: 200,
    unit: 'count',
    notes:
      'Count one registration per unique email address. Do not mix enquiries or paid enrolments.',
  },
  {
    id: 'ctr',
    label: 'CTR',
    formula: 'Ad clicks ÷ impressions × 100',
    demo_target_label: '3%',
    demo_target_value: 3,
    unit: 'percentage',
    notes: 'Click-through rate across active campaign impressions.',
  },
  {
    id: 'conversion_rate',
    label: 'Conversion Rate',
    formula: 'Registrations ÷ landing-page visitors × 100',
    demo_target_label: '5%',
    demo_target_value: 5,
    unit: 'percentage',
    notes: 'Landing-page visitors converted into completed free introductory session sign-ups.',
  },
  {
    id: 'cost_per_registration',
    label: 'Cost per Registration (CPL)',
    formula: 'Campaign spend ÷ registrations',
    demo_target_label: '₹50',
    demo_target_value: 50,
    unit: 'currency_inr',
    notes: 'Lead = registration for this campaign. Requires ₹10,000 total proposed budget.',
  },
  {
    id: 'roas',
    label: 'ROAS',
    formula: 'Attributed revenue ÷ ad spend',
    demo_target_label: 'Not set until revenue data exists',
    demo_target_value: null,
    unit: 'ratio',
    notes: 'Calculated only when verified attributed revenue data exists.',
  },
] as const;

export function calculateCtr(clicks: number, impressions: number): number | null {
  if (impressions <= 0) return null;
  return (clicks / impressions) * 100;
}

export function calculateConversionRate(
  registrations: number,
  landingPageVisitors: number,
): number | null {
  if (landingPageVisitors <= 0) return null;
  return (registrations / landingPageVisitors) * 100;
}

export function calculateCostPerRegistration(spend: number, registrations: number): number | null {
  if (registrations <= 0) return null;
  return spend / registrations;
}

/**
 * ROAS must only be calculated when attributed revenue data actually exists (> 0) and spend > 0.
 */
export function calculateRoas(attributedRevenue: number | null, spend: number): number | null {
  if (attributedRevenue === null || attributedRevenue <= 0 || spend <= 0) {
    return null;
  }
  return attributedRevenue / spend;
}

/**
 * Computes all five official PDF KPIs strictly for a single data_status ('SIMULATED' or 'REAL')
 * so simulated and real campaign results are never combined.
 */
export function computeKpiMetrics(
  metrics: readonly CampaignPerformanceMetric[],
  dataStatus: DataStatus,
  reportingPeriod: string,
): readonly ComputedKpiMetric[] {
  const scoped = metrics.filter((row) => row.data_status === dataStatus);

  const totals = scoped.reduce(
    (acc, row) => ({
      impressions: acc.impressions + row.impressions,
      clicks: acc.clicks + row.clicks,
      landing_page_visitors: acc.landing_page_visitors + row.landing_page_visitors,
      registrations: acc.registrations + row.registrations,
      spend: acc.spend + row.spend,
      attributed_revenue:
        row.attributed_revenue !== null && row.attributed_revenue > 0
          ? (acc.attributed_revenue ?? 0) + row.attributed_revenue
          : acc.attributed_revenue,
    }),
    {
      impressions: 0,
      clicks: 0,
      landing_page_visitors: 0,
      registrations: 0,
      spend: 0,
      attributed_revenue: null as number | null,
    },
  );

  const ctr = calculateCtr(totals.clicks, totals.impressions);
  const cvr = calculateConversionRate(totals.registrations, totals.landing_page_visitors);
  const cpl = calculateCostPerRegistration(totals.spend, totals.registrations);
  const roas = calculateRoas(totals.attributed_revenue, totals.spend);

  return [
    {
      id: 'registrations',
      label: 'Registrations',
      value: totals.registrations,
      formatted_value: formatIndianNumber(totals.registrations),
      numerator: totals.registrations,
      denominator: null,
      formula: 'Completed forms, one per email',
      reporting_period: reportingPeriod,
      data_status: dataStatus,
    },
    {
      id: 'ctr',
      label: 'CTR',
      value: ctr,
      formatted_value: ctr !== null ? formatPercentage(ctr) : '—',
      numerator: totals.clicks,
      denominator: totals.impressions,
      formula: 'Ad clicks ÷ impressions × 100',
      reporting_period: reportingPeriod,
      data_status: dataStatus,
    },
    {
      id: 'conversion_rate',
      label: 'Conversion Rate',
      value: cvr,
      formatted_value: cvr !== null ? formatPercentage(cvr) : '—',
      numerator: totals.registrations,
      denominator: totals.landing_page_visitors,
      formula: 'Registrations ÷ landing-page visitors × 100',
      reporting_period: reportingPeriod,
      data_status: dataStatus,
    },
    {
      id: 'cost_per_registration',
      label: 'Cost per Registration (CPL)',
      value: cpl,
      formatted_value: cpl !== null ? formatInrCurrency(cpl) : '—',
      numerator: totals.spend,
      denominator: totals.registrations,
      formula: 'Campaign spend ÷ registrations',
      reporting_period: reportingPeriod,
      data_status: dataStatus,
    },
    {
      id: 'roas',
      label: 'ROAS',
      value: roas,
      formatted_value: roas !== null ? `${roas.toFixed(2)}x` : 'Not set',
      numerator: totals.attributed_revenue,
      denominator: totals.spend,
      formula: 'Attributed revenue ÷ ad spend',
      reporting_period: reportingPeriod,
      data_status: dataStatus,
      status_note: roas === null ? 'Not set until revenue data exists' : undefined,
    },
  ];
}
