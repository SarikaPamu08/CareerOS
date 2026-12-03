import type {
  CareerPath,
  FitFactors,
  ProofSkillStatus,
  ReadinessComponent,
  SkillStatusOutcome,
} from "../../shared/types.js";
import { clampPercent, normalizeText } from "./mathUtils.js";

export const READINESS_WEIGHTS = {
  evidenceCoverage: 0.35,
  evidenceQuality: 0.25,
  roleRelevance: 0.2,
  interestAlignment: 0.1,
  practicalConstraints: 0.1,
} as const;

export interface SubmissionForReadiness {
  challengeId: string;
  challengeTitle: string;
  targetCareers: string[];
  overallScore: number;
  isAccepted: boolean;
  skillStatuses: SkillStatusOutcome[];
}

export function buildEvidenceCoverageComponent(
  career: CareerPath,
  skillRankByName: Map<string, ProofSkillStatus>
): ReadinessComponent {
  const covered: string[] = [];
  const missing: string[] = [];

  for (const coreSkill of career.coreSkills) {
    const status = skillRankByName.get(normalizeText(coreSkill));
    if (status === "artifact-backed" || status === "evidence-verified") {
      covered.push(`${coreSkill} (${status})`);
    } else {
      missing.push(coreSkill);
    }
  }

  const value = clampPercent(
    (covered.length / Math.max(career.coreSkills.length, 1)) * 100
  );

  return {
    key: "evidenceCoverage",
    label: "Evidence Coverage",
    weight: READINESS_WEIGHTS.evidenceCoverage,
    value,
    why: `${covered.length} of ${career.coreSkills.length} ${career.title} core skills are backed by accepted proof artifacts.`,
    supportingEvidence:
      covered.length > 0
        ? covered
        : ["No core skills have accepted proof artifacts yet."],
    whatIsMissing:
      missing.length > 0
        ? missing
        : ["All listed core skills are covered by proof artifacts."],
    topAction:
      missing.length > 0
        ? `Complete a Proof Challenge covering ${missing.slice(0, 2).join(" and ")}.`
        : "Upgrade artifact-backed skills to evidence-verified by scoring >= 75 with >= 70% on each rubric criterion.",
  };
}

export function buildEvidenceQualityComponent(
  accepted: SubmissionForReadiness[]
): ReadinessComponent {
  const value =
    accepted.length > 0
      ? clampPercent(
          accepted.reduce((sum, s) => sum + s.overallScore, 0) / accepted.length
        )
      : 0;
  const belowVerified = accepted.filter((s) => s.overallScore < 75);

  return {
    key: "evidenceQuality",
    label: "Evidence Quality",
    weight: READINESS_WEIGHTS.evidenceQuality,
    value,
    why:
      accepted.length > 0
        ? `Average score is ${value}/100 across ${accepted.length} accepted submission(s).`
        : "No accepted submissions yet (requires score >= 40 with valid evidence).",
    supportingEvidence:
      accepted.length > 0
        ? accepted.map((s) => `${s.challengeTitle}: ${s.overallScore}/100`)
        : ["0 accepted Proof Challenge submissions."],
    whatIsMissing:
      accepted.length === 0
        ? ["At least one accepted Proof Challenge submission (score >= 40)."]
        : belowVerified.length > 0
          ? belowVerified.map(
              (s) =>
                `${s.challengeTitle} scored ${s.overallScore}/100 (75+ needed for evidence verification).`
            )
          : ["All accepted submissions meet the 75+ quality bar."],
    topAction:
      accepted.length === 0
        ? "Submit your first Proof Challenge with a GitHub repo and detailed 100+ character explanation."
        : "Follow the rubric feedback to raise your lowest-scoring challenge above 75/100.",
  };
}

