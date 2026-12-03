// Pure, deterministic Opportunity Matcher (no LLM, no I/O).
import type {
  OpportunityDefinition,
  OpportunityMatchResult,
  ProofSkillStatus,
  StudentProfile,
} from "../../shared/types.js";
import {
  clampPercent,
  computeWeightedScore,
  normalizeText,
  parseHoursValue,
} from "./mathUtils.js";
import {
  aggregateVerifiedSkills,
  type SubmissionForReadiness,
} from "./readiness.js";

export type { OpportunityDefinition, OpportunityMatchResult };

export const MATCHING_WEIGHTS = {
  skillMatch: 0.4,
  evidenceQuality: 0.25,
  projectRelevance: 0.15,
  interestAlignment: 0.1,
  locationTimePreference: 0.1,
} as const;

export interface MatchOpportunitiesInput {
  student: StudentProfile;
  chosenCareerId: string;
  submissions: SubmissionForReadiness[];
  opportunities: OpportunityDefinition[];
  referenceDate?: Date;
}

const OPPORTUNITY_INTEREST_KEYWORDS: Record<string, string[]> = {
  "data-analyst": ["data", "technology", "problem-solving"],
  "product-analyst": ["data", "problem-solving"],
  "frontend-developer": ["technology", "problem-solving"],
};

