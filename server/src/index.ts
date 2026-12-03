import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { z } from "zod";
import {
  parseWeeklyHours,
  scoreAllCareers,
  scoreCareerFit,
  type CareerPath,
  type StudentProfile,
} from "../services/recommendation.js";
import { generateDiscoveryExplanations } from "../services/geminiDiscovery.js";
import {
  adaptRoadmapToStudent,
  claimSkippedPrerequisites,
  findMissingPrerequisites,
  recalculateRoadmapProgress,
  type PersonalizedRoadmap,
  type RoadmapTemplate,
  type TaskStatus,
} from "../services/roadmap.js";
import {
  evaluateSubmission,
  type ChallengeDefinition,
  type EvaluationResult,
  type SubmissionPayload,
} from "../services/evaluation.js";
import {
  evaluateSkillStatuses,
  isValidHttpUrl,
  stripControlChars,
  type SkillStatusOutcome,
} from "../services/skillStatus.js";
import {
  calculateReadiness,
  type ReadinessReport,
  type SubmissionForReadiness,
} from "../services/readiness.js";
import {
  buildPublicPassport,
  type PassportSubmissionInput,
} from "../services/passport.js";
import {
  matchOpportunities,
  type OpportunityDefinition,
  type OpportunityMatchResult,
} from "../services/matching.js";
import {
  generateWeeklyPlan,
  type WeeklyActionStatus,
  type WeeklyPlan,
} from "../services/weeklyPlan.js";
import { answerScopedAgentChat } from "../services/agentChat.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load root .env file regardless of whether running via tsx (src/) or compiled JS (dist/src/)
for (const candidate of [
  path.resolve(__dirname, "../../.env"),
  path.resolve(__dirname, "../../../.env"),
]) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

// Resolve server/data directory reliably in both dev and compiled build
function resolveDataDir(): string {
  for (const candidate of [
    path.resolve(__dirname, "../data"),
    path.resolve(__dirname, "../../data"),
    path.resolve(process.cwd(), "data"),
    path.resolve(process.cwd(), "server/data"),
  ]) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("Could not locate server/data directory");
}

const DATA_DIR = resolveDataDir();

// Resolve built React client directory (client/dist) for single-service deployment
function resolveClientDistDir(): string | null {
  for (const candidate of [
    path.resolve(__dirname, "../../../client/dist"), // from compiled server/dist/src/index.js
    path.resolve(__dirname, "../../client/dist"), // from tsx server/src/index.ts
    path.resolve(process.cwd(), "../client/dist"), // when cwd is server/
    path.resolve(process.cwd(), "client/dist"), // when cwd is project root
  ]) {
    if (fs.existsSync(path.join(candidate, "index.html"))) {
      return candidate;
    }
  }
  return null;
}

function loadJsonFile<T>(filename: string): T {
  const filePath = path.join(DATA_DIR, filename);
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

interface CareersSeedFile {
  _demoNotice: string;
  careers: CareerPath[];
}

interface DemoStudentSeedFile extends StudentProfile {
  _demoNotice: string;
}

interface RoadmapTemplatesSeedFile {
  _demoNotice: string;
  templates: RoadmapTemplate[];
}

interface ChallengesSeedFile {
  _demoNotice: string;
  challenges: ChallengeDefinition[];
}

interface OpportunitiesSeedFile {
  _demoNotice: string;
  opportunities: OpportunityDefinition[];
}

// Request validation schemas using Zod
const StudentSkillSchema = z.object({
  name: z.string().trim().min(1, "Skill name is required"),
  level: z.string().trim().optional(),
});

const StudentProfileSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(1, "Student name is required"),
  age: z.number().int().positive().optional(),
  yearOfStudy: z.string().trim().optional(),
  location: z.string().trim().optional(),
  skills: z.array(StudentSkillSchema).min(1, "At least one skill is required"),
  interests: z
    .array(z.string().trim().min(1))
    .min(1, "At least one interest is required"),
  hoursPerWeek: z.string().trim().min(1, "Weekly hours are required"),
  budget: z.string().trim().optional(),
  goal: z.string().trim().optional(),
});

