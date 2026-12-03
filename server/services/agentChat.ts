import { Type } from "@google/genai";
import { z } from "zod";
import type {
  AgentChatResponse,
  OpportunityMatchResult,
  ReadinessReport,
  StudentProfile,
  WeeklyPlan,
} from "../../shared/types.js";
import { callGeminiJson, hasValidGeminiKey } from "./geminiClient.js";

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

function buildFallbackChatReply(context: AgentChatContext): AgentChatResponse {
  const { readiness, weeklyPlan, topOpportunities } = context;
  const topAction =
    weeklyPlan.actions.find((a) => a.status === "pending") ??
    weeklyPlan.actions[0];
  const topOpp = topOpportunities[0];

  const parts = [
    "AI chat is currently in fallback mode.",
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
 * Answers student questions using ONLY profile summary, readiness explanations,
 * current weekly plan, and top 3 matched opportunities.
 */
export async function answerScopedAgentChat(
  context: AgentChatContext
): Promise<AgentChatResponse> {
  if (!hasValidGeminiKey()) {
    return buildFallbackChatReply(context);
  }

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

  try {
    const validated = await callGeminiJson({
      label: "agent-chat",
      systemInstruction,
      contents: JSON.stringify({
        context: scopedContext,
        studentQuestion: context.userMessage,
      }),
      responseSchema: {
        type: Type.OBJECT,
        properties: { reply: { type: Type.STRING } },
        required: ["reply"],
      },
      zodSchema: ChatOutputSchema,
      temperature: 0.2,
      timeoutMs: 10000,
    });

    return {
      reply: validated.reply,
      source: "gemini",
      label: "AI-generated reply (scoped context)",
    };
  } catch {
    return buildFallbackChatReply(context);
  }
}
