// Pure skill verification status rules and input sanitization helpers (no LLM, no I/O).

export type ProofSkillStatus =
  | "claimed"
  | "artifact-backed"
  | "evidence-verified";

export interface RubricCriterion {
  name: string;
  weight: number;
  relatedSkills: string[];
  zeroMarks: string;
  halfMarks: string;
  fullMarks: string;
}

export interface RubricScoreItem {
  criterion: string;
  score: number;
  maxScore: number;
  reason: string;
}

export interface DemonstratedSkill {
  skill: string;
  evidence: string;
}

export interface SubmissionEvidenceInput {
  githubRepoUrl?: string;
  liveDemoUrl?: string;
  explanation?: string;
}

export interface SkillStatusOutcome {
  skill: string;
  status: ProofSkillStatus;
  reason: string;
}

// Strip ASCII control characters (keeping newlines \n and tabs \t) from user-provided text
export function stripControlChars(input: string): string {
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "");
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

function normalize(text: string): string {
  return text.trim().toLowerCase();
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
    demonstratedSkills.map((item) => normalize(item.skill))
  );

  // Map normalized rubric criterion name -> RubricScoreItem
  const scoreByCriterion = new Map<string, RubricScoreItem>();
  for (const scoreItem of rubricScores) {
    scoreByCriterion.set(normalize(scoreItem.criterion), scoreItem);
  }

  return requiredSkills.map((skill) => {
    const skillKey = normalize(skill);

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

    // Check whether overallScore >= 75 AND all rubric criteria linked to this skill scored >= 70%
    if (overallScore >= 75) {
      const linkedCriteria = rubricCriteria.filter((criterion) =>
        criterion.relatedSkills.some((rel) => normalize(rel) === skillKey)
      );

      if (linkedCriteria.length > 0) {
        const allCriteriaPass = linkedCriteria.every((criterion) => {
          const scored = scoreByCriterion.get(normalize(criterion.name));
          if (!scored || scored.maxScore <= 0) return false;
          return scored.score / scored.maxScore >= 0.7;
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