const DiscoveryRequestSchema = z
  .object({
    studentId: z.literal("aarav").optional(),
    student: StudentProfileSchema.optional(),
  })
  .refine((body) => Boolean(body.studentId || body.student), {
    message:
      'Request body must include either "studentId": "aarav" or a "student" profile object.',
  });

// Step 3: Zod schemas for roadmap creation and updates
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

// Step 6: Zod schemas for weekly plan actions and scoped chat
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

// Step 4: Submission validation with control-character stripping and http/https URL checks
const httpUrlSchema = z
  .string()
  .transform((val) => stripControlChars(val).trim())
  .refine((val) => val.length <= 500, {
    message: "URL must be 500 characters or fewer.",
  })
  .refine((val) => isValidHttpUrl(val), {
    message: "URL must start with http:// or https:// and be valid.",
  });

const optionalHttpUrlSchema = z
  .string()
  .optional()
  .transform((val) => {
    if (!val) return undefined;
    const cleaned = stripControlChars(val).trim();
    return cleaned.length > 0 ? cleaned : undefined;
  })
  .refine((val) => val === undefined || val.length <= 500, {
    message: "Live demo URL must be 500 characters or fewer.",
  })
  .refine((val) => val === undefined || isValidHttpUrl(val), {
    message: "Live demo URL must start with http:// or https:// and be valid.",
  });

const CreateSubmissionSchema = z.object({
  challengeId: z
    .string()
    .transform((val) => stripControlChars(val).trim())
    .refine((val) => val.length >= 1 && val.length <= 100, {
      message: "challengeId is required (max 100 characters).",
    }),
  githubRepoUrl: httpUrlSchema,
  liveDemoUrl: optionalHttpUrlSchema,
  explanation: z
    .string()
    .transform((val) => stripControlChars(val).trim())
    .refine((val) => val.length >= 100, {
      message: "Explanation must be at least 100 characters.",
    })
    .refine((val) => val.length <= 5000, {
      message: "Explanation must be 5000 characters or fewer.",
    }),
  screenshotsDescription: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const cleaned = stripControlChars(val).trim();
      return cleaned.length > 0 ? cleaned : undefined;
    })
    .refine((val) => val === undefined || val.length <= 2000, {
      message: "Screenshots description must be 2000 characters or fewer.",
    }),
});

interface StoredSubmissionRecord {
  submissionId: string;
  submittedAt: string;
  sessionId: string;
  challengeTitle: string;
  targetCareers: string[];
  submission: SubmissionPayload;
  evaluation: EvaluationResult;
  skillStatuses: SkillStatusOutcome[];
}

// In-memory submission history and per-session rate limiter (5 requests per minute)
const submissionsStore: StoredSubmissionRecord[] = [];
const submissionRateLimitMap = new Map<string, number[]>();
const SUBMISSION_LIMIT_PER_MINUTE = 5;
const RATE_LIMIT_WINDOW_MS = 60_000;

function toReadinessSubmissions(
  records: StoredSubmissionRecord[]
): SubmissionForReadiness[] {
  return records.map((rec) => ({
    challengeId: rec.submission.challengeId,
    challengeTitle: rec.challengeTitle,
    targetCareers: rec.targetCareers,
    overallScore: rec.evaluation.overallScore,
    isAccepted: rec.evaluation.overallScore >= 40,
    skillStatuses: rec.skillStatuses,
  }));
}

