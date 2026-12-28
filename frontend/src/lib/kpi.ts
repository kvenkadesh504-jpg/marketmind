import type { KpiDefinition } from '@/types';

export const DEFAULT_KPI_DEFINITIONS: readonly KpiDefinition[] = [
  {
    id: 'registrations',
    label: 'Conversions / Registrations',
    formula: 'Completed forms, one per unique email',
    demo_target_label: 'Set in brief',
    demo_target_value: null,
    unit: 'count',
    notes: 'Count one completed conversion per unique email address.',
  },
  {
    id: 'ctr',
    label: 'Click-Through Rate (CTR)',
    formula: 'Ad clicks ÷ impressions × 100',
    demo_target_label: 'Benchmark after run',
    demo_target_value: null,
    unit: 'percentage',
    notes: 'Click-through rate across active campaign impressions.',
  },
  {
    id: 'conversion_rate',
    label: 'Conversion Rate',
    formula: 'Conversions ÷ landing-page visitors × 100',
    demo_target_label: 'Benchmark after run',
    demo_target_value: null,
    unit: 'percentage',
    notes: 'Share of landing-page visitors who complete the primary conversion action.',
  },
  {
    id: 'cost_per_registration',
    label: 'Cost per Lead (CPL)',
    formula: 'Campaign spend ÷ conversions',
    demo_target_label: 'Derived from budget',
    demo_target_value: null,
    unit: 'currency_inr',
    notes: 'Estimated acquisition cost based on the proposed campaign budget.',
  },
  {
    id: 'roas',
    label: 'ROAS',
    formula: 'Attributed revenue ÷ ad spend',
    demo_target_label: 'Requires revenue data',
    demo_target_value: null,
    unit: 'ratio',
    notes: 'Calculated only when verified attributed revenue data exists.',
  },
] as const;
