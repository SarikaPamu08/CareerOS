import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type { StudentProfile } from "./recommendation.js";
import type { ReadinessReport, SubmissionForReadiness } from "./readiness.js";
import type { DemonstratedSkill, ProofSkillStatus } from "./skillStatus.js";

export interface PassportSubmissionInput extends SubmissionForReadiness {
  summary: string;
  assessmentLabel: string;
  confidence: "low" | "medium" | "high";
  githubRepoUrl: string;
  liveDemoUrl?: string;
  demonstratedSkills: DemonstratedSkill[];
}

export interface PassportSkillEntry {
  skill: string;
  evidenceNote: string;
}

export interface PassportSkillGroup {
  explanation: string;
  skills: PassportSkillEntry[];
}

export interface PublicCareerPassport {
  slug: string;
  name: string;
  stage: string;
  chosenPath: string;
  readinessScore: number;
  readinessExplanation: string;
  whatICanDo: {
    text: string;
    source: "gemini" | "template";
    label: string;
  };
  completedChallenges: {
    title: string;
    score: number;
    summary: string;
    assessmentLabel: string;
    confidence: "low" | "medium" | "high";
    projectLinks: {
      githubRepoUrl: string;
      liveDemoUrl?: string;
    };
  }[];
  skillGroups: {
    claimed: PassportSkillGroup;
    artifactBacked: PassportSkillGroup;
    evidenceVerified: PassportSkillGroup;
  };
  mismatches: string[];
}

const WhatICanDoSchema = z.object({
  whatICanDo: z.string().trim().min(20).max(600),
});

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 10000;

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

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

/**
 * Generates a "What I can do" summary strictly from accepted submission summaries
 * and demonstrated skills, falling back to a template if Gemini is unavailable or fails.
 */