function computeCurrentReadiness(careerId?: string): {
  report: ReadinessReport;
  career: CareerPath;
  aarav: DemoStudentSeedFile;
} {
  const aarav = loadJsonFile<DemoStudentSeedFile>("student-aarav.json");
  const careersSeed = loadJsonFile<CareersSeedFile>("careers.json");
  const templatesFile = loadJsonFile<RoadmapTemplatesSeedFile>(
    "roadmap-templates.json"
  );

  const chosenId = careerId || activeRoadmap?.careerId || "data-analyst";
  const career =
    careersSeed.careers.find((c) => c.id === chosenId) ??
    careersSeed.careers[0];

  const fit = scoreCareerFit(aarav, career);
  const template = templatesFile.templates.find(
    (t) => t.careerId === career.id
  );
  const studentWeeklyHours =
    activeRoadmap?.weeklyHours ?? parseWeeklyHours(aarav.hoursPerWeek);
  const roadmapBaseWeeklyHours = template?.baseWeeklyHours ?? 7;

  const report = calculateReadiness({
    career,
    interestFactor: fit.factors.interestOverlap,
    studentWeeklyHours,
    roadmapBaseWeeklyHours,
    submissions: toReadinessSubmissions(submissionsStore),
  });

  return { report, career, aarav };
}

function checkSubmissionRateLimit(sessionId: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const recent = (submissionRateLimitMap.get(sessionId) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );

  if (recent.length >= SUBMISSION_LIMIT_PER_MINUTE) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000)
    );
    submissionRateLimitMap.set(sessionId, recent);
    return { allowed: false, retryAfterSeconds };
  }

  recent.push(now);
  submissionRateLimitMap.set(sessionId, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

// In-memory roadmap state for the demo session
let activeRoadmap: PersonalizedRoadmap | null = null;

// Step 6: In-memory activity feed, weekly plan overrides, and chat rate limiter
export interface ActivityFeedEvent {
  id: string;
  timestamp: string;
  eventType:
    | "submission_evaluated"
    | "skills_artifact_backed"
    | "top_gap_changed"
    | "opportunities_rematched"
    | "weekly_plan_regenerated";
  message: string;
}

const activityFeedStore: ActivityFeedEvent[] = [];
const weeklyPlanStatusOverrides: Record<string, WeeklyActionStatus> = {};
let lastTopGapKey: string | null = null;
let cachedOpportunities: OpportunityMatchResult[] = [];
let cachedWeeklyPlan: WeeklyPlan | null = null;

const chatRateLimitMap = new Map<string, number[]>();
const CHAT_LIMIT_PER_MINUTE = 10;

function checkChatRateLimit(sessionId: string): {
  allowed: boolean;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  const recent = (chatRateLimitMap.get(sessionId) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (recent.length >= CHAT_LIMIT_PER_MINUTE) {
    const oldest = recent[0];
    const retryAfterSeconds = Math.max(
      1,
      Math.ceil((RATE_LIMIT_WINDOW_MS - (now - oldest)) / 1000)
    );
    chatRateLimitMap.set(sessionId, recent);
    return { allowed: false, retryAfterSeconds };
  }
  recent.push(now);
  chatRateLimitMap.set(sessionId, recent);
  return { allowed: true, retryAfterSeconds: 0 };
}

function logActivityEvent(
  eventType: ActivityFeedEvent["eventType"],
  message: string
): void {
  activityFeedStore.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    eventType,
    message,
  });
  // Keep latest 50 events in memory (API returns latest 10)
  if (activityFeedStore.length > 50) {
    activityFeedStore.length = 50;
  }
}

function computeOpportunityMatches(careerId?: string): {
  matches: OpportunityMatchResult[];
  demoNotice: string;
} {
  const { career, aarav } = computeCurrentReadiness(careerId);
  const oppsFile = loadJsonFile<OpportunitiesSeedFile>("opportunities.json");
  const effectiveStudent: StudentProfile = activeRoadmap
    ? { ...aarav, hoursPerWeek: `${activeRoadmap.weeklyHours} hrs/week` }
    : aarav;

  const matches = matchOpportunities({
    student: effectiveStudent,
    chosenCareerId: career.id,
    submissions: toReadinessSubmissions(submissionsStore),
    opportunities: oppsFile.opportunities,
  });

  return { matches, demoNotice: oppsFile._demoNotice };
}

