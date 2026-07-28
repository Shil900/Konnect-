// Shared eligibility logic for affinity groups like Y-GEN ("under 33") or
// Blue/Pink Energy (gender-restricted) -- used both to gate self-service
// joining (see /api/groups/[id]/join) and to show a plain-language reason
// on the group page when someone doesn't qualify. An admin adding someone
// directly (see /api/groups/[id]/members) bypasses this on purpose --
// that's an explicit override, not a loophole.
//
// maxAge is exclusive ("below 33" -> maxAge: 33 means eligible while
// age < 33); minAge is inclusive ("35+" -> minAge: 35 means eligible
// while age >= 35).
export type GroupEligibilityCriteria = {
  minAge: number | null;
  maxAge: number | null;
  genderRestriction: string | null;
};

export type EligibilityUser = {
  dateOfBirth: Date | null;
  gender: string | null;
};

function ageFromDob(dob: Date): number {
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) age--;
  return age;
}

export function checkGroupEligibility(
  group: GroupEligibilityCriteria,
  user: EligibilityUser
): { eligible: boolean; reason: string | null } {
  if (group.genderRestriction && user.gender !== group.genderRestriction) {
    return { eligible: false, reason: `Open to ${group.genderRestriction} employees only.` };
  }
  if (group.minAge != null || group.maxAge != null) {
    if (!user.dateOfBirth) {
      return { eligible: false, reason: "Your date of birth isn't on file -- ask an admin to add you." };
    }
    const age = ageFromDob(user.dateOfBirth);
    if (group.maxAge != null && age >= group.maxAge) {
      return { eligible: false, reason: `Open to employees under ${group.maxAge}.` };
    }
    if (group.minAge != null && age < group.minAge) {
      return { eligible: false, reason: `Open to employees aged ${group.minAge}+.` };
    }
  }
  return { eligible: true, reason: null };
}

export function eligibilityLabel(group: GroupEligibilityCriteria): string | null {
  if (group.genderRestriction) return `For ${group.genderRestriction} employees`;
  if (group.minAge != null && group.maxAge != null) return `For employees aged ${group.minAge}-${group.maxAge - 1}`;
  if (group.maxAge != null) return `For employees under ${group.maxAge}`;
  if (group.minAge != null) return `For employees aged ${group.minAge}+`;
  return null;
}
