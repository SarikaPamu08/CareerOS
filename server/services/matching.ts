// Pure, deterministic Opportunity Matcher (no LLM, no I/O).
import type { StudentProfile } from "./recommendation.js";
import { parseWeeklyHours } from "./recommendation.js";
import { aggregateVerifiedSkills, type SubmissionForReadiness } from "./readiness.js";

export type OpportunityType =
  | "internship"
  | "hackathon"
  | "micro-internship"
  | "workshop";

export interface OpportunityDefinition {
  id: string;
  title: string;
  organization: string;
  type: OpportunityType;
  stageEligibility: string;
  locationRemote: string;
  eligibility: string;
  requiredSkills: string[];
  preferredEvidence: string[];
  deadline: string;
  applicationLink: string;
  careerValue: string;
  timeCommitment: string;
  targetCareers: string[];
}

export const MATCHING_WEIGHTS = {
  skillMatch: 0.4,
  evidenceQuality: 0.25,
  projectRelevance: 0.15,
  interestAlignment: 0.1,
  locationTimePreference: 0.1,
} as const;

export interface OpportunityMatchComponents {
  skillMatch: number;
  evidenceQuality: number;
  projectRelevance: number;
  interestAlignment: number;
  locationTimePreference: number;
}

export interface OpportunityMatchResult extends OpportunityDefinition {
  fitScore: number;
  components: OpportunityMatchComponents;
  matchedSkills: string[];
  missingRequirements: string[];
  explanation: string;
  daysUntilDeadline: number;
  isDeadlineSoon: boolean;
}

export interface MatchOpportunitiesInput {
  student: StudentProfile;
  chosenCareerId: string;
  submissions: SubmissionForReadiness[];
  opportunities: OpportunityDefinition[];
  referenceDate?: Date;
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

// Compute whole calendar days from referenceDate (UTC midnight) to ISO deadline
function getDaysUntilDeadline(deadlineIso: string, referenceDate: Date): number {
  const refDay = Date.UTC(
    referenceDate.getUTCFullYear(),
    referenceDate.getUTCMonth(),
    referenceDate.getUTCDate()
  );
  const parsed = new Date(`${deadlineIso}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return 999;
  const diffMs = parsed.getTime() - refDay;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

// Extract weekly commitment estimate from strings like "10 hrs/week" or "4 hrs"
function parseOpportunityHours(commitment: string): number {
  const matches = commitment.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return 6;
  const nums = matches.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return 6;
  if (nums.length === 1) return nums[0];
  return (nums[0] + nums[1]) / 2;
}

const OPPORTUNITY_INTEREST_KEYWORDS: Record<string, string[]> = {
  "data-analyst": ["data", "technology", "problem-solving"],
  "product-analyst": ["data", "problem-solving"],
  "frontend-developer": ["technology", "problem-solving"],
};

/**
 * Pure function ranking opportunities using the exact formula:
 * Fit = 0.40*SkillMatch + 0.25*EvidenceQuality + 0.15*ProjectRelevance
 *     + 0.10*InterestAlignment + 0.10*LocationTimePreference
 * SkillMatch counts ONLY artifact-backed or evidence-verified skills (never claimed).
 */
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
  const claimedProfileSet = new Set(student.skills.map((s) => normalize(s.name)));
  const studentWeeklyHours = parseWeeklyHours(student.hoursPerWeek);

  // Average EvidenceQuality across accepted submissions (0 if none)
  const evidenceQuality =
    acceptedSubmissions.length > 0
      ? clampPercent(
          acceptedSubmissions.reduce((sum, s) => sum + s.overallScore, 0) /
            acceptedSubmissions.length
        )
      : 0;

  return opportunities
    .map((opp) => {
      // 1. SkillMatch (0.40): ONLY artifact-backed or evidence-verified skills count
      const matchedSkills: string[] = [];
      const missingSkills: string[] = [];
      const claimedOnlySkills: string[] = [];

      for (const reqSkill of opp.requiredSkills) {
        const key = normalize(reqSkill);
        const verifiedStatus = verifiedSkillMap.get(key);
        if (
          verifiedStatus === "artifact-backed" ||
          verifiedStatus === "evidence-verified"
        ) {
          matchedSkills.push(reqSkill);
        } else {
          missingSkills.push(reqSkill);
          if (claimedProfileSet.has(key)) {
            claimedOnlySkills.push(reqSkill);
          }
        }
      }

      const totalReq = Math.max(opp.requiredSkills.length, 1);
      const skillMatch = clampPercent((matchedSkills.length / totalReq) * 100);

      // 2. ProjectRelevance (0.15): share of accepted submissions aligned with this opportunity's targetCareers
      let projectRelevance = 0;
      if (acceptedSubmissions.length > 0) {
        const alignedCount = acceptedSubmissions.filter((sub) =>
          sub.targetCareers.some((tc) => opp.targetCareers.includes(tc))
        ).length;
        projectRelevance = clampPercent(
          (alignedCount / acceptedSubmissions.length) * 100
        );
      }

      // 3. InterestAlignment (0.10): student interests matching opportunity's target domains
      const domainInterests = new Set<string>();
      for (const careerId of opp.targetCareers) {
        for (const kw of OPPORTUNITY_INTEREST_KEYWORDS[careerId] ?? []) {
          domainInterests.add(kw);
        }
      }
      const matchedInterestCount = student.interests.filter((i) =>
        domainInterests.has(normalize(i))
      ).length;
      const interestAlignment = clampPercent(
        (matchedInterestCount / Math.max(student.interests.length, 1)) * 100
      );

      // 4. LocationTimePreference (0.10): remote/India location fit + weekly time fit
      const locLower = opp.locationRemote.toLowerCase();
      const studentLocLower = (student.location ?? "india").toLowerCase();
      const locationScore =
        locLower.includes("remote") ||
        locLower.includes("online") ||
        locLower.includes(studentLocLower)
          ? 100
          : 50;

      const oppHours = parseOpportunityHours(opp.timeCommitment);
      const timeScore =
        studentWeeklyHours >= oppHours
          ? 100
          : clampPercent((studentWeeklyHours / Math.max(oppHours, 1)) * 100);

      const locationTimePreference = clampPercent(
        locationScore * 0.5 + timeScore * 0.5
      );

      const fitScore = clampPercent(
        MATCHING_WEIGHTS.skillMatch * skillMatch +
          MATCHING_WEIGHTS.evidenceQuality * evidenceQuality +
          MATCHING_WEIGHTS.projectRelevance * projectRelevance +
          MATCHING_WEIGHTS.interestAlignment * interestAlignment +
          MATCHING_WEIGHTS.locationTimePreference * locationTimePreference
      );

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

      // Plain-language explanation built strictly in code
      let explanation: string;
      if (matchedSkills.length > 0 && missingSkills.length > 0) {
        explanation = `${fitScore}% match because your accepted proof covers ${matchedSkills.join(" and ")}, while ${missingSkills.join(", ")} evidence is missing.`;
      } else if (matchedSkills.length > 0 && missingSkills.length === 0) {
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
    })
    .sort((a, b) => b.fitScore - a.fitScore || a.daysUntilDeadline - b.daysUntilDeadline);
}

