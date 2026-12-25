import type { KpiDefinition } from '@/types';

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
