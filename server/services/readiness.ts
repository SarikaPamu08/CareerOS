// Pure, deterministic Readiness calculation (no LLM, no I/O).
import type { CareerPath, FitFactors } from "./recommendation.js";
import type { ProofSkillStatus, SkillStatusOutcome } from "./skillStatus.js";

export const READINESS_WEIGHTS = {
  evidenceCoverage: 0.35,
  evidenceQuality: 0.25,
  roleRelevance: 0.2,
  interestAlignment: 0.1,
  practicalConstraints: 0.1,
} as const;

export type ReadinessComponentKey = keyof typeof READINESS_WEIGHTS;

export interface ReadinessComponent {
  key: ReadinessComponentKey;
  label: string;
  weight: number;
  value: number;
  why: string;
  supportingEvidence: string[];
  whatIsMissing: string[];
  topAction: string;
}

export interface ReadinessReport {
  careerId: string;
  careerTitle: string;
  totalScore: number;
  explanation: string;
  components: ReadinessComponent[];
}

export interface SubmissionForReadiness {
  challengeId: string;
  challengeTitle: string;
  targetCareers: string[];
  overallScore: number;
  isAccepted: boolean;
  skillStatuses: SkillStatusOutcome[];
}

export interface ReadinessInput {
  career: CareerPath;
  interestFactor: FitFactors["interestOverlap"];
  studentWeeklyHours: number;
  roadmapBaseWeeklyHours: number;
  submissions: SubmissionForReadiness[];
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function clampPercent(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

// Track the highest verification level achieved for each skill across accepted submissions
export function aggregateVerifiedSkills(
  submissions: SubmissionForReadiness[]
): Map<string, ProofSkillStatus> {
  const rank: Record<ProofSkillStatus, number> = {
    claimed: 1,
    "artifact-backed": 2,
    "evidence-verified": 3,
  };
  const best = new Map<string, ProofSkillStatus>();

  for (const sub of submissions) {
    if (!sub.isAccepted) continue;
    for (const outcome of sub.skillStatuses) {
      const key = normalize(outcome.skill);
      const current = best.get(key);
      if (!current || rank[outcome.status] > rank[current]) {
        best.set(key, outcome.status);
      }
    }
  }

  return best;
}

/**
 * Pure function computing Career Readiness (0-100) using the exact weighted formula:
 * Readiness = 0.35*EvidenceCoverage + 0.25*EvidenceQuality + 0.20*RoleRelevance
 *           + 0.10*InterestAlignment + 0.10*PracticalConstraints
 */
export function calculateReadiness(input: ReadinessInput): ReadinessReport {
  const {
    career,
    interestFactor,
    studentWeeklyHours,
    roadmapBaseWeeklyHours,
    submissions,
  } = input;

  const acceptedSubmissions = submissions.filter((s) => s.isAccepted);
  const skillRankByName = aggregateVerifiedSkills(submissions);

  // 1. EvidenceCoverage (0.35): share of career's coreSkills that are artifact-backed or evidence-verified
  const coveredCoreSkills: string[] = [];
  const missingCoreSkills: string[] = [];

  for (const coreSkill of career.coreSkills) {
    const status = skillRankByName.get(normalize(coreSkill));
    if (status === "artifact-backed" || status === "evidence-verified") {
      coveredCoreSkills.push(`${coreSkill} (${status})`);
    } else {
      missingCoreSkills.push(coreSkill);
    }
  }

  const totalCore = Math.max(career.coreSkills.length, 1);
  const evidenceCoverageValue = clampPercent(
    (coveredCoreSkills.length / totalCore) * 100
  );

  const evidenceCoverage: ReadinessComponent = {
    key: "evidenceCoverage",
    label: "Evidence Coverage",
    weight: READINESS_WEIGHTS.evidenceCoverage,
    value: evidenceCoverageValue,
    why: `${coveredCoreSkills.length} of ${career.coreSkills.length} ${career.title} core skills are backed by accepted proof artifacts.`,
    supportingEvidence:
      coveredCoreSkills.length > 0
        ? coveredCoreSkills
        : ["No core skills have accepted proof artifacts yet."],
    whatIsMissing:
      missingCoreSkills.length > 0
        ? missingCoreSkills
        : ["All listed core skills are covered by proof artifacts."],
    topAction:
      missingCoreSkills.length > 0
        ? `Complete a Proof Challenge covering ${missingCoreSkills.slice(0, 2).join(" and ")}.`
        : "Upgrade artifact-backed skills to evidence-verified by scoring >= 75 with >= 70% on each rubric criterion.",
  };

  // 2. EvidenceQuality (0.25): average score of accepted submissions (0 if none)
  const evidenceQualityValue =
    acceptedSubmissions.length > 0
      ? clampPercent(
          acceptedSubmissions.reduce((sum, s) => sum + s.overallScore, 0) /
            acceptedSubmissions.length
        )
      : 0;

  const belowVerified = acceptedSubmissions.filter((s) => s.overallScore < 75);
  const evidenceQuality: ReadinessComponent = {
    key: "evidenceQuality",
    label: "Evidence Quality",
    weight: READINESS_WEIGHTS.evidenceQuality,
    value: evidenceQualityValue,
    why:
      acceptedSubmissions.length > 0
        ? `Average score is ${evidenceQualityValue}/100 across ${acceptedSubmissions.length} accepted submission(s).`
        : "No accepted submissions yet (requires score >= 40 with valid evidence).",
    supportingEvidence:
      acceptedSubmissions.length > 0
        ? acceptedSubmissions.map(
            (s) => `${s.challengeTitle}: ${s.overallScore}/100`
          )
        : ["0 accepted Proof Challenge submissions."],
    whatIsMissing:
      acceptedSubmissions.length === 0
        ? ["At least one accepted Proof Challenge submission (score >= 40)."]
        : belowVerified.length > 0
          ? belowVerified.map(
              (s) =>
                `${s.challengeTitle} scored ${s.overallScore}/100 (75+ needed for evidence verification).`
            )
          : ["All accepted submissions meet the 75+ quality bar."],
    topAction:
      acceptedSubmissions.length === 0
        ? "Submit your first Proof Challenge with a GitHub repo and detailed 100+ character explanation."
        : "Follow the rubric feedback to raise your lowest-scoring challenge above 75/100.",
  };

  // 3. RoleRelevance (0.20): share of submissions whose challenge targets the chosen career
  const relevantSubmissions = submissions.filter((s) =>
    s.targetCareers.some((id) => normalize(id) === normalize(career.id))
  );
  const roleRelevanceValue =
    submissions.length > 0
      ? clampPercent((relevantSubmissions.length / submissions.length) * 100)
      : 0;

  const offTargetSubmissions = submissions.filter(
    (s) => !s.targetCareers.some((id) => normalize(id) === normalize(career.id))
  );

  const roleRelevance: ReadinessComponent = {
    key: "roleRelevance",
    label: "Role Relevance",
    weight: READINESS_WEIGHTS.roleRelevance,
    value: roleRelevanceValue,
    why:
      submissions.length > 0
        ? `${relevantSubmissions.length} of ${submissions.length} submission(s) directly target ${career.title}.`
        : `No Proof Challenge submissions linked to ${career.title} yet.`,
    supportingEvidence:
      relevantSubmissions.length > 0
        ? relevantSubmissions.map((s) => `${s.challengeTitle} (${career.title})`)
        : [`No ${career.title} challenge submitted yet.`],
    whatIsMissing:
      submissions.length === 0
        ? [`Submit a ${career.title} Proof Challenge.`]
        : offTargetSubmissions.length > 0
          ? offTargetSubmissions.map(
              (s) => `${s.challengeTitle} targets a different path.`
            )
          : ["100% of submitted challenges align with your chosen role."],
    topAction:
      submissions.length === 0 || offTargetSubmissions.length > 0
        ? `Submit evidence for a ${career.title} challenge in the Proof Challenge Studio.`
        : "Keep submitting challenges aligned with Data Analyst hiring rubrics.",
  };

  // 4. InterestAlignment (0.10): from discovery fit score's interest factor
  const interestAlignmentValue = clampPercent(
    (interestFactor.score / Math.max(interestFactor.maxScore, 1)) * 100
  );

  const interestAlignment: ReadinessComponent = {
    key: "interestAlignment",
    label: "Interest Alignment",
    weight: READINESS_WEIGHTS.interestAlignment,
    value: interestAlignmentValue,
    why: interestFactor.summary,
    supportingEvidence:
      interestFactor.matchedInterests.length > 0
        ? interestFactor.matchedInterests.map((i) => `Matched interest: ${i}`)
        : ["No direct interest keywords matched."],
    whatIsMissing:
      interestAlignmentValue < 100
        ? ["Explore whether adjacent roles align closer with all stated interests."]
        : ["Full interest alignment with your chosen path."],
    topAction:
      interestAlignmentValue < 100
        ? "Reflect on one domain dataset you genuinely enjoy so projects stay motivating."
        : "Channel your matched interests into a domain-specific dataset for your next challenge.",
  };

  // 5. PracticalConstraints (0.10): weekly hours vs roadmap's base weekly hours
  const safeBaseHours = Math.max(roadmapBaseWeeklyHours, 1);
  const practicalConstraintsValue = clampPercent(
    Math.min(studentWeeklyHours / safeBaseHours, 1) * 100
  );

  const practicalConstraints: ReadinessComponent = {
    key: "practicalConstraints",
    label: "Practical Constraints",
    weight: READINESS_WEIGHTS.practicalConstraints,
    value: practicalConstraintsValue,
    why:
      studentWeeklyHours >= safeBaseHours
        ? `${studentWeeklyHours} hrs/week meets the ${safeBaseHours} hrs/week roadmap pace.`
        : `${studentWeeklyHours} hrs/week is below the ${safeBaseHours} hrs/week roadmap pace.`,
    supportingEvidence: [
      `Available: ${studentWeeklyHours} hrs/week vs. ${safeBaseHours} hrs/week template pace.`,
    ],
    whatIsMissing:
      studentWeeklyHours < safeBaseHours
        ? [`Need ${safeBaseHours - studentWeeklyHours} more hrs/week to finish in 8 weeks.`]
        : ["Weekly schedule comfortably supports the 8-week timeline."],
    topAction:
      studentWeeklyHours < safeBaseHours
        ? `Increase weekly study time toward ${safeBaseHours} hrs/week or extend your target timeline.`
        : "Protect your weekly study blocks consistently through Week 8.",
  };

  const components: ReadinessComponent[] = [
    evidenceCoverage,
    evidenceQuality,
    roleRelevance,
    interestAlignment,
    practicalConstraints,
  ];

  const totalScore = clampPercent(
    components.reduce((sum, comp) => sum + comp.weight * comp.value, 0)
  );

  return {
    careerId: career.id,
    careerTitle: career.title,
    totalScore,
    explanation: `Overall ${career.title} readiness is ${totalScore}%, combining ${evidenceCoverageValue}% evidence coverage, ${evidenceQualityValue}% quality, ${roleRelevanceValue}% role relevance, ${interestAlignmentValue}% interest alignment, and ${practicalConstraintsValue}% weekly time fit.`,
    components,
  };
}

