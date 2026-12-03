import { Type } from "@google/genai";
import { z } from "zod";
import type {
  DemonstratedSkill,
  PublicCareerPassport,
  ReadinessReport,
  StudentProfile,
} from "../../shared/types.js";
import { callGeminiJson, hasValidGeminiKey } from "./geminiClient.js";
import { buildPassportSkillGroupsAndMismatches } from "./passportSkills.js";
import type { SubmissionForReadiness } from "./readiness.js";

export type { PublicCareerPassport };

export interface PassportSubmissionInput extends SubmissionForReadiness {
  summary: string;
  assessmentLabel: string;
  confidence: "low" | "medium" | "high";
  githubRepoUrl: string;
  liveDemoUrl?: string;
  demonstratedSkills: DemonstratedSkill[];
}

const WhatICanDoSchema = z.object({
  whatICanDo: z.string().trim().min(20).max(600),
});

function buildTemplateWhatICanDo(
  name: string,
  chosenPath: string,
  acceptedSubmissions: PassportSubmissionInput[],
  verifiedOrBackedSkills: string[]
): { text: string; source: "template"; label: string } {
  if (acceptedSubmissions.length === 0) {
    return {
      text: `${name} is building a ${chosenPath} portfolio and has not completed an accepted Proof Challenge submission yet. Complete a challenge in the Proof Challenge Studio to turn claimed skills into artifact-backed proof.`,
      source: "template",
      label: "Template summary (no accepted evidence yet)",
    };
  }

  const skillText =
    verifiedOrBackedSkills.length > 0
      ? verifiedOrBackedSkills.join(", ")
      : "applied data analysis";
  const challengeTitles = acceptedSubmissions
    .map((s) => s.challengeTitle)
    .join(", ");

  return {
    text: `Based on submitted Proof Challenge work (${challengeTitles}), ${name} has demonstrated practical capability in ${skillText} for ${chosenPath} tasks.`,
    source: "template",
    label: "Template summary (built from submitted evidence)",
  };
}

async function generateWhatICanDoSummary(
  name: string,
  chosenPath: string,
  acceptedSubmissions: PassportSubmissionInput[],
  verifiedOrBackedSkills: string[]
): Promise<{ text: string; source: "gemini" | "template"; label: string }> {
  if (acceptedSubmissions.length === 0 || !hasValidGeminiKey()) {
    return buildTemplateWhatICanDo(
      name,
      chosenPath,
      acceptedSubmissions,
      verifiedOrBackedSkills
    );
  }

  const evidenceOnlyPayload = {
    studentName: name,
    targetRole: chosenPath,
    acceptedEvidence: acceptedSubmissions.map((sub) => ({
      challenge: sub.challengeTitle,
      evaluationSummary: sub.summary,
      demonstratedSkills: sub.demonstratedSkills,
    })),
  };

  const systemInstruction = [
    "You are writing a concise 2-3 sentence 'What I can do' capability summary for a student's public Career Passport.",
    "STRICT RULE: Use ONLY facts explicitly present in the provided evaluation summaries and demonstratedSkills.",
    "Do NOT invent any extra skills, tools, job titles, companies, metrics, or claims not supported by the submitted evidence.",
    'Return ONLY valid JSON: {"whatICanDo": "..."}.',
  ].join(" ");

  try {
    const validated = await callGeminiJson({
      label: "passport:what-i-can-do",
      systemInstruction,
      contents: JSON.stringify(evidenceOnlyPayload),
      responseSchema: {
        type: Type.OBJECT,
        properties: { whatICanDo: { type: Type.STRING } },
        required: ["whatICanDo"],
      },
      zodSchema: WhatICanDoSchema,
      temperature: 0.2,
      timeoutMs: 10000,
    });

    return {
      text: validated.whatICanDo,
      source: "gemini",
      label: "AI-assessed evidence",
    };
  } catch {
    return buildTemplateWhatICanDo(
      name,
      chosenPath,
      acceptedSubmissions,
      verifiedOrBackedSkills
    );
  }
}

/**
 * Builds the sanitized public Career Passport. Never exposes internal IDs,
 * raw submission explanation text, or private student fields.
 */
export async function buildPublicPassport(params: {
  slug: string;
  student: StudentProfile;
  chosenPath: string;
  readiness: ReadinessReport;
  submissions: PassportSubmissionInput[];
  roadmapClaimedSkills: string[];
  coreSkills: string[];
}): Promise<PublicCareerPassport> {
  const {
    slug,
    student,
    chosenPath,
    readiness,
    submissions,
    roadmapClaimedSkills,
    coreSkills,
  } = params;

  const acceptedSubmissions = submissions.filter((s) => s.isAccepted);
  const { skillGroups, mismatches, verifiedOrBackedNames } =
    buildPassportSkillGroupsAndMismatches({
      student,
      acceptedSubmissions,
      roadmapClaimedSkills,
      coreSkills,
    });

  const whatICanDo = await generateWhatICanDoSummary(
    student.name,
    chosenPath,
    acceptedSubmissions,
    verifiedOrBackedNames
  );

  const stage = [student.yearOfStudy, student.location]
    .filter(Boolean)
    .join(" • ");

  return {
    slug,
    name: student.name,
    stage: stage || "Student",
    chosenPath,
    readinessScore: readiness.totalScore,
    readinessExplanation: readiness.explanation,
    whatICanDo,
    completedChallenges: acceptedSubmissions.map((sub) => ({
      title: sub.challengeTitle,
      score: sub.overallScore,
      summary: sub.summary,
      assessmentLabel: sub.assessmentLabel,
      confidence: sub.confidence,
      projectLinks: {
        githubRepoUrl: sub.githubRepoUrl,
        ...(sub.liveDemoUrl ? { liveDemoUrl: sub.liveDemoUrl } : {}),
      },
    })),
    skillGroups,
    mismatches,
  };
}
