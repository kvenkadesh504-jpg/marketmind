import type {
  AbTestComparisonResult,
  CampaignContent,
  CourseName,
  DataStatus,
  RegistrationRecord,
  SignUpFormData,
} from '@/types';

export const MINIMUM_AB_CONVERSIONS_PER_VARIANT = 30;

/**
 * M3 sign-up form default state:
 * - Email consent checkbox MUST be unticked (false) by default.
 * - Form clearly indicates it is a student project demo.
 */
export function createDefaultSignUpFormState(
  courseInterest: CourseName = 'Python',
  utmSource = 'direct',
): SignUpFormData {
  return {
    full_name: '',
    email: '',
    status: 'college_student',
    course_interest: courseInterest,
    city: '',
    email_consent: false,
    utm_source: utmSource,
    is_student_project_demo_acknowledged: false,
  };
}

/**
 * Normalizes email addresses and retains exactly one registration per unique email address.
 */
export function deduplicateRegistrationsByEmail(
  submissions: readonly RegistrationRecord[],
): readonly RegistrationRecord[] {
  const seenEmails = new Set<string>();
  const unique: RegistrationRecord[] = [];

  for (const entry of submissions) {
    const normalized = entry.email.trim().toLowerCase();
    if (!normalized || seenEmails.has(normalized)) {
      continue;
    }
    seenEmails.add(normalized);
    unique.push({
      ...entry,
      normalized_email: normalized,
    });
  }

  return unique;
}

/**
 * Verifies M2 rule: A/B testing changes one variable at a time (headline OR CTA)
 * with the same audience and offer.
 */
export function isValidSingleVariableAbPair(
  variantA: CampaignContent,
  variantB: CampaignContent,
): boolean {
  if (variantA.target_persona !== variantB.target_persona) {
    return false;
  }

  const copyChanged = variantA.sample_copy.trim() !== variantB.sample_copy.trim();
  const ctaChanged = variantA.cta.trim() !== variantB.cta.trim();

  return (copyChanged && !ctaChanged) || (!copyChanged && ctaChanged);
}

/**
 * Never declare an A/B test winner without sufficient data.
 */
export function evaluateAbTestWinner(params: {
  pairId: string;
  changedVariable: 'headline' | 'cta';
  variantA: string;
  variantB: string;
  conversionsA: number;
  conversionsB: number;
  visitorsA: number;
  visitorsB: number;
  dataStatus: DataStatus;
  minConversionsPerVariant?: number;
}): AbTestComparisonResult {
  const threshold = params.minConversionsPerVariant ?? MINIMUM_AB_CONVERSIONS_PER_VARIANT;
  const hasSufficientData =
    params.conversionsA >= threshold &&
    params.conversionsB >= threshold &&
    params.visitorsA > 0 &&
    params.visitorsB > 0;

  if (!hasSufficientData) {
    return {
      pair_id: params.pairId,
      changed_variable: params.changedVariable,
      variant_a: params.variantA,
      variant_b: params.variantB,
      conversions_a: params.conversionsA,
      conversions_b: params.conversionsB,
      visitors_a: params.visitorsA,
      visitors_b: params.visitorsB,
      has_sufficient_data: false,
      winner: null,
      data_status: params.dataStatus,
      note: `Insufficient data to declare a winner (minimum ${threshold} conversions per variant required).`,
    };
  }

  const rateA = params.conversionsA / params.visitorsA;
  const rateB = params.conversionsB / params.visitorsB;

  if (Math.abs(rateA - rateB) < 0.005) {
    return {
      pair_id: params.pairId,
      changed_variable: params.changedVariable,
      variant_a: params.variantA,
      variant_b: params.variantB,
      conversions_a: params.conversionsA,
      conversions_b: params.conversionsB,
      visitors_a: params.visitorsA,
      visitors_b: params.visitorsB,
      has_sufficient_data: true,
      winner: null,
      data_status: params.dataStatus,
      note: 'Difference between variants is below decision threshold; continue testing.',
    };
  }

  return {
    pair_id: params.pairId,
    changed_variable: params.changedVariable,
    variant_a: params.variantA,
    variant_b: params.variantB,
    conversions_a: params.conversionsA,
    conversions_b: params.conversionsB,
    visitors_a: params.visitorsA,
    visitors_b: params.visitorsB,
    has_sufficient_data: true,
    winner: rateA > rateB ? params.variantA : params.variantB,
    data_status: params.dataStatus,
    note: 'Sufficient sample threshold reached on single-variable test.',
  };
}