function refreshDerivedState(reason: string, logMatchAndPlan = true): {
  readiness: ReadinessReport;
  matches: OpportunityMatchResult[];
  weeklyPlan: WeeklyPlan;
} {
  const { report } = computeCurrentReadiness();
  const { matches } = computeOpportunityMatches();
  const plan = generateWeeklyPlan({
    readiness: report,
    roadmap: activeRoadmap,
    opportunities: matches,
    statusOverrides: weeklyPlanStatusOverrides,
  });

  if (lastTopGapKey && lastTopGapKey !== plan.topReadinessGap.key) {
    logActivityEvent(
      "top_gap_changed",
      `Top readiness gap shifted to ${plan.topReadinessGap.label} (${plan.topReadinessGap.value}%).`
    );
  }
  lastTopGapKey = plan.topReadinessGap.key;

  cachedOpportunities = matches;
  cachedWeeklyPlan = plan;

  if (logMatchAndPlan) {
    const topMatch = matches[0];
    logActivityEvent(
      "opportunities_rematched",
      `Opportunities re-matched (${reason}); top match: ${topMatch?.title ?? "N/A"} (${topMatch?.fitScore ?? 0}%).`
    );
    logActivityEvent(
      "weekly_plan_regenerated",
      `Weekly plan regenerated (${reason}) prioritizing ${plan.topReadinessGap.label}.`
    );
  }

  return { readiness: report, matches, weeklyPlan: plan };
}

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

const app = express();
const PORT = Number(process.env.PORT) || 3000;

app.use(cors());
app.use(express.json());

// Health-check route to verify the backend is running and .env is loaded
app.get("/api/health", (_req, res) => {
  const hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY !== "your_key_here"
  );

  res.json({
    status: "ok",
    service: "CareerOS API",
    geminiKeyConfigured: hasGeminiKey,
    timestamp: new Date().toISOString(),
  });
});

// Returns Aarav's DEMO DATA seed profile so the UI can display it right away
app.get("/api/demo/student", (_req, res) => {
  const aarav = loadJsonFile<DemoStudentSeedFile>("student-aarav.json");
  res.json(aarav);
});

// Scores the 3 seeded careers deterministically, then enriches each with a Gemini explanation
app.post("/api/discovery", async (req, res) => {
  const parsedBody = DiscoveryRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({
      error: "Invalid discovery request body",
      details: parsedBody.error.flatten(),
    });
    return;
  }

  try {
    const careersSeed = loadJsonFile<CareersSeedFile>("careers.json");
    const student: StudentProfile =
      parsedBody.data.student ??
      loadJsonFile<DemoStudentSeedFile>("student-aarav.json");

    // Step 1: Pure deterministic fit scoring (no LLM)
    const fitResults = scoreAllCareers(student, careersSeed.careers);

    // Step 2: Server-side Gemini explanations (with Zod validation + timeout + fallback)
    const explanations = await generateDiscoveryExplanations(
      student,
      careersSeed.careers,
      fitResults
    );

    const careerById = new Map(careersSeed.careers.map((c) => [c.id, c]));

    const recommendations = fitResults.map((fit) => {
      const career = careerById.get(fit.careerId)!;
      const explanation = explanations.get(fit.careerId)!;

      return {
        ...career,
        fitScore: fit.fitScore,
        factors: fit.factors,
        whyThisFits: explanation.whyThisFits,
        explanationSource: explanation.explanationSource,
        explanationLabel: explanation.explanationLabel,
      };
    });

    res.json({
      demoNotice: careersSeed._demoNotice,
      student,
      recommendations,
    });
  } catch (error) {
    console.error("[discovery] Failed to generate discovery results:", error);
    res.status(500).json({
      error: "Failed to run career discovery. Please try again.",
    });
  }
});

