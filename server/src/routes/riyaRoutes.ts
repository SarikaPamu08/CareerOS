import { Router } from "express";
import { z } from "zod";
import { evaluateSubmission } from "../../services/evaluation.js";
import {
  evaluateSkillStatuses,
  stripControlChars,
} from "../../services/skillStatus.js";
import { AppError, asyncHandler, parseWithZod, sendOk } from "../http.js";
import {
  buildRiyaWorkspaceState,
  recordRiyaSubmission,
  setRiyaWeeklyActionStatus,
  toggleRiyaTask,
  updateRiyaStudent,
} from "../riyaState.js";
import { riyaSeed } from "../seedData.js";
import {
  CreateSubmissionSchema,
  submissionRateLimiter,
} from "../submissionSchemas.js";

const UpdateRiyaDiscoverySchema = z.object({
  interests: z
    .array(
      z
        .string()
        .transform((s) => stripControlChars(s).trim())
        .refine((s) => s.length >= 1 && s.length <= 40)
    )
    .min(1, "Select at least one interest to explore.")
    .max(8),
  hoursPerWeek: z
    .string()
    .transform((s) => stripControlChars(s).trim())
    .refine((s) => s.length >= 1 && s.length <= 40),
  budget: z
    .string()
    .transform((s) => stripControlChars(s).trim())
    .refine((s) => s.length >= 1 && s.length <= 80),
  streamComfort: z
    .string()
    .optional()
    .transform((s) => (s ? stripControlChars(s).trim() : undefined)),
});

const ToggleTaskSchema = z.object({
  status: z.enum(["todo", "done"]),
});

const UpdatePlanActionSchema = z.object({
  status: z.enum(["pending", "completed", "dismissed", "deferred"]),
});

export const riyaRouter = Router();

// Initial Class 10 exploration bundle (profile, 3 directions, 4-week roadmap, 1 challenge, readiness, opportunity, weekly plan)
riyaRouter.get(
  "/demo",
  asyncHandler(async (_req, res) => {
    const workspace = await buildRiyaWorkspaceState();
    sendOk(res, workspace);
  })
);

// Re-scores & re-explains Riya's 3 directions + readiness + weekly plan whenever interests/constraints change
riyaRouter.post(
  "/discovery",
  asyncHandler(async (req, res) => {
    const parsed = parseWithZod(UpdateRiyaDiscoverySchema, req.body);
    updateRiyaStudent({
      interests: parsed.interests,
      hoursPerWeek: parsed.hoursPerWeek,
      budget: parsed.budget,
      ...(parsed.streamComfort ? { streamComfort: parsed.streamComfort } : {}),
    });
    const workspace = await buildRiyaWorkspaceState();
    sendOk(res, workspace);
  })
);

// Toggles a task in Riya's 4-week exploratory roadmap
riyaRouter.patch(
  "/roadmap/tasks/:taskId",
  asyncHandler(async (req, res) => {
    const rawId = Array.isArray(req.params.taskId)
      ? req.params.taskId[0]
      : req.params.taskId;
    const taskId = (rawId ?? "").trim();
    const parsed = parseWithZod(ToggleTaskSchema, req.body);
    if (!toggleRiyaTask(taskId, parsed.status)) {
      throw new AppError(404, `Exploration task "${taskId}" not found.`);
    }
    const workspace = await buildRiyaWorkspaceState();
    sendOk(res, workspace);
  })
);

// Evaluates Riya's "Biology and Data Exploration" challenge using the shared evaluation service
riyaRouter.post(
  "/challenge/evaluate",
  submissionRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = parseWithZod(CreateSubmissionSchema, req.body);
    if (parsed.challengeId !== riyaSeed.challenge.id) {
      throw new AppError(404, `Challenge "${parsed.challengeId}" not found.`);
    }

    const evaluation = await evaluateSubmission(riyaSeed.challenge, parsed);
    const skillStatuses = evaluateSkillStatuses({
      requiredSkills: riyaSeed.challenge.requiredSkills,
      rubricCriteria: riyaSeed.challenge.rubric,
      overallScore: evaluation.overallScore,
      rubricScores: evaluation.rubricScores,
      demonstratedSkills: evaluation.demonstratedSkills,
      submission: parsed,
    });

    recordRiyaSubmission({ evaluation, skillStatuses });
    const workspace = await buildRiyaWorkspaceState();
    sendOk(res, workspace, 201);
  })
);

// Updates status on Riya's exploratory weekly plan
riyaRouter.patch(
  "/weekly-plan/actions/:id",
  asyncHandler(async (req, res) => {
    const rawId = Array.isArray(req.params.id)
      ? req.params.id[0]
      : req.params.id;
    const actionId = (rawId ?? "").trim();
    if (!actionId) throw new AppError(400, "Action id is required.");
    const parsed = parseWithZod(UpdatePlanActionSchema, req.body);
    setRiyaWeeklyActionStatus(actionId, parsed.status);
    const workspace = await buildRiyaWorkspaceState();
    sendOk(res, workspace);
  })
);
