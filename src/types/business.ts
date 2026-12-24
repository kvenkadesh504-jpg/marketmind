export type CourseName = 'Python' | 'Java' | 'Web Development';

export type DataStatus = 'SIMULATED' | 'REAL';

export interface BrandGuide {
  brand_tone: string;
  personality: readonly string[];
  voice_rules: readonly string[];
  approved_claims: readonly string[];
  prohibited_claims: readonly string[];
  approved_ctas: readonly string[];
  primary_cta: string;
  proposed_canva_palette: {
    navy: string;
    blue: string;
    off_white: string;
    amber: string;
  };
}

export interface BusinessProfile {
  id: string;
  business_name: string;
  industry: string;
  location: string;
  is_demo_assumption: boolean;
  demo_disclaimer: string;
  target_audience: string;
  campaign_goal: string;
  campaign_duration_days: number;
  total_budget: number;
  currency: 'INR';
  primary_conversion: string;
  secondary_conversion: string;
}

export interface ProductInformation {
  id: string;
  business_id: string;
  product_or_offer: string;
  courses: readonly CourseName[];
  session_price: number;
  is_free_intro_session: boolean;
  brand_guide: BrandGuide;
}

export interface CustomerPersona {
  id: string;
  persona: string;
  age_range: string;
  profile_and_need: string;
  barrier_or_motivation: string;
  message_direction: string;
  validation_status: 'HYPOTHESIS' | 'VALIDATED';
  is_demo_assumption: boolean;
}

/**
 * Canonical 26 shared fields defined in "Day 1 | Marketing Team Plan and Handoff" (Section 8).
 * Preserved verbatim in snake_case for direct alignment with the future FastAPI + LangGraph + PostgreSQL backend.
 */
export interface SharedCampaignSchema {
  business_name: string;
  industry: string;
  product_or_offer: string;
  location: string;
  target_audience: string;
  persona: string;
  campaign_goal: string;
  campaign_duration_days: number;
  total_budget: number;
  primary_conversion: string;
  secondary_conversion: string;
  brand_tone: string;
  approved_claims: readonly string[];
  prohibited_claims: readonly string[];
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
}