function getDaysUntilDeadline(
  deadlineIso: string,
  referenceDate: Date
): number {
  const refDay = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );
  const parsed = new Date(`${deadlineIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 999;
  return Math.ceil((parsed.getTime() - refDay) / (1000 * 60 * 60 * 24));
}

function scoreSingleOpportunity(params: {
  opp: OpportunityDefinition;
  student: StudentProfile;
  chosenCareerId: string;
  acceptedSubmissions: SubmissionForReadiness[];
  verifiedSkillMap: Map<string, ProofSkillStatus>;
  claimedProfileSet: Set<string>;
  studentWeeklyHours: number;
  evidenceQuality: number;
  referenceDate: Date;
}): OpportunityMatchResult {
  const {
    opp,
    student,
    chosenCareerId,
    acceptedSubmissions,
    verifiedSkillMap,
    claimedProfileSet,
    studentWeeklyHours,
    evidenceQuality,
    referenceDate,
  } = params;

  const matchedSkills: string[] = [];
  const missingSkills: string[] = [];
  const claimedOnlySkills: string[] = [];

  for (const reqSkill of opp.requiredSkills) {
    const key = normalizeText(reqSkill);
    const verifiedStatus = verifiedSkillMap.get(key);
    if (
      verifiedStatus === "artifact-backed" ||
      verifiedStatus === "evidence-verified"
    ) {
      matchedSkills.push(reqSkill);
    } else {
      missingSkills.push(reqSkill);
      if (claimedProfileSet.has(key)) claimedOnlySkills.push(reqSkill);
    }
  }

  const skillMatch = clampPercent(
    (matchedSkills.length / Math.max(opp.requiredSkills.length, 1)) * 100
  );

  const projectRelevance =
    acceptedSubmissions.length > 0
      ? clampPercent(
          (acceptedSubmissions.filter((sub) =>
            sub.targetCareers.some((tc) => opp.targetCareers.includes(tc))
          ).length /
            acceptedSubmissions.length) *
            100
        )
      : 0;

  const domainInterests = new Set<string>();
  for (const careerId of opp.targetCareers) {
    for (const kw of OPPORTUNITY_INTEREST_KEYWORDS[careerId] ?? []) {
      domainInterests.add(kw);
    }
  }
  const interestAlignment = clampPercent(
    (student.interests.filter((i) => domainInterests.has(normalizeText(i)))
      .length /
      Math.max(student.interests.length, 1)) *
      100
  );

  const locLower = opp.locationRemote.toLowerCase();
  const studentLocLower = (student.location ?? "india").toLowerCase();
  const locationScore =
    locLower.includes("remote") ||
    locLower.includes("online") ||
    locLower.includes(studentLocLower)
      ? 100
      : 50;

  const oppHours = parseHoursValue(opp.timeCommitment, 6);
  const timeScore =
    studentWeeklyHours >= oppHours
      ? 100
      : clampPercent((studentWeeklyHours / Math.max(oppHours, 1)) * 100);
  const locationTimePreference = clampPercent(
    locationScore * 0.5 + timeScore * 0.5
  );

  const fitScore = computeWeightedScore([
    { weight: MATCHING_WEIGHTS.skillMatch, value: skillMatch },
    { weight: MATCHING_WEIGHTS.evidenceQuality, value: evidenceQuality },
    { weight: MATCHING_WEIGHTS.projectRelevance, value: projectRelevance },
    { weight: MATCHING_WEIGHTS.interestAlignment, value: interestAlignment },
    {
      weight: MATCHING_WEIGHTS.locationTimePreference,
      value: locationTimePreference,
    },
  ]);

  const missingRequirements: string[] = missingSkills.map((skill) =>
    claimedOnlySkills.includes(skill)
      ? `${skill} proof (currently claimed only — needs accepted submission)`
      : `${skill} evidence`
  );
  if (acceptedSubmissions.length === 0 && opp.preferredEvidence.length > 0) {
    missingRequirements.push(`Preferred proof: ${opp.preferredEvidence[0]}`);
  }

  const daysUntilDeadline = getDaysUntilDeadline(opp.deadline, referenceDate);
  const isDeadlineSoon = daysUntilDeadline >= 0 && daysUntilDeadline <= 7;

  let explanation: string;
  if (matchedSkills.length > 0 && missingSkills.length > 0) {
    explanation = `${fitScore}% match because your accepted proof covers ${matchedSkills.join(" and ")}, while ${missingSkills.join(", ")} evidence is missing.`;
  } else if (matchedSkills.length > 0) {
    explanation = `${fitScore}% match because your submitted proof already covers all required skills (${matchedSkills.join(", ")}).`;
  } else if (claimedOnlySkills.length > 0) {
    explanation = `${fitScore}% match because no artifact-backed proof exists yet (${claimedOnlySkills.join(", ")} ${claimedOnlySkills.length === 1 ? "is" : "are"} claimed only); missing ${missingSkills.join(", ")} evidence.`;
  } else {
    explanation = `${fitScore}% match because no artifact-backed proof matches ${opp.requiredSkills.join(", ")} yet${opp.targetCareers.includes(chosenCareerId) ? "" : " (outside your chosen career path)"}.`;
  }

  return {
    ...opp,
    fitScore,
    components: {
      skillMatch,
      evidenceQuality,
      projectRelevance,
      interestAlignment,
      locationTimePreference,
    },
    matchedSkills,
    missingRequirements,
    explanation,
    daysUntilDeadline,
    isDeadlineSoon,
  };
}

export function matchOpportunities(
  input: MatchOpportunitiesInput
): OpportunityMatchResult[] {
  const {
    student,
    chosenCareerId,
    submissions,
    opportunities,
    referenceDate = new Date(),
  } = input;

  const acceptedSubmissions = submissions.filter((s) => s.isAccepted);
  const verifiedSkillMap = aggregateVerifiedSkills(submissions);
  const claimedProfileSet = new Set(
    student.skills.map((s) => normalizeText(s.name))
  );
  const studentWeeklyHours = parseHoursValue(student.hoursPerWeek, 6);
  const evidenceQuality =
    acceptedSubmissions.length > 0
      ? clampPercent(
          acceptedSubmissions.reduce((sum, s) => sum + s.overallScore, 0) /
            acceptedSubmissions.length
        )
      : 0;

  return opportunities
    .map((opp) =>
      scoreSingleOpportunity({
        opp,
        student,
        chosenCareerId,
        acceptedSubmissions,
        verifiedSkillMap,
        claimedProfileSet,
        studentWeeklyHours,
        evidenceQuality,
        referenceDate,
      })
    )
    .sort(
      (a, b) =>
        b.fitScore - a.fitScore || a.daysUntilDeadline - b.daysUntilDeadline
    );
}