export function buildRoleRelevanceComponent(
  career: CareerPath,
  submissions: SubmissionForReadiness[]
): ReadinessComponent {
  const relevant = submissions.filter((s) =>
    s.targetCareers.some((id) => normalizeText(id) === normalizeText(career.id))
  );
  const offTarget = submissions.filter(
    (s) =>
      !s.targetCareers.some(
        (id) => normalizeText(id) === normalizeText(career.id)
      )
  );
  const value =
    submissions.length > 0
      ? clampPercent((relevant.length / submissions.length) * 100)
      : 0;

  return {
    key: "roleRelevance",
    label: "Role Relevance",
    weight: READINESS_WEIGHTS.roleRelevance,
    value,
    why:
      submissions.length > 0
        ? `${relevant.length} of ${submissions.length} submission(s) directly target ${career.title}.`
        : `No Proof Challenge submissions linked to ${career.title} yet.`,
    supportingEvidence:
      relevant.length > 0
        ? relevant.map((s) => `${s.challengeTitle} (${career.title})`)
        : [`No ${career.title} challenge submitted yet.`],
    whatIsMissing:
      submissions.length === 0
        ? [`Submit a ${career.title} Proof Challenge.`]
        : offTarget.length > 0
          ? offTarget.map(
              (s) => `${s.challengeTitle} targets a different path.`
            )
          : ["100% of submitted challenges align with your chosen role."],
    topAction:
      submissions.length === 0 || offTarget.length > 0
        ? `Submit evidence for a ${career.title} challenge in the Proof Challenge Studio.`
        : "Keep submitting challenges aligned with Data Analyst hiring rubrics.",
  };
}

export function buildInterestComponent(
  interestFactor: FitFactors["interestOverlap"]
): ReadinessComponent {
  const value = clampPercent(
    (interestFactor.score / Math.max(interestFactor.maxScore, 1)) * 100
  );

  return {
    key: "interestAlignment",
    label: "Interest Alignment",
    weight: READINESS_WEIGHTS.interestAlignment,
    value,
    why: interestFactor.summary,
    supportingEvidence:
      interestFactor.matchedInterests.length > 0
        ? interestFactor.matchedInterests.map((i) => `Matched interest: ${i}`)
        : ["No direct interest keywords matched."],
    whatIsMissing:
      value < 100
        ? [
            "Explore whether adjacent roles align closer with all stated interests.",
          ]
        : ["Full interest alignment with your chosen path."],
    topAction:
      value < 100
        ? "Reflect on one domain dataset you genuinely enjoy so projects stay motivating."
        : "Channel your matched interests into a domain-specific dataset for your next challenge.",
  };
}

export function buildPracticalComponent(
  studentWeeklyHours: number,
  roadmapBaseWeeklyHours: number
): ReadinessComponent {
  const safeBaseHours = Math.max(roadmapBaseWeeklyHours, 1);
  const value = clampPercent(
    Math.min(studentWeeklyHours / safeBaseHours, 1) * 100
  );

  return {
    key: "practicalConstraints",
    label: "Practical Constraints",
    weight: READINESS_WEIGHTS.practicalConstraints,
    value,
    why:
      studentWeeklyHours >= safeBaseHours
        ? `${studentWeeklyHours} hrs/week meets the ${safeBaseHours} hrs/week roadmap pace.`
        : `${studentWeeklyHours} hrs/week is below the ${safeBaseHours} hrs/week roadmap pace.`,
    supportingEvidence: [
      `Available: ${studentWeeklyHours} hrs/week vs. ${safeBaseHours} hrs/week template pace.`,
    ],
    whatIsMissing:
      studentWeeklyHours < safeBaseHours
        ? [
            `Need ${safeBaseHours - studentWeeklyHours} more hrs/week to finish in 8 weeks.`,
          ]
        : ["Weekly schedule comfortably supports the 8-week timeline."],
    topAction:
      studentWeeklyHours < safeBaseHours
        ? `Increase weekly study time toward ${safeBaseHours} hrs/week or extend your target timeline.`
        : "Protect your weekly study blocks consistently through Week 8.",
  };
}
