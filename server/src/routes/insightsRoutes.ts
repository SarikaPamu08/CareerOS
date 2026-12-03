import { Router } from "express";
import { z } from "zod";
import { answerScopedAgentChat } from "../../services/agentChat.js";
import {
  buildPublicPassport,
  type PassportSubmissionInput,
} from "../../services/passport.js";
import { stripControlChars } from "../../services/skillStatus.js";
import { AppError, asyncHandler, parseWithZod, sendOk } from "../http.js";
import { createRateLimiter } from "../rateLimit.js";
import {
  activityFeedStore,
  computeCurrentReadiness,
  computeOpportunityMatches,
  getActiveRoadmap,
  getCachedWeeklyPlan,
  refreshDerivedState,
  submissionsStore,
  weeklyPlanStatusOverrides,
} from "../state.js";

const OpportunityFilterQuerySchema = z.object({
  type: z
    .enum(["internship", "hackathon", "micro-internship", "workshop"])
    .optional(),
});

const UpdateWeeklyActionSchema = z.object({
  status: z.enum(["pending", "completed", "dismissed", "deferred"]),
});

const AgentChatRequestSchema = z.object({
  message: z
    .string()
    .transform((val) => stripControlChars(val).trim())
    .refine((val) => val.length >= 1 && val.length <= 500, {
      message: "Chat message must be between 1 and 500 characters.",
    }),
});

const chatRateLimiter = createRateLimiter({
  maxRequests: 10,
  windowMs: 60_000,
  buildMessage: (secs) =>
    `Chat rate limit exceeded (max 10 messages/minute). Wait ${secs}s.`,
});

export const insightsRouter = Router();

insightsRouter.get("/readiness", (req, res) => {
  const careerIdParam =
    typeof req.query.careerId === "string" && req.query.careerId.trim()
      ? req.query.careerId.trim()
      : undefined;
  const { report } = computeCurrentReadiness(careerIdParam);
  sendOk(res, report);
});

insightsRouter.get(
  "/passport/:slug",
  asyncHandler(async (req, res) => {
    const rawSlug = Array.isArray(req.params.slug)
      ? req.params.slug[0]
      : req.params.slug;
    const slug = (rawSlug ?? "").trim().toLowerCase();
    if (slug !== "aarav") {
      throw new AppError(
        404,
        `Career Passport "${req.params.slug}" not found.`
      );
    }

    const { report, career, aarav } = computeCurrentReadiness();
    const passportSubmissions: PassportSubmissionInput[] = submissionsStore.map(
      (rec) => ({
        challengeId: rec.submission.challengeId,
        challengeTitle: rec.challengeTitle,
        targetCareers: rec.targetCareers,
        overallScore: rec.evaluation.overallScore,
        isAccepted: rec.evaluation.overallScore >= 40,
        skillStatuses: rec.skillStatuses,
        summary: rec.evaluation.summary,
        assessmentLabel: rec.evaluation.assessmentLabel,
        confidence: rec.evaluation.confidence,
        githubRepoUrl: rec.submission.githubRepoUrl,
        liveDemoUrl: rec.submission.liveDemoUrl,
        demonstratedSkills: rec.evaluation.demonstratedSkills,
      })
    );

    const passport = await buildPublicPassport({
      slug: "aarav",
      student: aarav,
      chosenPath: career.title,
      readiness: report,
      submissions: passportSubmissions,
      roadmapClaimedSkills: getActiveRoadmap()?.claimedSkills ?? [],
      coreSkills: career.coreSkills,
    });

    sendOk(res, passport);
  })
);

insightsRouter.get("/opportunities", (req, res) => {
  const rawType =
    typeof req.query.type === "string" && req.query.type.trim()
      ? req.query.type.trim().toLowerCase()
      : undefined;

  const parsedQuery = parseWithZod(OpportunityFilterQuerySchema, {
    type: rawType,
  });
  const { matches, demoNotice } = computeOpportunityMatches();
  const filtered = parsedQuery.type
    ? matches.filter((m) => m.type === parsedQuery.type)
    : matches;

  sendOk(res, { demoNotice, opportunities: filtered });
});

insightsRouter.get("/weekly-plan", (_req, res) => {
  const { weeklyPlan } = refreshDerivedState("plan fetched", false);
  sendOk(res, weeklyPlan);
});

insightsRouter.patch("/weekly-plan/actions/:id", (req, res) => {
  const rawId = Array.isArray(req.params.id) ? req.params.id[0] : req.params.id;
  const actionId = (rawId ?? "").trim();
  if (!actionId) {
    throw new AppError(400, "Action id is required.");
  }

  const parsed = parseWithZod(UpdateWeeklyActionSchema, req.body);
  const current =
    getCachedWeeklyPlan() ?? refreshDerivedState("initial", false).weeklyPlan;

  if (!current.actions.some((a) => a.id === actionId)) {
    throw new AppError(404, `Weekly plan action "${actionId}" not found.`);
  }

  weeklyPlanStatusOverrides[actionId] = parsed.status;
  const { weeklyPlan } = refreshDerivedState(
    `action "${actionId}" marked ${parsed.status}`
  );
  sendOk(res, weeklyPlan);
});

insightsRouter.get("/activity-feed", (_req, res) => {
  sendOk(res, { events: activityFeedStore.slice(0, 10) });
});

insightsRouter.post(
  "/agent/chat",
  chatRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = parseWithZod(AgentChatRequestSchema, req.body);
    const { aarav } = computeCurrentReadiness();
    const { readiness, matches, weeklyPlan } = refreshDerivedState(
      "chat context",
      false
    );

    const chatResult = await answerScopedAgentChat({
      userMessage: parsed.message,
      student: aarav,
      readiness,
      weeklyPlan,
      topOpportunities: matches.slice(0, 3),
    });

    sendOk(res, chatResult);
  })
);
