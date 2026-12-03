import { Type } from "@google/genai";
import { z } from "zod";
import { callGeminiJson, hasValidGeminiKey } from "./geminiClient.js";
import type {
  CareerFitResult,
  CareerPath,
  StudentProfile,
} from "./recommendation.js";

const GeminiExplanationSchema = z.object({
  whyThisFits: z.string().trim().min(20).max(600),
});

export interface CareerDiscoveryExplanation {
  whyThisFits: string;
  explanationSource: "gemini" | "fallback";
  explanationLabel: string;
}

export function buildFallbackExplanation(
  student: StudentProfile,
  career: CareerPath,
  fit: CareerFitResult
): CareerDiscoveryExplanation {
  const { skillOverlap, interestOverlap, timeAvailability } = fit.factors;
  const isExplorer = student.id === "riya";
  const suffix = isExplorer
    ? "Exploratory & reversible preview only — this never locks you into MPC or BiPC."
    : "";

  return {
    whyThisFits: [
      `${career.title} scores ${fit.fitScore}% for ${student.name}.`,
      skillOverlap.summary,
      interestOverlap.summary,
      timeAvailability.summary,
      suffix,
    ]
      .filter(Boolean)
      .join(" "),
    explanationSource: "fallback",
    explanationLabel: isExplorer
      ? "Fallback exploratory explanation (reversible, built from fit factors)"
      : "Fallback explanation (built from fit score factors)",
  };
}

async function explainSingleCareer(
  student: StudentProfile,
  career: CareerPath,
  fit: CareerFitResult
): Promise<CareerDiscoveryExplanation> {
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

  const isExplorer = student.id === "riya";
  const systemInstruction = [
    "You are CareerOS, an honest, practical career companion for students.",
    "Write a short, personalized 'whyThisFits' explanation (2 to 3 sentences, plain English) for why this pathway does or does not fit this student right now.",
    "STRICT RULE: Use ONLY facts explicitly present in the provided JSON (student profile, career seed data, and computedFit factors).",
    "Do NOT invent skills the student does not have, salaries, hiring guarantees, company names, or outside statistics.",
    isExplorer
      ? "This student just completed Class 10 and is unsure between MPC and BiPC. NEVER recommend a final stream; frame everything as exploratory and reversible."
      : "",
    "Mention concrete strengths and any clear skill or time gaps honestly.",
    'Return ONLY valid JSON in the shape {"whyThisFits": "..."}.',
  ]
    .filter(Boolean)
    .join(" ");

  try {
    const validated = await callGeminiJson({
      label: `discovery:${career.id}`,
      systemInstruction,
      contents: JSON.stringify(promptPayload),
      responseSchema: {
        type: Type.OBJECT,
        properties: { whyThisFits: { type: Type.STRING } },
        required: ["whyThisFits"],
      },
      zodSchema: GeminiExplanationSchema,
      temperature: 0.3,
      timeoutMs: 10000,
    });

    return {
      whyThisFits: validated.whyThisFits,
      explanationSource: "gemini",
      explanationLabel: isExplorer
        ? "AI-generated exploratory explanation (reversible)"
        : "AI-generated explanation",
    };
  } catch {
    return buildFallbackExplanation(student, career, fit);
  }
}

export async function generateDiscoveryExplanations(
  student: StudentProfile,
  careers: CareerPath[],
  fitResults: CareerFitResult[]
): Promise<Map<string, CareerDiscoveryExplanation>> {
  const careerById = new Map(careers.map((c) => [c.id, c]));
  const explanations = new Map<string, CareerDiscoveryExplanation>();

  if (!hasValidGeminiKey()) {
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

  const results = await Promise.all(
    fitResults.map(async (fit) => {
      const career = careerById.get(fit.careerId)!;
      return [
        fit.careerId,
        await explainSingleCareer(student, career, fit),
      ] as const;
    })
  );

  for (const [careerId, explanation] of results) {
    explanations.set(careerId, explanation);
  }

  return explanations;
}