async function generateWhatICanDoSummary(
  name: string,
  chosenPath: string,
  acceptedSubmissions: PassportSubmissionInput[],
  verifiedOrBackedSkills: string[]
): Promise<{ text: string; source: "gemini" | "template"; label: string }> {
  if (acceptedSubmissions.length === 0) {
    return buildTemplateWhatICanDo(
      name,
      chosenPath,
      acceptedSubmissions,
      verifiedOrBackedSkills
    );
  }

  const apiKey = process.env.GEMINI_API_KEY;
  const hasValidKey = Boolean(apiKey && apiKey !== "your_key_here");
  if (!hasValidKey) {
    return buildTemplateWhatICanDo(
      name,
      chosenPath,
      acceptedSubmissions,
      verifiedOrBackedSkills
    );
  }

  // Send Gemini ONLY the accepted evidence summaries and demonstrated skills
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

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error("Gemini passport summary timed out"));
      }, GEMINI_TIMEOUT_MS);
    });

    const response = await Promise.race([
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: JSON.stringify(evidenceOnlyPayload),
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              whatICanDo: { type: Type.STRING },
            },
            required: ["whatICanDo"],
          },
          temperature: 0.2,
          abortSignal: controller.signal,
        },
      }),
      timeoutPromise,
    ]);

    const rawText = response.text;
    if (!rawText) throw new Error("Empty Gemini response");

    const validated = WhatICanDoSchema.parse(
      JSON.parse(stripCodeFences(rawText))
    );

    return {
      text: validated.whatICanDo,
      source: "gemini",
      label: "AI-assessed evidence",
    };
  } catch (error) {
    console.warn(
      "[passport] Falling back to template 'What I can do' summary:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return buildTemplateWhatICanDo(
      name,
      chosenPath,
      acceptedSubmissions,
      verifiedOrBackedSkills
    );
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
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

  // Track highest status & evidence note per skill across accepted submissions
  const rank: Record<ProofSkillStatus, number> = {
    claimed: 1,
    "artifact-backed": 2,
    "evidence-verified": 3,
  };
  const skillMap = new Map<
    string,
    { displayName: string; status: ProofSkillStatus; evidenceNote: string }
  >();

  // 1. Seed claimed skills from student profile, roadmap skipped claims, and chosen career coreSkills
  const addClaimed = (skillName: string, note: string) => {
    const key = normalize(skillName);
    if (!skillMap.has(key)) {
      skillMap.set(key, {
        displayName: skillName,
        status: "claimed",
        evidenceNote: note,
      });
    }
  };

  for (const s of student.skills) {
    addClaimed(
      s.name,
      `Self-reported on profile (${s.level ?? "basic"}), awaiting Proof Challenge evidence.`
    );
  }
  for (const s of roadmapClaimedSkills) {
    addClaimed(
      s,
      "Claimed when skipping roadmap prerequisites — no submitted evidence yet."
    );
  }
  for (const s of coreSkills) {
    addClaimed(s, "Target path skill with no accepted Proof Challenge yet.");
  }

  // 2. Upgrade skills demonstrated in accepted submissions
  for (const sub of acceptedSubmissions) {
    for (const outcome of sub.skillStatuses) {
      const key = normalize(outcome.skill);
      const existing = skillMap.get(key);
      if (!existing || rank[outcome.status] > rank[existing.status]) {
        skillMap.set(key, {
          displayName: existing?.displayName ?? outcome.skill,
          status: outcome.status,
          evidenceNote: `${sub.challengeTitle}: ${outcome.reason}`,
        });
      }
    }
  }

  const claimed: PassportSkillEntry[] = [];
  const artifactBacked: PassportSkillEntry[] = [];
  const evidenceVerified: PassportSkillEntry[] = [];

  for (const entry of skillMap.values()) {
    const item = { skill: entry.displayName, evidenceNote: entry.evidenceNote };
    if (entry.status === "evidence-verified") {
      evidenceVerified.push(item);
    } else if (entry.status === "artifact-backed") {
      artifactBacked.push(item);
    } else {
      claimed.push(item);
    }
  }

  // Flag mismatches: e.g. student profile skills or skipped roadmap claims with no accepted evidence yet
  const mismatches: string[] = [];
  const selfClaimedWithoutProof = student.skills
    .map((s) => s.name)
    .filter((name) => {
      const entry = skillMap.get(normalize(name));
      return !entry || entry.status === "claimed";
    });

  if (selfClaimedWithoutProof.length > 0) {
    mismatches.push(
      `Claimed on profile without submitted artifact proof yet: ${selfClaimedWithoutProof.join(", ")}.`
    );
  }

  const skippedWithoutProof = roadmapClaimedSkills.filter((name) => {
    const entry = skillMap.get(normalize(name));
    return !entry || entry.status === "claimed";
  });

  if (skippedWithoutProof.length > 0) {
    mismatches.push(
      `Skipped roadmap prerequisites without submitted proof yet: ${skippedWithoutProof.join(", ")}.`
    );
  }

  const verifiedOrBackedNames = [
    ...evidenceVerified.map((s) => s.skill),
    ...artifactBacked.map((s) => s.skill),
  ];

  const whatICanDo = await generateWhatICanDoSummary(
    student.name,
    chosenPath,
    acceptedSubmissions,
    verifiedOrBackedNames
  );

  // Public completed challenges list (only public summary & project links; never raw explanation or internal IDs)
  const completedChallenges = acceptedSubmissions.map((sub) => ({
    title: sub.challengeTitle,
    score: sub.overallScore,
    summary: sub.summary,
    assessmentLabel: sub.assessmentLabel,
    confidence: sub.confidence,
    projectLinks: {
      githubRepoUrl: sub.githubRepoUrl,
      ...(sub.liveDemoUrl ? { liveDemoUrl: sub.liveDemoUrl } : {}),
    },
  }));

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
    completedChallenges,
    skillGroups: {
      claimed: {
        explanation:
          "Skills claimed on the student profile or skipped in the roadmap without submitted artifact proof yet.",
        skills: claimed,
      },
      artifactBacked: {
        explanation:
          "Skills demonstrated in at least one accepted Proof Challenge submission (score >= 40 with valid evidence).",
        skills: artifactBacked,
      },
      evidenceVerified: {
        explanation:
          "Skills verified by achieving >= 75 overall AND >= 70% on every mapped rubric criterion.",
        skills: evidenceVerified,
      },
    },
    mismatches,
  };
}