// Step 3: Create a personalized 8-week roadmap from the chosen career template
app.post("/api/roadmap", (req, res) => {
  const parsed = CreateRoadmapSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsed.error.issues.map((i) => i.message).join("; "),
    });
    return;
  }

  try {
    const templatesFile = loadJsonFile<RoadmapTemplatesSeedFile>(
      "roadmap-templates.json"
    );
    const template = templatesFile.templates.find(
      (t) => t.careerId === parsed.data.careerId
    );

    if (!template) {
      res.status(404).json({
        ok: false,
        data: null,
        error: `No roadmap template found for careerId "${parsed.data.careerId}".`,
      });
      return;
    }

    const aarav = loadJsonFile<DemoStudentSeedFile>("student-aarav.json");
    const defaultHours = parseWeeklyHours(aarav.hoursPerWeek);
    const weeklyHours = parsed.data.weeklyHours ?? defaultHours;
    const currentWeek = parsed.data.currentWeek ?? 1;

    activeRoadmap = adaptRoadmapToStudent(template, weeklyHours, currentWeek);
    refreshDerivedState("roadmap created");

    res.status(201).json({
      ok: true,
      data: activeRoadmap,
      error: null,
    });
  } catch (error) {
    console.error("[roadmap] Failed to create roadmap:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to create roadmap.",
    });
  }
});

// Step 3: Mark a roadmap task done or todo and recalculate progress
app.patch("/api/roadmap/tasks/:id", (req, res) => {
  const parsedParams = TaskIdParamSchema.safeParse(req.params);
  if (!parsedParams.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsedParams.error.issues.map((i) => i.message).join("; "),
    });
    return;
  }

  const parsedBody = UpdateTaskStatusSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsedBody.error.issues.map((i) => i.message).join("; "),
    });
    return;
  }

  if (!activeRoadmap) {
    res.status(404).json({
      ok: false,
      data: null,
      error: "No active roadmap found. Choose a career path first.",
    });
    return;
  }

  const updated = recalculateRoadmapProgress(
    activeRoadmap,
    parsedParams.data.id,
    parsedBody.data.status
  );

  if (!updated.found) {
    res.status(404).json({
      ok: false,
      data: null,
      error: `Task "${parsedParams.data.id}" not found in active roadmap.`,
    });
    return;
  }

  activeRoadmap = updated.roadmap;
  refreshDerivedState(
    `task ${parsedParams.data.id} marked ${parsedBody.data.status}`
  );

  res.json({
    ok: true,
    data: activeRoadmap,
    error: null,
  });
});

// Step 3: Change weekly availability (and optional currentWeek) and re-adapt the roadmap
app.patch("/api/roadmap/availability", (req, res) => {
  const parsedBody = UpdateAvailabilitySchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsedBody.error.issues.map((i) => i.message).join("; "),
    });
    return;
  }

  if (!activeRoadmap) {
    res.status(404).json({
      ok: false,
      data: null,
      error: "No active roadmap found. Choose a career path first.",
    });
    return;
  }

  try {
    const templatesFile = loadJsonFile<RoadmapTemplatesSeedFile>(
      "roadmap-templates.json"
    );
    const template = templatesFile.templates.find(
      (t) => t.careerId === activeRoadmap?.careerId
    );

    if (!template) {
      res.status(404).json({
        ok: false,
        data: null,
        error: "Roadmap template not found.",
      });
      return;
    }

    const existingStatuses = collectTaskStatuses(activeRoadmap);
    const nextCurrentWeek =
      parsedBody.data.currentWeek ?? activeRoadmap.currentWeek;

    activeRoadmap = adaptRoadmapToStudent(
      template,
      parsedBody.data.weeklyHours,
      nextCurrentWeek,
      existingStatuses,
      {
        week5ChallengeStarted: activeRoadmap.week5ChallengeStarted,
        claimedSkills: activeRoadmap.claimedSkills,
      }
    );
    refreshDerivedState("weekly availability updated");

    res.json({
      ok: true,
      data: activeRoadmap,
      error: null,
    });
  } catch (error) {
    console.error("[roadmap] Failed to update availability:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to update weekly availability.",
    });
  }
});

