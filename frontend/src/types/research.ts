export interface CompetitorRecord {
  id: string;
  competitor_name: string;
  relevant_courses: string;
  target_audience: string;
  level_and_format: string;
  public_price_or_offer: string;
  content_themes: string;
  value_proposition: string;
  cta_or_signup_journey: string;
  source_url: string;
  date_checked: string;
  is_audit_complete: boolean;
}

export interface ResearchEvidence {
  claim: string;
  source_url: string;
  date_checked: string;
}

export interface ResearchReport {
  id: string;
  title: string;
  reporting_period: string;
  status: 'DRAFT' | 'PENDING_REVIEW' | 'VERIFIED';
  key_questions: readonly string[];
  search_terms: readonly string[];
  competitors: readonly CompetitorRecord[];
  evidence: readonly ResearchEvidence[];
  strongest_segment_id?: string;
  notes: string;
}
