// Pure, deterministic Readiness calculation (no LLM, no I/O).
import type {
  CareerPath,
  FitFactors,
  ProofSkillStatus,
  ReadinessComponent,
  ReadinessComponentKey,
  ReadinessReport,
} from "../../shared/types.js";
import { computeWeightedScore, normalizeText } from "./mathUtils.js";
import {
  buildEvidenceCoverageComponent,
  buildEvidenceQualityComponent,
  buildInterestComponent,
  buildPracticalComponent,
  buildRoleRelevanceComponent,
  READINESS_WEIGHTS,
  type SubmissionForReadiness,
} from "./readinessComponents.js";

export type { ReadinessComponent, ReadinessComponentKey, ReadinessReport };
export { READINESS_WEIGHTS, type SubmissionForReadiness };

export interface ReadinessInput {
  career: CareerPath;
  interestFactor: FitFactors["interestOverlap"];
  studentWeeklyHours: number;
  roadmapBaseWeeklyHours: number;
  submissions: SubmissionForReadiness[];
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
      const key = normalizeText(outcome.skill);
      const current = best.get(key);
      if (!current || rank[outcome.status] > rank[current]) {
        best.set(key, outcome.status);
      }
    }
  }

  return best;
}

/**
 * Pure function computing Career Readiness (0-100):
 * 0.35*EvidenceCoverage + 0.25*EvidenceQuality + 0.20*RoleRelevance
 * + 0.10*InterestAlignment + 0.10*PracticalConstraints
 */
export function calculateReadiness(input: ReadinessInput): ReadinessReport {
  const {
    career,
    interestFactor,
    studentWeeklyHours,
    roadmapBaseWeeklyHours,
    submissions,
  } = input;
  const accepted = submissions.filter((s) => s.isAccepted);
  const skillRankByName = aggregateVerifiedSkills(submissions);

  const components: ReadinessComponent[] = [
    buildEvidenceCoverageComponent(career, skillRankByName),
    buildEvidenceQualityComponent(accepted),
    buildRoleRelevanceComponent(career, submissions),
    buildInterestComponent(interestFactor),
    buildPracticalComponent(studentWeeklyHours, roadmapBaseWeeklyHours),
  ];

  const totalScore = computeWeightedScore(components);

  return {
    careerId: career.id,
    careerTitle: career.title,
    totalScore,
    explanation: `Overall ${career.title} readiness is ${totalScore}%, combining ${components[0].value}% evidence coverage, ${components[1].value}% quality, ${components[2].value}% role relevance, ${components[3].value}% interest alignment, and ${components[4].value}% weekly time fit.`,
    components,
  };
}