// Check Week 1-4 prerequisites before starting Week 5; mark skipped skills "claimed" if bypassed
app.post("/api/roadmap/week5/start", (req, res) => {
  const parsedBody = StartWeek5Schema.safeParse(req.body ?? {});
  if (!parsedBody.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsedBody.error.issues.map((i) => i.message).join("; "),
    });
    return;
  }

  if (!activeRoadmap) {
    res.status(404).json({
      ok: false,
      data: null,
      error: "No active roadmap found. Choose a career path first.",
    });
    return;
  }

  const missingPrerequisites = findMissingPrerequisites(
    activeRoadmap.weeks,
    activeRoadmap.prerequisitesMap,
    5
  );

  if (
    missingPrerequisites.hasMissing &&
    !parsedBody.data.bypassPrerequisites
  ) {
    res.json({
      ok: true,
      data: {
        started: false,
        missingPrerequisites,
        roadmap: activeRoadmap,
      },
      error: null,
    });
    return;
  }

  if (missingPrerequisites.hasMissing && parsedBody.data.bypassPrerequisites) {
    activeRoadmap = claimSkippedPrerequisites(activeRoadmap, 5);
  } else {
    activeRoadmap = {
      ...activeRoadmap,
      week5ChallengeStarted: true,
    };
  }
  refreshDerivedState("Week 5 prerequisite check");

  res.json({
    ok: true,
    data: {
      started: true,
      missingPrerequisites,
      roadmap: activeRoadmap,
    },
    error: null,
  });
});

// Step 4: Return the 3 Data Analyst Proof Challenges (DEMO DATA)
app.get("/api/challenges", (_req, res) => {
  try {
    const challengesSeed = loadJsonFile<ChallengesSeedFile>("challenges.json");
    res.json({
      ok: true,
      data: {
        demoNotice: challengesSeed._demoNotice,
        challenges: challengesSeed.challenges,
      },
      error: null,
    });
  } catch (error) {
    console.error("[challenges] Failed to load challenges:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to load proof challenges.",
    });
  }
});

// Step 4: Rate-limited (5/min/session) submission evaluation & in-memory storage
app.post("/api/submissions", async (req, res) => {
  const rawSessionHeader = req.header("x-session-id");
  const sessionId =
    rawSessionHeader && rawSessionHeader.trim().length > 0
      ? stripControlChars(rawSessionHeader).trim().slice(0, 80)
      : req.ip || "demo-session";

  const rateCheck = checkSubmissionRateLimit(sessionId);
  if (!rateCheck.allowed) {
    res.setHeader("Retry-After", String(rateCheck.retryAfterSeconds));
    res.status(429).json({
      ok: false,
      data: null,
      error: `Rate limit exceeded: maximum 5 submissions per minute per session. Please wait ${rateCheck.retryAfterSeconds}s before retrying.`,
    });
    return;
  }

  const parsed = CreateSubmissionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsed.error.issues.map((i) => i.message).join("; "),
      details: parsed.error.flatten(),
    });
    return;
  }

  try {
    const challengesSeed = loadJsonFile<ChallengesSeedFile>("challenges.json");
    const challenge = challengesSeed.challenges.find(
      (c) => c.id === parsed.data.challengeId
    );

    if (!challenge) {
      res.status(404).json({
        ok: false,
        data: null,
        error: `Challenge "${parsed.data.challengeId}" not found.`,
      });
      return;
    }

    const readinessBefore = computeCurrentReadiness().report;

    const evaluation = await evaluateSubmission(challenge, parsed.data);
    const skillStatuses = evaluateSkillStatuses({
      requiredSkills: challenge.requiredSkills,
      rubricCriteria: challenge.rubric,
      overallScore: evaluation.overallScore,
      rubricScores: evaluation.rubricScores,
      demonstratedSkills: evaluation.demonstratedSkills,
      submission: parsed.data,
    });

    const record: StoredSubmissionRecord = {
      submissionId: crypto.randomUUID(),
      submittedAt: new Date().toISOString(),
      sessionId,
      challengeTitle: challenge.title,
      targetCareers: ["data-analyst"],
      submission: parsed.data,
      evaluation,
      skillStatuses,
    };

    submissionsStore.push(record);
    const readinessAfter = computeCurrentReadiness().report;

    // Log submission evaluation and any newly artifact-backed/verified skills
    logActivityEvent(
      "submission_evaluated",
      `Evaluated "${challenge.title}" (${evaluation.overallScore}/100, ${evaluation.assessmentLabel}).`
    );

    const backedSkills = skillStatuses
      .filter(
        (s) =>
          s.status === "artifact-backed" || s.status === "evidence-verified"
      )
      .map((s) => `${s.skill} (${s.status})`);
    if (backedSkills.length > 0) {
      logActivityEvent(
        "skills_artifact_backed",
        `Skills backed by proof: ${backedSkills.join(", ")}.`
      );
    }

    const derived = refreshDerivedState(`submission "${challenge.title}"`);

    res.status(201).json({
      ok: true,
      data: {
        submissionId: record.submissionId,
        submittedAt: record.submittedAt,
        challengeId: challenge.id,
        challengeTitle: challenge.title,
        submission: record.submission,
        evaluation: record.evaluation,
        skillStatuses: record.skillStatuses,
        readinessBefore,
        readinessAfter,
        weeklyPlan: derived.weeklyPlan,
        passportPath: "/career-passport/aarav",
      },
      error: null,
    });
  } catch (error) {
    console.error("[submissions] Evaluation failed:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to evaluate submission. Please try again.",
    });
  }
});

