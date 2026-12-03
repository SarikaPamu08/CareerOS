import crypto from "node:crypto";
import type {
  ActivityEventType,
  ActivityFeedEvent,
  CareerPath,
  EvaluationResult,
  OpportunityMatchResult,
  PersonalizedRoadmap,
  ReadinessReport,
  SkillStatusOutcome,
  StudentProfile,
  SubmissionPayload,
  WeeklyActionStatus,
  WeeklyPlan,
} from "../../shared/types.js";
import { matchOpportunities } from "../services/matching.js";
import {
  parseWeeklyHours,
  scoreCareerFit,
} from "../services/recommendation.js";
import {
  calculateReadiness,
  type SubmissionForReadiness,
} from "../services/readiness.js";
import { generateWeeklyPlan } from "../services/weeklyPlan.js";
import {
  aaravSeed,
  careersSeed,
  oppsFile,
  templatesFile,
  type DemoStudentSeedFile,
} from "./seedData.js";

export interface StoredSubmissionRecord {
  submissionId: string;
  submittedAt: string;
  sessionId: string;
  challengeTitle: string;
  targetCareers: string[];
  submission: SubmissionPayload;
  evaluation: EvaluationResult;
  skillStatuses: SkillStatusOutcome[];
}

// In-memory demo session state (resets on server restart)
export const submissionsStore: StoredSubmissionRecord[] = [];
export const activityFeedStore: ActivityFeedEvent[] = [];
export const weeklyPlanStatusOverrides: Record<string, WeeklyActionStatus> = {};

let activeRoadmap: PersonalizedRoadmap | null = null;
let lastTopGapKey: string | null = null;
let cachedWeeklyPlan: WeeklyPlan | null = null;

export function getActiveRoadmap(): PersonalizedRoadmap | null {
  return activeRoadmap;
}

export function setActiveRoadmap(next: PersonalizedRoadmap | null): void {
  activeRoadmap = next;
}

export function getCachedWeeklyPlan(): WeeklyPlan | null {
  return cachedWeeklyPlan;
}

export function logActivityEvent(
  eventType: ActivityEventType,
  message: string
): void {
  activityFeedStore.unshift({
    id: crypto.randomUUID(),
    timestamp: new Date().toISOString(),
    eventType,
    message,
  });
  if (activityFeedStore.length > 50) {
    activityFeedStore.length = 50;
  }
}

export function toReadinessSubmissions(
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

export function computeCurrentReadiness(careerId?: string): {
  report: ReadinessReport;
  career: CareerPath;
  aarav: DemoStudentSeedFile;
} {
  const chosenId = careerId || activeRoadmap?.careerId || "data-analyst";
  const career =
    careersSeed.careers.find((c) => c.id === chosenId) ??
    careersSeed.careers[0];

  const fit = scoreCareerFit(aaravSeed, career);
  const template = templatesFile.templates.find(
    (t) => t.careerId === career.id
  );
  const studentWeeklyHours =
    activeRoadmap?.weeklyHours ?? parseWeeklyHours(aaravSeed.hoursPerWeek);
  const roadmapBaseWeeklyHours = template?.baseWeeklyHours ?? 7;

  const report = calculateReadiness({
    career,
    interestFactor: fit.factors.interestOverlap,
    studentWeeklyHours,
    roadmapBaseWeeklyHours,
    submissions: toReadinessSubmissions(submissionsStore),
  });

  return { report, career, aarav: aaravSeed };
}

export function computeOpportunityMatches(careerId?: string): {
  matches: OpportunityMatchResult[];
  demoNotice: string;
} {
  const { career, aarav } = computeCurrentReadiness(careerId);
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

export function refreshDerivedState(
  reason: string,
  logMatchAndPlan = true
): {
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
