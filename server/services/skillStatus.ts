// Pure skill verification status rules and input sanitization helpers (no LLM, no I/O).
import type {
  DemonstratedSkill,
  ProofSkillStatus,
  RubricCriterion,
  RubricScoreItem,
  SkillStatusOutcome,
} from "../../shared/types.js";
import { normalizeText } from "./mathUtils.js";

export type {
  DemonstratedSkill,
  ProofSkillStatus,
  RubricCriterion,
  RubricScoreItem,
  SkillStatusOutcome,
};

export interface SubmissionEvidenceInput {
  githubRepoUrl?: string;
  liveDemoUrl?: string;
  explanation?: string;
}

// Strip ASCII control characters (keeping newlines \n, \r, and tabs \t) from user-provided text
export function stripControlChars(input: string): string {
  let cleaned = "";
  for (let i = 0; i < input.length; i += 1) {
    const code = input.charCodeAt(i);
    const isDisallowedControl =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127;
    if (!isDisallowedControl) {
      cleaned += input[i];
    }
  }
  return cleaned;
}

// Allow only http:// or https:// URLs
export function isValidHttpUrl(value: string | undefined): boolean {
  if (!value || !value.trim()) return false;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Pure function determining each required skill's status after a submission evaluation:
 * 1. Default status is "claimed".
 * 2. If accepted (overallScore >= 40 and a valid URL or explanation), skills listed by the
 *    evaluator become "artifact-backed".
 * 3. Becomes "evidence-verified" ONLY if overallScore >= 75 AND every rubric criterion
 *    mapped to that skill scored >= 70% of its maxScore. Never mark verified otherwise.
 */
export function evaluateSkillStatuses(params: {
  requiredSkills: string[];
  rubricCriteria: RubricCriterion[];
  overallScore: number;
  rubricScores: RubricScoreItem[];
  demonstratedSkills: DemonstratedSkill[];
  submission: SubmissionEvidenceInput;
}): SkillStatusOutcome[] {
  const {
    requiredSkills,
    rubricCriteria,
    overallScore,
    rubricScores,
    demonstratedSkills,
    submission,
  } = params;

  const hasValidUrl =
    isValidHttpUrl(submission.githubRepoUrl) ||
    isValidHttpUrl(submission.liveDemoUrl);
  const hasExplanation = Boolean(
    submission.explanation && submission.explanation.trim().length > 0
  );
  const isAcceptedSubmission =
    overallScore >= 40 && (hasValidUrl || hasExplanation);

  const demonstratedSet = new Set(
    demonstratedSkills.map((item) => normalizeText(item.skill))
  );

  const scoreByCriterion = new Map<string, RubricScoreItem>();
  for (const scoreItem of rubricScores) {
    scoreByCriterion.set(normalizeText(scoreItem.criterion), scoreItem);
  }

  return requiredSkills.map((skill) => {
    const skillKey = normalizeText(skill);

    if (!isAcceptedSubmission) {
      return {
        skill,
        status: "claimed",
        reason:
          "Stays claimed: submission did not meet the acceptance threshold (score >= 40 with valid URL or explanation).",
      };
    }

    if (!demonstratedSet.has(skillKey)) {
      return {
        skill,
        status: "claimed",
        reason:
          "Stays claimed: this skill was not demonstrated in the evaluated submission.",
      };
    }

    if (overallScore >= 75) {
      const linkedCriteria = rubricCriteria.filter((criterion) =>
        criterion.relatedSkills.some((rel) => normalizeText(rel) === skillKey)
      );

      if (linkedCriteria.length > 0) {
        const allCriteriaPass = linkedCriteria.every((criterion) => {
          const scored = scoreByCriterion.get(normalizeText(criterion.name));
          return Boolean(
            scored &&
            scored.maxScore > 0 &&
            scored.score / scored.maxScore >= 0.7
          );
        });

        if (allCriteriaPass) {
          return {
            skill,
            status: "evidence-verified",
            reason:
              "Evidence-verified: overall score >= 75 and mapped rubric criteria scored >= 70%.",
          };
        }
      }
    }

    return {
      skill,
      status: "artifact-backed",
      reason:
        "Artifact-backed: accepted submission demonstrated this skill (needs overall >= 75 and criterion >= 70% to be evidence-verified).",
    };
  });
}
