import { GoogleGenAI, Type } from "@google/genai";
import { z } from "zod";
import type { OpportunityMatchResult } from "./matching.js";
import type { ReadinessReport } from "./readiness.js";
import type { StudentProfile } from "./recommendation.js";
import type { WeeklyPlan } from "./weeklyPlan.js";

const ChatOutputSchema = z.object({
  reply: z.string().trim().min(1).max(1200),
});

export interface AgentChatContext {
  userMessage: string;
  student: StudentProfile;
  readiness: ReadinessReport;
  weeklyPlan: WeeklyPlan;
  topOpportunities: OpportunityMatchResult[];
}

export interface AgentChatResponse {
  reply: string;
  source: "gemini" | "fallback";
  label: string;
}

const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-2.5-flash";
const GEMINI_TIMEOUT_MS = 10000;

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

function buildFallbackChatReply(context: AgentChatContext): AgentChatResponse {
  const { readiness, weeklyPlan, topOpportunities } = context;
  const topAction = weeklyPlan.actions.find((a) => a.status === "pending") ?? weeklyPlan.actions[0];
  const topOpp = topOpportunities[0];

  const parts = [
    `AI chat is currently in fallback mode.`,
    `Your current ${readiness.careerTitle} readiness is ${readiness.totalScore}% (biggest gap: ${weeklyPlan.topReadinessGap.label} at ${weeklyPlan.topReadinessGap.value}%).`,
    topAction ? `Top weekly action: ${topAction.title}.` : "",
    topOpp
      ? `Top matched opportunity: ${topOpp.title} at ${topOpp.organization} (${topOpp.fitScore}% match, deadline ${topOpp.deadline}).`
      : "",
  ].filter(Boolean);

  return {
    reply: parts.join(" "),
    source: "fallback",
    label: "Fallback reply (built from your current plan)",
  };
}

/**
 * Answers student questions using ONLY:
 * 1. Student profile summary
 * 2. Readiness explanations
 * 3. Current weekly plan
 * 4. Top 3 matched opportunities
 */
export async function answerScopedAgentChat(
  context: AgentChatContext
): Promise<AgentChatResponse> {
  const apiKey = process.env.GEMINI_API_KEY;
  const hasValidKey = Boolean(apiKey && apiKey !== "your_key_here");
  if (!hasValidKey) {
    return buildFallbackChatReply(context);
  }

  // Build strictly scoped context (never full logs, raw submission text, or all 10 opportunities)
  const scopedContext = {
    studentProfileSummary: {
      name: context.student.name,
      yearOfStudy: context.student.yearOfStudy,
      location: context.student.location,
      hoursPerWeek: context.student.hoursPerWeek,
      goal: context.student.goal,
      skills: context.student.skills,
      interests: context.student.interests,
    },
    readiness: {
      careerTitle: context.readiness.careerTitle,
      totalScore: context.readiness.totalScore,
      explanation: context.readiness.explanation,
      components: context.readiness.components.map((c) => ({
        label: c.label,
        value: c.value,
        why: c.why,
        topAction: c.topAction,
      })),
    },
    weeklyPlan: {
      topReadinessGap: context.weeklyPlan.topReadinessGap,
      actions: context.weeklyPlan.actions.map((a) => ({
        title: a.title,
        reason: a.reason,
        expectedImpact: a.expectedImpact,
        status: a.status,
      })),
    },
    top3Opportunities: context.topOpportunities.slice(0, 3).map((opp) => ({
      title: opp.title,
      organization: opp.organization,
      type: opp.type,
      fitScore: opp.fitScore,
      explanation: opp.explanation,
      missingRequirements: opp.missingRequirements,
      deadline: opp.deadline,
    })),
  };

  const systemInstruction = [
    "You are CareerOS Companion, a focused career assistant for a college student.",
    "STRICT SCOPE RULE: Answer ONLY using facts explicitly present in the provided JSON context (studentProfileSummary, readiness, weeklyPlan, top3Opportunities).",
    'If the user asks for information not contained in that context, reply: "I don\'t have that information."',
    "Be concise, practical, and honest. Do not invent skills, deadlines, companies, or scores.",
    'Return ONLY valid JSON: {"reply": "..."}.',
  ].join(" ");

  const ai = new GoogleGenAI({ apiKey });
  const controller = new AbortController();
  let timeoutId: ReturnType<typeof setTimeout> | undefined;

  try {
    const timeoutPromise = new Promise<never>((_, reject) => {
      timeoutId = setTimeout(() => {
        controller.abort();
        reject(new Error("Gemini chat timed out"));
      }, GEMINI_TIMEOUT_MS);
    });

    const response = await Promise.race([
      ai.models.generateContent({
        model: GEMINI_MODEL,
        contents: JSON.stringify({
          context: scopedContext,
          studentQuestion: context.userMessage,
        }),
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: { type: Type.STRING },
            },
            required: ["reply"],
          },
          temperature: 0.2,
          abortSignal: controller.signal,
        },
      }),
      timeoutPromise,
    ]);

    const rawText = response.text;
    if (!rawText) throw new Error("Empty Gemini chat response");

    const validated = ChatOutputSchema.parse(
      JSON.parse(stripCodeFences(rawText))
    );

    return {
      reply: validated.reply,
      source: "gemini",
      label: "AI-generated reply (scoped context)",
    };
  } catch (error) {
    console.warn(
      "[agent-chat] Falling back to simple reply:",
      error instanceof Error ? error.message : "Unknown error"
    );
    return buildFallbackChatReply(context);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
}

