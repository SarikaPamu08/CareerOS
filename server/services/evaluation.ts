import { createHash } from "node:crypto";
import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import {
  isValidHttpUrl,
  type DemonstratedSkill,
  type RubricCriterion,
  type RubricScoreItem,
} from "./skillStatus.js";

export interface ChallengeDefinition {
  id: string;
  title: string;
  difficulty: string;
  estimatedDuration: string;
  problemStatement: string;
  requiredSkills: string[];
  datasetSuggestion: string;
  deliverables: string[];
  submissionChecklist: string[];
  evidenceTypesAccepted: string[];
  strongEvidenceExample: string;
  weakEvidenceExample: string;
  rubric: RubricCriterion[];
}

export interface SubmissionPayload {
  challengeId: string;
  githubRepoUrl: string;
  liveDemoUrl?: string;
  explanation: string;
  screenshotsDescription?: string;
}

export type EvaluationConfidence = "low" | "medium" | "high";

export interface EvaluationResult {
  overallScore: number;
  rubricScores: RubricScoreItem[];
  demonstratedSkills: DemonstratedSkill[];
  strengths: string[];
  gaps: string[];
  improvementActions: string[];
  summary: string;
  confidence: EvaluationConfidence;
  assessmentSource: "gemini" | "fallback";
  assessmentLabel: string;
  cached: boolean;
  submissionHash: string;
}

// Zod schema for Gemini's structured JSON evaluation output
const GeminiEvaluationSchema = z.object({
  overallScore: z.number().min(0).max(100),
  rubricScores: z
    .array(
      z.object({
        criterion: z.string().trim().min(1),
        score: z.number().min(0),
        maxScore: z.number().positive(),
        reason: z.string().trim().min(5).max(500),
      })
    )
    .min(1),
  demonstratedSkills: z.array(
    z.object({
      skill: z.string().trim().min(1),
      evidence: z.string().trim().min(3).max(400),
    })
  ),
  strengths: z.array(z.string().trim().min(3).max(300)).min(1),
  gaps: z.array(z.string().trim().min(3).max(300)).min(1),
  improvementActions: z.array(z.string().trim().min(3).max(300)).min(1),
  summary: z.string().trim().min(15).max(800),
  confidence: z.enum(["low", "medium", "high"]),
});

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 12000;

// In-memory cache keyed by SHA-256 submission hash so repeat clicks avoid redundant Gemini calls
const evaluationCache = new Map<string, EvaluationResult>();

// Keywords used only in the deterministic fallback checklist when Gemini is unavailable
const SKILL_KEYWORDS: Record<string, string[]> = {
  excel: ["excel", "spreadsheet", "pivot", "sheet", "csv", "formula", "xlookup", "vlookup"],
  python: ["python", "pandas", "numpy", "jupyter", "notebook", "dataframe", ".py", "ipynb"],
  "data cleaning": ["clean", "duplicate", "null", "missing", "format", "trim", "standardiz", "dedup", "row"],
  "basic statistics": ["mean", "median", "percent", "percentile", "average", "outlier", "growth", "rate", "count", "sum"],
  "data visualization": ["chart", "dashboard", "bar", "line", "plot", "visual", "kpi", "heatmap", "filter", "title"],
  sql: ["sql", "select", "join", "group by", "cte", "with ", "where", "coalesce", "nullif", "query", "having"],
};

export function computeSubmissionHash(payload: SubmissionPayload): string {
  const canonical = JSON.stringify({
    challengeId: payload.challengeId,
    githubRepoUrl: payload.githubRepoUrl.trim(),
    liveDemoUrl: payload.liveDemoUrl?.trim() ?? "",
    explanation: payload.explanation.trim(),
    screenshotsDescription: payload.screenshotsDescription?.trim() ?? "",
  });
  return createHash("sha256").update(canonical).digest("hex");
}

