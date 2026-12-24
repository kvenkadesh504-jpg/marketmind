import type { CourseName } from './business';

export type BrandGuardDecision = 'PASS' | 'REVIEW' | 'REJECT';
export type ClaimAccuracyStatus = 'PASS' | 'FLAG';
export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REVISION_REQUESTED' | 'REJECTED';
export type AbTestVariable = 'headline' | 'cta';

export interface HumanReviewScorecard {
  audience_fit: 1 | 2 | 3 | 4 | 5;
  clarity: 1 | 2 | 3 | 4 | 5;
  brand_tone: 1 | 2 | 3 | 4 | 5;
  cta_clarity: 1 | 2 | 3 | 4 | 5;
  claim_accuracy: ClaimAccuracyStatus;
}

export interface CampaignContent {
  id: string;
  ad_number: string;
  ad_variant: string;
  angle: string;
  sample_copy: string;
  cta: string;
  channel: string;
  target_persona: string;
  ab_group?: 'A' | 'B';
  ab_pair_id?: string;
  changed_variable?: AbTestVariable;
  brand_guard_decision: BrandGuardDecision;
  brand_guard_reasons: readonly string[];
  human_review_scorecard?: HumanReviewScorecard;
  is_human_written_demo: boolean;
}

export interface CampaignApproval {
  id: string;
  target_type: 'RESEARCH' | 'STRATEGY' | 'CONTENT' | 'EXECUTION_PLAN';
  target_id: string;
  target_title: string;
  status: ApprovalStatus;
  brand_guard_decision: BrandGuardDecision;
  flag_reasons: readonly string[];
  reviewer_role: 'M1' | 'M2' | 'M3' | 'M4';
  reviewed_at: string | null;
  feedback_note: string;
}

export type SignUpLearnerStatus = 'college_student' | 'fresh_graduate' | 'other';

export interface SignUpFormData {
  full_name: string;
  email: string;
  status: SignUpLearnerStatus;
  course_interest: CourseName;
  city: string;
  /** Must remain unchecked (false) by default per M3 consent rules. */
  email_consent: boolean;
  utm_source: string;
  is_student_project_demo_acknowledged: boolean;
}

export interface RegistrationRecord extends SignUpFormData {
  id: string;
  normalized_email: string;
  submitted_at: string;
  data_status: 'REAL' | 'SIMULATED';
}
