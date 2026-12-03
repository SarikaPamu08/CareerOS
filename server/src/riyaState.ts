import type {
  EvaluationResult,
  ExplorationStudentProfile,
  RiyaWorkspacePayload,
  SkillStatusOutcome,
  WeeklyActionStatus,
} from "../../shared/types.js";
import { generateDiscoveryExplanations } from "../services/geminiDiscovery.js";
import type { SubmissionForReadiness } from "../services/readiness.js";
import { scoreAllCareers } from "../services/recommendation.js";
import {
  buildRiyaOpportunityAndPlan,
  buildRiyaRoadmap,
  calculateExplorationReadiness,
  mergeExplorationRecommendations,
} from "../services/riyaExploration.js";
import { riyaSeed } from "./seedData.js";

// In-memory state for Riya's lighter Class 10 exploration session
let currentRiyaStudent: ExplorationStudentProfile = { ...riyaSeed.student };
const doneTaskIds = new Set<string>(
  riyaSeed.roadmap.flatMap((w) =>
    w.tasks.filter((t) => t.status === "done").map((t) => t.id)
  )
);
const riyaSubmissions: SubmissionForReadiness[] = [];
let lastRiyaEvaluation: {
  evaluation: EvaluationResult;
  skillStatuses: SkillStatusOutcome[];
} | null = null;
const riyaPlanOverrides: Record<string, WeeklyActionStatus> = {};

export function getRiyaStudent(): ExplorationStudentProfile {
  return currentRiyaStudent;
}

export function updateRiyaStudent(
  updates: Partial<
    Pick<
      ExplorationStudentProfile,
      "interests" | "hoursPerWeek" | "budget" | "streamComfort"
    >
  >
): ExplorationStudentProfile {
  currentRiyaStudent = {
    ...currentRiyaStudent,
    ...updates,
  };
  return currentRiyaStudent;
}

export function toggleRiyaTask(
  taskId: string,
  status: "todo" | "done"
): boolean {
  const exists = riyaSeed.roadmap.some((w) =>
    w.tasks.some((t) => t.id === taskId)
  );
  if (!exists) return false;
  if (status === "done") {
    doneTaskIds.add(taskId);
  } else {
    doneTaskIds.delete(taskId);
  }
  return true;
}

export function recordRiyaSubmission(params: {
  evaluation: EvaluationResult;
  skillStatuses: SkillStatusOutcome[];
}): void {
  lastRiyaEvaluation = params;
  riyaSubmissions.push({
    challengeId: riyaSeed.challenge.id,
    challengeTitle: riyaSeed.challenge.title,
    targetCareers: riyaSeed.directions.map((d) => d.id),
    overallScore: params.evaluation.overallScore,
    isAccepted: params.evaluation.overallScore >= 40,
    skillStatuses: params.skillStatuses,
  });
}

export function setRiyaWeeklyActionStatus(
  actionId: string,
  status: WeeklyActionStatus
): void {
  riyaPlanOverrides[actionId] = status;
}

export async function buildRiyaWorkspaceState(): Promise<RiyaWorkspacePayload> {
  const fits = scoreAllCareers(currentRiyaStudent, riyaSeed.directions);
  const explanations = await generateDiscoveryExplanations(
    currentRiyaStudent,
    riyaSeed.directions,
    fits
  );
  const recommendations = mergeExplorationRecommendations(
    riyaSeed.directions,
    fits,
    explanations
  );

  const roadmap = buildRiyaRoadmap(riyaSeed.roadmap, doneTaskIds);
  const acceptedSubmissions = riyaSubmissions.filter((s) => s.isAccepted);
  const readiness = calculateExplorationReadiness({
    student: currentRiyaStudent,
    topFit: fits[0],
    roadmap,
    acceptedSubmissions,
  });

  const { opportunity, weeklyPlan } = buildRiyaOpportunityAndPlan({
    student: currentRiyaStudent,
    topDirectionId: fits[0].careerId,
    readiness,
    roadmap,
    opportunitySeed: riyaSeed.opportunity,
    submissions: riyaSubmissions,
    lastEvaluation: lastRiyaEvaluation,
    statusOverrides: riyaPlanOverrides,
  });

  return {
    demoNotice: riyaSeed._demoNotice,
    exploratoryBanner: riyaSeed.exploratoryBanner,
    student: currentRiyaStudent,
    recommendations,
    roadmap,
    challenge: riyaSeed.challenge,
    readiness,
    opportunity,
    weeklyPlan,
    lastEvaluation: lastRiyaEvaluation,
  };
}
