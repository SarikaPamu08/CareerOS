import crypto from "node:crypto";
import { Router, type Request, type Response } from "express";
import { evaluateSubmission } from "../../services/evaluation.js";
import { evaluateSkillStatuses } from "../../services/skillStatus.js";
import { AppError, asyncHandler, parseWithZod, sendOk } from "../http.js";
import { getSessionIdFromRequest } from "../rateLimit.js";
import { challengesSeed } from "../seedData.js";
import {
  computeCurrentReadiness,
  logActivityEvent,
  refreshDerivedState,
  submissionsStore,
  type StoredSubmissionRecord,
} from "../state.js";
import {
  CreateSubmissionSchema,
  submissionRateLimiter,
} from "../submissionSchemas.js";

function handleGetChallenges(_req: Request, res: Response): void {
  sendOk(res, {
    demoNotice: challengesSeed._demoNotice,
    challenges: challengesSeed.challenges,
  });
}

export const challengeRouter = Router();

challengeRouter.get("/challenges", handleGetChallenges);
challengeRouter.get("/proof-challenges", handleGetChallenges);

challengeRouter.post(
  "/submissions",
  submissionRateLimiter,
  asyncHandler(async (req, res) => {
    const parsed = parseWithZod(CreateSubmissionSchema, req.body);
    const challenge = challengesSeed.challenges.find(
      (c) => c.id === parsed.challengeId
    );
    if (!challenge) {
      throw new AppError(404, `Challenge "${parsed.challengeId}" not found.`);
    }

    const readinessBefore = computeCurrentReadiness().report;
    const evaluation = await evaluateSubmission(challenge, parsed);
    const skillStatuses = evaluateSkillStatuses({
      requiredSkills: challenge.requiredSkills,
      rubricCriteria: challenge.rubric,
      overallScore: evaluation.overallScore,
      rubricScores: evaluation.rubricScores,
      demonstratedSkills: evaluation.demonstratedSkills,
      submission: parsed,
    });

    const record: StoredSubmissionRecord = {
      submissionId: crypto.randomUUID(),
      submittedAt: new Date().toISOString(),
      sessionId: getSessionIdFromRequest(req),
      challengeTitle: challenge.title,
      targetCareers: ["data-analyst"],
      submission: parsed,
      evaluation,
      skillStatuses,
    };

    submissionsStore.push(record);
    const readinessAfter = computeCurrentReadiness().report;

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

    sendOk(
      res,
      {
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
      201
    );
  })
);
