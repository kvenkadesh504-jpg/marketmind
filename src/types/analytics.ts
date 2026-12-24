import type { DataStatus } from './business';

export type KpiFormulaId =
  'registrations' | 'ctr' | 'conversion_rate' | 'cost_per_registration' | 'roas';

export interface KpiDefinition {
  id: KpiFormulaId;
  label: string;
  formula: string;
  demo_target_label: string;
  demo_target_value: number | null;
  unit: 'count' | 'percentage' | 'currency_inr' | 'ratio';
  notes: string;
}

export interface CampaignPerformanceMetric {
  id: string;
  channel: string;
  ad_variant: string;
  date: string;
  impressions: number;
  clicks: number;
  landing_page_visitors: number;
  leads: number;
  registrations: number;
  spend: number;
  attributed_revenue: number | null;
  data_status: DataStatus;
  reporting_period: string;
  is_demo_assumption: boolean;
}

export interface ComputedKpiMetric {
  id: KpiFormulaId;
  label: string;
  value: number | null;
  formatted_value: string;
  numerator: number | null;
  denominator: number | null;
  formula: string;
  reporting_period: string;
  data_status: DataStatus;
  status_note?: string;
}

export interface AbTestComparisonResult {
  pair_id: string;
  changed_variable: 'headline' | 'cta';
  variant_a: string;
  variant_b: string;
  conversions_a: number;
  conversions_b: number;
  visitors_a: number;
  visitors_b: number;
  has_sufficient_data: boolean;
  winner: string | null;
  data_status: DataStatus;
  note: string;
}