export function clearEvaluationCacheForTests(): void {
  evaluationCache.clear();
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

/**
 * Reconciles Gemini rubric scores with the challenge's exact rubric weights and
 * recomputes overallScore in code (ignoring the model's total if they disagree).
 */
function reconcileRubricAndScore(
  challenge: ChallengeDefinition,
  raw: z.infer<typeof GeminiEvaluationSchema>
): { rubricScores: RubricScoreItem[]; overallScore: number } {
  const rawByName = new Map(
    raw.rubricScores.map((item) => [normalize(item.criterion), item])
  );

  const rubricScores: RubricScoreItem[] = challenge.rubric.map((criterion) => {
    const matched = rawByName.get(normalize(criterion.name));
    if (!matched) {
      throw new Error(
        `Gemini output omitted rubric criterion "${criterion.name}"`
      );
    }

    // Clamp score strictly within 0..criterion.weight and enforce exact rubric maxScore
    const clampedScore = Math.max(
      0,
      Math.min(criterion.weight, Math.round(matched.score))
    );

    return {
      criterion: criterion.name,
      score: clampedScore,
      maxScore: criterion.weight,
      reason: matched.reason,
    };
  });

  // Always recompute total score from the rubric criteria in code
  const overallScore = rubricScores.reduce((sum, item) => sum + item.score, 0);

  return { rubricScores, overallScore };
}

/**
 * Deterministic rule-based checklist fallback used if Gemini fails twice, times out,
 * returns invalid JSON, or has no API key configured. Confidence is always "low".
 */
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

  // Checklist signal ratio (0..1)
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

  // Check keyword evidence for each required skill
  const demonstratedSkills: DemonstratedSkill[] = [];
  let matchedSkillCount = 0;

  for (const skill of challenge.requiredSkills) {
    const keywords = SKILL_KEYWORDS[normalize(skill)] ?? [normalize(skill)];
    const foundKeywords = keywords.filter((kw) => combinedLower.includes(kw));
    if (foundKeywords.length > 0) {
      matchedSkillCount += 1;
      demonstratedSkills.push({
        skill,
        evidence: `Checklist keyword match in written explanation (${foundKeywords.slice(0, 3).join(", ")}).`,
      });
    }
  }

  const skillRatio =
    challenge.requiredSkills.length > 0
      ? (matchedSkillCount / challenge.requiredSkills.length) * 0.35
      : 0;

  // Cap fallback checklist at 68% so low-confidence keyword checks can grant
  // "artifact-backed" (>= 40) without prematurely granting "evidence-verified" (>= 75).
  const overallRatio = Math.min(
    0.68,
    urlPoints + lengthPoints + screenshotPoints + skillRatio
  );

  const rubricScores: RubricScoreItem[] = challenge.rubric.map((criterion) => {
    const score = Math.max(
      0,
      Math.min(criterion.weight, Math.round(criterion.weight * overallRatio))
    );
    return {
      criterion: criterion.name,
      score,
      maxScore: criterion.weight,
      reason:
        "Fallback checklist estimate based on URL presence, explanation depth, and skill keywords.",
    };
  });

  const overallScore = rubricScores.reduce((sum, item) => sum + item.score, 0);

  const strengths: string[] = [];
  if (hasGithubUrl) {
    strengths.push("Included a valid GitHub repository link for review.");
  }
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
    (skill) => !demonstratedSkills.some((d) => normalize(d.skill) === normalize(skill))
  );

  const gaps: string[] = [];
  if (!hasLiveDemoUrl) {
    gaps.push("No live demo URL provided (optional, but helps reviewers verify faster).");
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

  const improvementActions: string[] = [
    "Include concrete before/after metrics, sample outputs, and trade-offs in your explanation.",
    "Re-run assessment once AI evaluation is available for rubric-level feedback.",
  ];

  return {
    overallScore,
    rubricScores,
    demonstratedSkills,
    strengths,
    gaps,
    improvementActions,
    summary:
      "Fallback checklist assessment: AI evaluation was unavailable or timed out, so this provisional score uses URL checks, text length, and required-skill keywords with low confidence.",
    confidence: "low",
    assessmentSource: "fallback",
    assessmentLabel: "Fallback checklist assessment (AI unavailable)",
    cached: false,
    submissionHash,
  };
}