// Step 5: Returns overall readiness score plus the 5 component explanations
app.get("/api/readiness", (req, res) => {
  try {
    const careerIdParam =
      typeof req.query.careerId === "string" && req.query.careerId.trim()
        ? req.query.careerId.trim()
        : undefined;

    const { report } = computeCurrentReadiness(careerIdParam);
    res.json({
      ok: true,
      data: report,
      error: null,
    });
  } catch (error) {
    console.error("[readiness] Failed to compute readiness:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to compute readiness report.",
    });
  }
});

// Step 5: Public Career Passport (no login, returns ONLY public fields)
app.get("/api/passport/:slug", async (req, res) => {
  const slug = req.params.slug?.trim().toLowerCase();
  if (slug !== "aarav") {
    res.status(404).json({
      ok: false,
      data: null,
      error: `Career Passport "${req.params.slug}" not found.`,
    });
    return;
  }

  try {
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
      roadmapClaimedSkills: activeRoadmap?.claimedSkills ?? [],
      coreSkills: career.coreSkills,
    });

    res.json({
      ok: true,
      data: passport,
      error: null,
    });
  } catch (error) {
    console.error("[passport] Failed to build Career Passport:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to build Career Passport.",
    });
  }
});

// Step 6: Ranked opportunity matches with optional ?type= filter
app.get("/api/opportunities", (req, res) => {
  try {
    const typeParam =
      typeof req.query.type === "string" && req.query.type.trim()
        ? req.query.type.trim().toLowerCase()
        : undefined;

    const validTypes = [
      "internship",
      "hackathon",
      "micro-internship",
      "workshop",
    ];
    if (typeParam && !validTypes.includes(typeParam)) {
      res.status(400).json({
        ok: false,
        data: null,
        error: `Invalid type filter "${typeParam}". Expected one of: ${validTypes.join(", ")}.`,
      });
      return;
    }

    const { matches, demoNotice } = computeOpportunityMatches();
    cachedOpportunities = matches;

    const filtered = typeParam
      ? matches.filter((m) => m.type === typeParam)
      : matches;

    res.json({
      ok: true,
      data: {
        demoNotice,
        opportunities: filtered,
      },
      error: null,
    });
  } catch (error) {
    console.error("[opportunities] Failed to match opportunities:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to compute opportunity matches.",
    });
  }
});

// Step 6: Current prioritized 3-5 item weekly plan
app.get("/api/weekly-plan", (_req, res) => {
  try {
    const { weeklyPlan } = refreshDerivedState("plan fetched", false);
    res.json({
      ok: true,
      data: weeklyPlan,
      error: null,
    });
  } catch (error) {
    console.error("[weekly-plan] Failed to generate weekly plan:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to generate weekly plan.",
    });
  }
});

