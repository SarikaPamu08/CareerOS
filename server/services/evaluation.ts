import { createHash } from "node:crypto";
import { Type } from "@google/genai";
import { z } from "zod";
import type {
  ChallengeDefinition,
  EvaluationConfidence,
  EvaluationResult,
  RubricScoreItem,
  SubmissionPayload,
} from "../../shared/types.js";
import { buildFallbackEvaluation } from "./evaluationFallback.js";
import { callGeminiJson, hasValidGeminiKey } from "./geminiClient.js";
import { normalizeText } from "./mathUtils.js";

export type {
  ChallengeDefinition,
  EvaluationConfidence,
  EvaluationResult,
  SubmissionPayload,
};
export { buildFallbackEvaluation };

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

// In-memory cache keyed by SHA-256 submission hash so repeat clicks skip Gemini calls
const evaluationCache = new Map<string, EvaluationResult>();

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

function reconcileRubricAndScore(
  challenge: ChallengeDefinition,
  raw: z.infer<typeof GeminiEvaluationSchema>
): { rubricScores: RubricScoreItem[]; overallScore: number } {
  const rawByName = new Map(
    raw.rubricScores.map((item) => [normalizeText(item.criterion), item])
  );

  const rubricScores: RubricScoreItem[] = challenge.rubric.map((criterion) => {
    const matched = rawByName.get(normalizeText(criterion.name));
    if (!matched) {
      throw new Error(
        `Gemini output omitted rubric criterion "${criterion.name}"`
      );
    }

    return {
      criterion: criterion.name,
      score: Math.max(0, Math.min(criterion.weight, Math.round(matched.score))),
      maxScore: criterion.weight,
      reason: matched.reason,
    };
  });

  // Always recompute total score from rubric criteria in code
  const overallScore = rubricScores.reduce((sum, item) => sum + item.score, 0);
  return { rubricScores, overallScore };
}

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
    return { ...cached, cached: true };
  }

  if (!hasValidGeminiKey()) {
    const fallback = buildFallbackEvaluation(
      challenge,
      submission,
      submissionHash
    );
    evaluationCache.set(submissionHash, fallback);
    return fallback;
  }

  const promptPayload = {
    challengeTitle: challenge.title,
    requiredSkills: challenge.requiredSkills,
    rubric: challenge.rubric.map((c) => ({
      name: c.name,
      maxScore: c.weight,
      zeroMarks: c.zeroMarks,
      halfMarks: c.halfMarks,
      fullMarks: c.fullMarks,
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
    const validated = await callGeminiJson({
      label: `evaluation:${challenge.id}`,
      systemInstruction,
      contents: JSON.stringify(promptPayload),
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
          confidence: { type: Type.STRING, enum: ["low", "medium", "high"] },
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
      zodSchema: GeminiEvaluationSchema,
      temperature: 0.2,
      timeoutMs: 12000,
      retries: 1,
    });

    const { rubricScores, overallScore } = reconcileRubricAndScore(
      challenge,
      validated
    );

    const finalized: EvaluationResult = {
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
      submissionHash,
    };

    evaluationCache.set(submissionHash, finalized);
    return finalized;
  } catch {
    const fallback = buildFallbackEvaluation(
      challenge,
      submission,
      submissionHash
    );
    evaluationCache.set(submissionHash, fallback);
    return fallback;
  }
}
