import { Router } from "express";
import { z } from "zod";
import type { PersonalizedRoadmap, TaskStatus } from "../../../shared/types.js";
import { parseWeeklyHours } from "../../services/recommendation.js";
import {
  adaptRoadmapToStudent,
  claimSkippedPrerequisites,
  findMissingPrerequisites,
  recalculateRoadmapProgress,
} from "../../services/roadmap.js";
import { AppError, parseWithZod, sendOk } from "../http.js";
import { aaravSeed, templatesFile } from "../seedData.js";
import {
  getActiveRoadmap,
  refreshDerivedState,
  setActiveRoadmap,
} from "../state.js";

const CreateRoadmapSchema = z.object({
  careerId: z.string().trim().min(1, "careerId is required"),
  weeklyHours: z.number().min(1).max(60).optional(),
  currentWeek: z.number().int().min(1).max(8).optional(),
});

const TaskIdParamSchema = z.object({
  id: z.string().trim().min(1, "Task id is required"),
});

const UpdateTaskStatusSchema = z.object({
  status: z.enum(["todo", "done"]),
});

const UpdateAvailabilitySchema = z.object({
  weeklyHours: z
    .number()
    .min(1, "Weekly hours must be at least 1")
    .max(60, "Weekly hours must be 60 or less"),
  currentWeek: z.number().int().min(1).max(8).optional(),
});

const StartWeek5Schema = z.object({
  bypassPrerequisites: z.boolean().optional(),
});

function collectTaskStatuses(
  roadmap: PersonalizedRoadmap
): Record<string, TaskStatus> {
  const statuses: Record<string, TaskStatus> = {};
  for (const week of roadmap.weeks) {
    for (const task of week.tasks) {
      statuses[task.id] = task.status;
    }
  }
  return statuses;
}

function requireActiveRoadmap(): PersonalizedRoadmap {
  const current = getActiveRoadmap();
  if (!current) {
    throw new AppError(
      404,
      "No active roadmap found. Choose a career path first."
    );
  }
  return current;
}

export const roadmapRouter = Router();

roadmapRouter.post("/roadmap", (req, res) => {
  const parsed = parseWithZod(CreateRoadmapSchema, req.body);
  const template = templatesFile.templates.find(
    (t) => t.careerId === parsed.careerId
  );
  if (!template) {
    throw new AppError(
      404,
      `No roadmap template found for careerId "${parsed.careerId}".`
    );
  }

  const weeklyHours =
    parsed.weeklyHours ?? parseWeeklyHours(aaravSeed.hoursPerWeek);
  const created = adaptRoadmapToStudent(
    template,
    weeklyHours,
    parsed.currentWeek ?? 1
  );
  setActiveRoadmap(created);
  refreshDerivedState("roadmap created");

  sendOk(res, created, 201);
});

roadmapRouter.patch("/roadmap/tasks/:id", (req, res) => {
  const params = parseWithZod(TaskIdParamSchema, req.params);
  const body = parseWithZod(UpdateTaskStatusSchema, req.body);
  const active = requireActiveRoadmap();

  const updated = recalculateRoadmapProgress(active, params.id, body.status);
  if (!updated.found) {
    throw new AppError(404, `Task "${params.id}" not found in active roadmap.`);
  }

  setActiveRoadmap(updated.roadmap);
  refreshDerivedState(`task ${params.id} marked ${body.status}`);
  sendOk(res, updated.roadmap);
});

roadmapRouter.patch("/roadmap/availability", (req, res) => {
  const body = parseWithZod(UpdateAvailabilitySchema, req.body);
  const active = requireActiveRoadmap();
  const template = templatesFile.templates.find(
    (t) => t.careerId === active.careerId
  );
  if (!template) {
    throw new AppError(404, "Roadmap template not found.");
  }

  const nextRoadmap = adaptRoadmapToStudent(
    template,
    body.weeklyHours,
    body.currentWeek ?? active.currentWeek,
    collectTaskStatuses(active),
    {
      week5ChallengeStarted: active.week5ChallengeStarted,
      claimedSkills: active.claimedSkills,
    }
  );

  setActiveRoadmap(nextRoadmap);
  refreshDerivedState("weekly availability updated");
  sendOk(res, nextRoadmap);
});

roadmapRouter.post("/roadmap/week5/start", (req, res) => {
  const body = parseWithZod(StartWeek5Schema, req.body ?? {});
  const active = requireActiveRoadmap();

  const missingPrerequisites = findMissingPrerequisites(
    active.weeks,
    active.prerequisitesMap,
    5
  );

  if (missingPrerequisites.hasMissing && !body.bypassPrerequisites) {
    sendOk(res, {
      started: false,
      missingPrerequisites,
      roadmap: active,
    });
    return;
  }

  const nextRoadmap =
    missingPrerequisites.hasMissing && body.bypassPrerequisites
      ? claimSkippedPrerequisites(active, 5)
      : { ...active, week5ChallengeStarted: true };

  setActiveRoadmap(nextRoadmap);
  refreshDerivedState("Week 5 prerequisite check");

  sendOk(res, {
    started: true,
    missingPrerequisites,
    roadmap: nextRoadmap,
  });
});