// Step 6: Complete, dismiss, or defer a weekly plan action and regenerate
app.patch("/api/weekly-plan/actions/:id", (req, res) => {
  const actionId = req.params.id?.trim();
  if (!actionId) {
    res.status(400).json({
      ok: false,
      data: null,
      error: "Action id is required.",
    });
    return;
  }

  const parsed = UpdateWeeklyActionSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsed.error.issues.map((i) => i.message).join("; "),
    });
    return;
  }

  try {
    const current = cachedWeeklyPlan ?? refreshDerivedState("initial", false).weeklyPlan;
    const exists = current.actions.some((a) => a.id === actionId);
    if (!exists) {
      res.status(404).json({
        ok: false,
        data: null,
        error: `Weekly plan action "${actionId}" not found.`,
      });
      return;
    }

    weeklyPlanStatusOverrides[actionId] = parsed.data.status;
    const { weeklyPlan } = refreshDerivedState(
      `action "${actionId}" marked ${parsed.data.status}`
    );

    res.json({
      ok: true,
      data: weeklyPlan,
      error: null,
    });
  } catch (error) {
    console.error("[weekly-plan] Failed to update action:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to update weekly plan action.",
    });
  }
});

// Step 6: Latest 10 activity feed events
app.get("/api/activity-feed", (_req, res) => {
  res.json({
    ok: true,
    data: {
      events: activityFeedStore.slice(0, 10),
    },
    error: null,
  });
});

// Step 6: Scoped AI companion chat (rate-limited, strict context only)
app.post("/api/agent/chat", async (req, res) => {
  const rawSessionHeader = req.header("x-session-id");
  const sessionId =
    rawSessionHeader && rawSessionHeader.trim().length > 0
      ? stripControlChars(rawSessionHeader).trim().slice(0, 80)
      : req.ip || "demo-session";

  const rateCheck = checkChatRateLimit(sessionId);
  if (!rateCheck.allowed) {
    res.setHeader("Retry-After", String(rateCheck.retryAfterSeconds));
    res.status(429).json({
      ok: false,
      data: null,
      error: `Chat rate limit exceeded (max 10 messages/minute). Wait ${rateCheck.retryAfterSeconds}s.`,
    });
    return;
  }

  const parsed = AgentChatRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({
      ok: false,
      data: null,
      error: parsed.error.issues.map((i) => i.message).join("; "),
    });
    return;
  }

  try {
    const { aarav } = computeCurrentReadiness();
    const { readiness, matches, weeklyPlan } = refreshDerivedState(
      "chat context",
      false
    );

    const chatResult = await answerScopedAgentChat({
      userMessage: parsed.data.message,
      student: aarav,
      readiness,
      weeklyPlan,
      topOpportunities: matches.slice(0, 3),
    });

    res.json({
      ok: true,
      data: chatResult,
      error: null,
    });
  } catch (error) {
    console.error("[agent-chat] Failed to answer chat message:", error);
    res.status(500).json({
      ok: false,
      data: null,
      error: "Failed to process chat message.",
    });
  }
});

// Ensure unknown /api routes return JSON 404 rather than falling through to index.html
app.use("/api", (_req, res) => {
  res.status(404).json({
    ok: false,
    data: null,
    error: "API route not found.",
  });
});

// Serve built React files in production (and when client/dist is built for local single-service testing)
const clientDistDir = resolveClientDistDir();
const isProduction = process.env.NODE_ENV === "production";

if (clientDistDir) {
  app.use(express.static(clientDistDir));

  // Send index.html for all non-API GET routes so /career-passport/:slug works on refresh
  app.get("*", (_req, res) => {
    res.sendFile(path.join(clientDistDir, "index.html"));
  });
} else if (isProduction) {
  console.warn(
    "[server] NODE_ENV=production, but client/dist/index.html was not found. Run `npm run build` first."
  );
}

// Export the Express app instance for Vercel's Express runtime
export default app;

// Only bind a local port when running outside Vercel's serverless runtime
if (!process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`CareerOS server running at http://localhost:${PORT}`);
  });
}