async function callGeminiOnce(
  ai: GoogleGenAI,
  challenge: ChallengeDefinition,
  submission: SubmissionPayload,
  attempt: number
): Promise<EvaluationResult & { submissionHash: string }> {
  const startMs = Date.now();
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  // Build prompt strictly from challenge rubric + submission text & URLs
  const promptPayload = {
    challengeTitle: challenge.title,
    requiredSkills: challenge.requiredSkills,
    rubric: challenge.rubric.map((criterion) => ({
      name: criterion.name,
      maxScore: criterion.weight,
      zeroMarks: criterion.zeroMarks,
      halfMarks: criterion.halfMarks,
      fullMarks: criterion.fullMarks,
    })),
    submission: {
      githubRepoUrl: submission.githubRepoUrl,
      liveDemoUrl: submission.liveDemoUrl || null,
      explanation: submission.explanation,
      screenshotsDescription: submission.screenshotsDescription || null,
    },
  };

  const systemInstruction = [
    "You are an honest, strict technical reviewer for CareerOS.",
    "Evaluate the student's Proof Challenge submission using ONLY the provided challenge rubric, submission text, screenshot description, and URL strings.",
    "CRITICAL HONESTY RULES:",
    "1. You CANNOT browse or open URLs. NEVER claim you opened, cloned, or inspected the GitHub repo or live demo link.",
    "2. Judge ONLY what is explicitly written in the explanation, screenshot description, and URL strings.",
    '3. If the written text is thin, vague, or lacks concrete metrics/queries/steps, score strictly and set confidence to "low".',
    "4. Return one rubricScores item for EVERY rubric criterion using its exact criterion name and maxScore.",
    "5. Only include a skill in demonstratedSkills if the written submission shows real evidence for it (use names from requiredSkills).",
    "Return valid JSON only.",
  ].join(" ");

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error("Gemini evaluation timed out"));
      }, GEMINI_TIMEOUT_MS);
    });

    const response = await Promise.race([
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: JSON.stringify(promptPayload),
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              overallScore: { type: Type.NUMBER },
              rubricScores: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    criterion: { type: Type.STRING },
                    score: { type: Type.NUMBER },
                    maxScore: { type: Type.NUMBER },
                    reason: { type: Type.STRING },
                  },
                  required: ["criterion", "score", "maxScore", "reason"],
                },
              },
              demonstratedSkills: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    skill: { type: Type.STRING },
                    evidence: { type: Type.STRING },
                  },
                  required: ["skill", "evidence"],
                },
              },
              strengths: { type: Type.ARRAY, items: { type: Type.STRING } },
              gaps: { type: Type.ARRAY, items: { type: Type.STRING } },
              improvementActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
              },
              summary: { type: Type.STRING },
              confidence: {
                type: Type.STRING,
                enum: ["low", "medium", "high"],
              },
            },
            required: [
              "overallScore",
              "rubricScores",
              "demonstratedSkills",
              "strengths",
              "gaps",
              "improvementActions",
              "summary",
              "confidence",
            ],
          },
          temperature: 0.2,
          abortSignal: controller.signal,
        },
      }),
      timeoutPromise,
    ]);

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Gemini returned empty text");
    }

    const parsedJson: unknown = JSON.parse(stripCodeFences(rawText));
    const validated = GeminiEvaluationSchema.parse(parsedJson);
    const { rubricScores, overallScore } = reconcileRubricAndScore(
      challenge,
      validated
    );

    const elapsedMs = Date.now() - startMs;
    console.info(
      `[evaluation] Gemini attempt ${attempt} for "${challenge.id}" succeeded in ${elapsedMs}ms (score=${overallScore}, confidence=${validated.confidence})`
    );

    return {
      overallScore,
      rubricScores,
      demonstratedSkills: validated.demonstratedSkills,
      strengths: validated.strengths,
      gaps: validated.gaps,
      improvementActions: validated.improvementActions,
      summary: validated.summary,
      confidence: validated.confidence,
      assessmentSource: "gemini",
      assessmentLabel: "AI-assessed evidence",
      cached: false,
      submissionHash: "",
    };
  } catch (error) {
    const elapsedMs = Date.now() - startMs;
    console.warn(
      `[evaluation] Gemini attempt ${attempt} for "${challenge.id}" failed in ${elapsedMs}ms:`,
      error instanceof Error ? error.message : "Unknown error"
    );
    throw error;
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Evaluates a Proof Challenge submission via Gemini (with 1 retry + timing logs),
 * caches identical submissions by SHA-256 hash, and falls back to a rule-based
 * checklist score with confidence "low" if AI is unavailable or fails.
 */
export async function evaluateSubmission(
  challenge: ChallengeDefinition,
  submission: SubmissionPayload
): Promise<EvaluationResult> {
  const submissionHash = computeSubmissionHash(submission);

  const cached = evaluationCache.get(submissionHash);
  if (cached) {
    console.info(
      `[evaluation] Cache hit for "${challenge.id}" (hash=${submissionHash.slice(0, 10)})`
    );
    return {
      ...cached,
      cached: true,
    };
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const hasValidKey = Boolean(apiKey && apiKey !== "your_key_here");

  if (!hasValidKey) {
    const fallback = buildFallbackEvaluation(
      challenge,
      submission,
      submissionHash
    );
    evaluationCache.set(submissionHash, fallback);
    return fallback;
  }

  const ai = new GoogleGenAI({ apiKey });

  // Attempt 1, then retry once on error, invalid JSON, or timeout
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      const result = await callGeminiOnce(ai, challenge, submission, attempt);
      const finalized: EvaluationResult = {
        ...result,
        submissionHash,
      };
      evaluationCache.set(submissionHash, finalized);
      return finalized;
    } catch {
      // Retry on attempt 1; fall through to checklist fallback after attempt 2
    }
  }

  const fallback = buildFallbackEvaluation(
    challenge,
    submission,
    submissionHash
  );
  evaluationCache.set(submissionHash, fallback);
  return fallback;
}

