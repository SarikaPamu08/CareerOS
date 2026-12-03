// Rule-based checklist fallback used when Gemini is unavailable, fails, or times out.
import type {
  ChallengeDefinition,
  DemonstratedSkill,
  EvaluationResult,
  RubricScoreItem,
  SubmissionPayload,
} from "../../shared/types.js";
import { normalizeText } from "./mathUtils.js";
import { isValidHttpUrl } from "./skillStatus.js";

const SKILL_KEYWORDS: Record<string, string[]> = {
  excel: [
    "excel",
    "spreadsheet",
    "pivot",
    "sheet",
    "csv",
    "formula",
    "xlookup",
    "vlookup",
  ],
  python: [
    "python",
    "pandas",
    "numpy",
    "jupyter",
    "notebook",
    "dataframe",
    ".py",
    "ipynb",
  ],
  "data cleaning": [
    "clean",
    "duplicate",
    "null",
    "missing",
    "format",
    "trim",
    "standardiz",
    "dedup",
    "row",
  ],
  "basic statistics": [
    "mean",
    "median",
    "percent",
    "percentile",
    "average",
    "outlier",
    "growth",
    "rate",
    "count",
    "sum",
  ],
  "data visualization": [
    "chart",
    "dashboard",
    "bar",
    "line",
    "plot",
    "visual",
    "kpi",
    "heatmap",
    "filter",
    "title",
  ],
  sql: [
    "sql",
    "select",
    "join",
    "group by",
    "cte",
    "with ",
    "where",
    "coalesce",
    "nullif",
    "query",
    "having",
  ],
};

export function buildFallbackEvaluation(
  challenge: ChallengeDefinition,
  submission: SubmissionPayload,
  submissionHash: string
): EvaluationResult {
  const hasGithubUrl = isValidHttpUrl(submission.githubRepoUrl);
  const hasLiveDemoUrl = isValidHttpUrl(submission.liveDemoUrl);
  const explanationText = submission.explanation.trim();
  const screenshotsText = submission.screenshotsDescription?.trim() ?? "";
  const combinedLower =
    `${explanationText} ${screenshotsText} ${submission.githubRepoUrl} ${submission.liveDemoUrl ?? ""}`.toLowerCase();

  const urlPoints = (hasGithubUrl ? 0.25 : 0) + (hasLiveDemoUrl ? 0.05 : 0);
  const lengthPoints =
    explanationText.length >= 450
      ? 0.3
      : explanationText.length >= 250
        ? 0.2
        : explanationText.length >= 100
          ? 0.12
          : 0;
  const screenshotPoints = screenshotsText.length >= 20 ? 0.05 : 0;

  const demonstratedSkills: DemonstratedSkill[] = [];
  for (const skill of challenge.requiredSkills) {
    const keywords = SKILL_KEYWORDS[normalizeText(skill)] ?? [
      normalizeText(skill),
    ];
    const foundKeywords = keywords.filter((kw) => combinedLower.includes(kw));
    if (foundKeywords.length > 0) {
      demonstratedSkills.push({
        skill,
        evidence: `Checklist keyword match in written explanation (${foundKeywords.slice(0, 3).join(", ")}).`,
      });
    }
  }

  const skillRatio =
    challenge.requiredSkills.length > 0
      ? (demonstratedSkills.length / challenge.requiredSkills.length) * 0.35
      : 0;

  // Cap fallback checklist at 68% so low-confidence keyword checks can grant
  // "artifact-backed" (>= 40) without prematurely granting "evidence-verified" (>= 75).
  const overallRatio = Math.min(
    0.68,
    urlPoints + lengthPoints + screenshotPoints + skillRatio
  );

  const rubricScores: RubricScoreItem[] = challenge.rubric.map((criterion) => ({
    criterion: criterion.name,
    score: Math.max(
      0,
      Math.min(criterion.weight, Math.round(criterion.weight * overallRatio))
    ),
    maxScore: criterion.weight,
    reason:
      "Fallback checklist estimate based on URL presence, explanation depth, and skill keywords.",
  }));

  const overallScore = rubricScores.reduce((sum, item) => sum + item.score, 0);

  const strengths: string[] = [];
  if (hasGithubUrl)
    strengths.push("Included a valid GitHub repository link for review.");
  if (explanationText.length >= 250) {
    strengths.push(
      `Provided a detailed explanation (${explanationText.length} characters).`
    );
  }
  if (demonstratedSkills.length > 0) {
    strengths.push(
      `Written evidence references ${demonstratedSkills.map((s) => s.skill).join(", ")}.`
    );
  }
  if (strengths.length === 0) {
    strengths.push("Submitted initial project details for checklist scoring.");
  }

  const missingSkills = challenge.requiredSkills.filter(
    (skill) =>
      !demonstratedSkills.some(
        (d) => normalizeText(d.skill) === normalizeText(skill)
      )
  );

  const gaps: string[] = [];
  if (!hasLiveDemoUrl) {
    gaps.push(
      "No live demo URL provided (optional, but helps reviewers verify faster)."
    );
  }
  if (explanationText.length < 250) {
    gaps.push(
      "Written explanation is brief; add concrete metrics, row counts, or query details."
    );
  }
  if (missingSkills.length > 0) {
    gaps.push(
      `Did not detect explicit keywords for: ${missingSkills.join(", ")}.`
    );
  }
  if (gaps.length === 0) {
    gaps.push(
      "AI evaluation was unavailable, so automated semantic grading could not run."
    );
  }

  return {
    overallScore,
    rubricScores,
    demonstratedSkills,
    strengths,
    gaps,
    improvementActions: [
      "Include concrete before/after metrics, sample outputs, and trade-offs in your explanation.",
      "Re-run assessment once AI evaluation is available for rubric-level feedback.",
    ],
    summary:
      "Fallback checklist assessment: AI evaluation was unavailable or timed out, so this provisional score uses URL checks, text length, and required-skill keywords with low confidence.",
    confidence: "low",
    assessmentSource: "fallback",
    assessmentLabel: "Fallback checklist assessment (AI unavailable)",
    cached: false,
    submissionHash,
  };
}
