import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type {
  CareerFitResult,
  CareerPath,
  StudentProfile,
} from "./recommendation.js";

// Zod schema to verify Gemini returns the exact JSON structure we expect
const GeminiExplanationSchema = z.object({
  whyThisFits: z.string().trim().min(20).max(600),
});

export interface CareerDiscoveryExplanation {
  whyThisFits: string;
  explanationSource: "gemini" | "fallback";
  explanationLabel: string;
}

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 10000;

/**
 * Builds a deterministic, honest fallback explanation directly from the pure score factors
 * when Gemini is unavailable, unconfigured, times out, or returns invalid output.
 */
export function buildFallbackExplanation(
  student: StudentProfile,
  career: CareerPath,
  fit: CareerFitResult
): CareerDiscoveryExplanation {
  const { skillOverlap, interestOverlap, timeAvailability } = fit.factors;

  const parts: string[] = [
    `${career.title} scores ${fit.fitScore}% for ${student.name}.`,
    skillOverlap.summary,
    interestOverlap.summary,
    timeAvailability.summary,
  ];

  return {
    whyThisFits: parts.join(" "),
    explanationSource: "fallback",
    explanationLabel: "Fallback explanation (built from fit score factors)",
  };
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

/**
 * Calls Gemini server-side for a single career path, sending only relevant student
 * fields and that career's seed data, with a strict timeout and Zod validation.
 */
async function explainSingleCareerWithGemini(
  ai: GoogleGenAI,
  student: StudentProfile,
  career: CareerPath,
  fit: CareerFitResult
): Promise<CareerDiscoveryExplanation> {
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  // Send only the student's relevant fields and this career's seed data + deterministic factors
  const promptPayload = {
    student: {
      name: student.name,
      yearOfStudy: student.yearOfStudy,
      location: student.location,
      skills: student.skills,
      interests: student.interests,
      hoursPerWeek: student.hoursPerWeek,
      budget: student.budget,
      goal: student.goal,
    },
    career: {
      id: career.id,
      title: career.title,
      coreSkills: career.coreSkills,
      entryRoles: career.entryRoles,
      typicalWork: career.typicalWork,
      firstProofChallenge: career.firstProofChallenge,
      uncertainties: career.uncertainties,
    },
    computedFit: {
      fitScore: fit.fitScore,
      skillOverlap: fit.factors.skillOverlap,
      interestOverlap: fit.factors.interestOverlap,
      timeAvailability: fit.factors.timeAvailability,
    },
  };

  const systemInstruction = [
    "You are CareerOS, an honest, practical career companion for college students.",
    "Write a short, personalized 'whyThisFits' explanation (2 to 3 sentences, plain English) for why this career path does or does not fit this student right now.",
    "STRICT RULE: Use ONLY facts explicitly present in the provided JSON (student profile, career seed data, and computedFit factors).",
    "Do NOT invent skills the student does not have, salaries, hiring guarantees, company names, or outside statistics.",
    "Mention concrete strengths and any clear skill or time gaps honestly.",
    'Return ONLY valid JSON in the shape {"whyThisFits": "..."}.',
  ].join(" ");

  try {
    // Race the SDK call against a hard timeout in case the network hangs
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error("Gemini request timed out"));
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
              whyThisFits: { type: Type.STRING },
            },
            required: ["whyThisFits"],
          },
          temperature: 0.3,
          abortSignal: controller.signal,
        },
      }),
      timeoutPromise,
    ]);

    const rawText = response.text;
    if (!rawText) {
      throw new Error("Gemini returned an empty response");
    }

    const parsedJson: unknown = JSON.parse(stripCodeFences(rawText));
    const validated = GeminiExplanationSchema.parse(parsedJson);

    return {
      whyThisFits: validated.whyThisFits,
      explanationSource: "gemini",
      explanationLabel: "AI-generated explanation",
    };
  } catch (error) {
    console.warn(
      `[discovery] Gemini fallback for "${career.id}":`,
      error instanceof Error ? error.message : "Unknown error"
    );
    return buildFallbackExplanation(student, career, fit);
  } finally {
    if (timeoutId) {
      clearTimeout(timeoutId);
    }
  }
}

/**
 * Generates personalized explanations for all scored careers, falling back cleanly
 * if GEMINI_API_KEY is missing/placeholder or if any Gemini call fails or times out.
 */
export async function generateDiscoveryExplanations(
  student: StudentProfile,
  careers: CareerPath[],
  fitResults: CareerFitResult[]
): Promise<Map<string, CareerDiscoveryExplanation>> {
  const apiKey = process.env.GEMINI_API_KEY;
  const hasValidKey = Boolean(apiKey && apiKey !== "your_key_here");

  const careerById = new Map(careers.map((c) => [c.id, c]));
  const explanations = new Map<string, CareerDiscoveryExplanation>();

  if (!hasValidKey) {
    for (const fit of fitResults) {
      const career = careerById.get(fit.careerId);
      if (career) {
        explanations.set(
          fit.careerId,
          buildFallbackExplanation(student, career, fit)
        );
      }
    }
    return explanations;
  }

  const ai = new GoogleGenAI({ apiKey });

  const results = await Promise.all(
    fitResults.map(async (fit) => {
      const career = careerById.get(fit.careerId)!;
      const explanation = await explainSingleCareerWithGemini(
        ai,
        student,
        career,
        fit
      );
      return [fit.careerId, explanation] as const;
    })
  );

  for (const [careerId, explanation] of results) {
    explanations.set(careerId, explanation);
  }

  return explanations;
}
