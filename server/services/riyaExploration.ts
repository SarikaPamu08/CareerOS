// Pure, deterministic Class 10 Exploration scoring for Riya (reuses mathUtils, recommendation, matching, weeklyPlan).
import type {
  EvaluationResult,
  ExplorationDirection,
  ExplorationRecommendation,
  ExplorationStudentProfile,
  OpportunityDefinition,
  OpportunityMatchResult,
  PersonalizedRoadmap,
  ReadinessComponent,
  ReadinessReport,
  RiyaRoadmapWeek,
  RoadmapWeekTemplate,
  SkillStatusOutcome,
  WeeklyActionStatus,
  WeeklyPlan,
} from "../../shared/types.js";
import { matchOpportunities } from "./matching.js";
import { clampPercent, computeWeightedScore } from "./mathUtils.js";
import type { SubmissionForReadiness } from "./readiness.js";
import type { CareerDiscoveryExplanation } from "./geminiDiscovery.js";
import { parseWeeklyHours, type CareerFitResult } from "./recommendation.js";
import { generateWeeklyPlan } from "./weeklyPlan.js";

export const EXPLORATION_READINESS_WEIGHTS = {
  interestClarity: 0.25,
  streamAwareness: 0.2,
  skillExposure: 0.2,
  activityCompletion: 0.2,
  confidence: 0.15,
} as const;

export interface ExplorationReadinessInput {
  student: ExplorationStudentProfile;
  topFit: CareerFitResult;
  roadmap: RiyaRoadmapWeek[];
  acceptedSubmissions: SubmissionForReadiness[];
}

/** Builds Riya's 4-week exploration view from seed template + completed task IDs. */
export function buildRiyaRoadmap(
  weeksTemplate: RoadmapWeekTemplate[],
  doneTaskIds: Set<string>
): RiyaRoadmapWeek[] {
  return weeksTemplate.map((week) => {
    const tasks = week.tasks.map((t) => ({
      ...t,
      status: (doneTaskIds.has(t.id) ? "done" : "todo") as "todo" | "done",
    }));
    const completedTasks = tasks.filter((t) => t.status === "done").length;
    return {
      weekNumber: week.weekNumber,
      title: week.title,
      objective: week.objective,
      skillDeveloped: week.skillDeveloped,
      estimatedHours: week.estimatedHours,
      milestone: week.milestone,
      tasks,
      completedTasks,
      totalTasks: tasks.length,
      isCompleted: tasks.length > 0 && completedTasks === tasks.length,
    };
  });
}

/** Adapts Riya's 4-week exploration roadmap into PersonalizedRoadmap shape so weeklyPlan.ts can be reused directly. */
export function toPersonalizedRoadmapAdapter(
  student: ExplorationStudentProfile,
  roadmap: RiyaRoadmapWeek[]
): PersonalizedRoadmap {
  const totalTasks = roadmap.reduce((s, w) => s + w.totalTasks, 0);
  const completedTasks = roadmap.reduce((s, w) => s + w.completedTasks, 0);
  const currentWeek =
    roadmap.find((w) => !w.isCompleted)?.weekNumber ?? roadmap.length;

  return {
    careerId: "biotech-ai",
    title: "Class 10 Exploration (Reversible)",
    weeklyHours: parseWeeklyHours(student.hoursPerWeek),
    currentWeek,
    prerequisitesMap: {},
    week5ChallengeStarted: false,
    claimedSkills: [],
    skillVerifications: [],
    progress: {
      completedTasks,
      totalTasks,
      progressPercent: clampPercent(
        (completedTasks / Math.max(totalTasks, 1)) * 100
      ),
      completedHours: 0,
      totalHours: roadmap.reduce((s, w) => s + w.estimatedHours, 0),
      overdueCount: 0,
      artifactBackedSkillsCount: 0,
      claimedSkillsCount: 0,
    },
    weeks: roadmap.map((w) => ({
      ...w,
      isCurrentWeek: w.weekNumber === currentWeek,
      hasOverdueTasks: false,
      skippedAheadNote: null,
      tasks: w.tasks.map((t) => ({
        ...t,
        baseEstimatedHours: t.estimatedHours,
        isOverdue: false,
      })),
    })),
  };
}

/** Computes Riya's 5 Exploration Readiness dimensions purely deterministically (no final stream recommendation). */
export function calculateExplorationReadiness(
  input: ExplorationReadinessInput
): ReadinessReport {
  const { student, topFit, roadmap, acceptedSubmissions } = input;
  const totalTasks = roadmap.reduce((s, w) => s + w.totalTasks, 0);
  const completedTasks = roadmap.reduce((s, w) => s + w.completedTasks, 0);
  const week1 = roadmap[0];
  const week2 = roadmap[1];
  const week4 = roadmap[3];

  const interestRatio =
    topFit.factors.interestOverlap.score /
    Math.max(topFit.factors.interestOverlap.maxScore, 1);
  const week4DoneRatio = week4
    ? week4.completedTasks / Math.max(week4.totalTasks, 1)
    : 0;
  const interestClarityVal = clampPercent(
    interestRatio * 70 + week4DoneRatio * 30
  );

  const streamAwarenessVal = week1
    ? clampPercent((week1.completedTasks / Math.max(week1.totalTasks, 1)) * 100)
    : 0;

  const week2Ratio = week2
    ? week2.completedTasks / Math.max(week2.totalTasks, 1)
    : 0;
  const hasSubmission = acceptedSubmissions.length > 0;
  const skillExposureVal = clampPercent(
    week2Ratio * 55 + (hasSubmission ? 45 : 0)
  );

  const taskRatio = completedTasks / Math.max(totalTasks, 1);
  const activityCompletionVal = clampPercent(
    taskRatio * 65 + (hasSubmission ? 35 : 0)
  );

  const weeklyHours = parseWeeklyHours(student.hoursPerWeek);
  const timeRealism = Math.min(weeklyHours / 4, 1);
  const confidenceVal = clampPercent(
    timeRealism * 40 + taskRatio * 35 + (hasSubmission ? 25 : 0)
  );

  const components: ReadinessComponent[] = [
    {
      key: "interestClarity",
      label: "Interest Clarity",
      weight: EXPLORATION_READINESS_WEIGHTS.interestClarity,
      value: interestClarityVal,
      why: `Based on ${student.interests.length} selected curiosity areas (${student.interests.join(", ")}) and Week 4 reflection progress.`,
      supportingEvidence: topFit.factors.interestOverlap.matchedInterests.map(
        (m) => `Matched interest in ${topFit.title}: ${m}`
      ),
      whatIsMissing:
        week4DoneRatio < 1
          ? ["Complete Week 4 honest reflection (keeps MPC & BiPC reversible)."]
          : ["Keep testing small low-cost projects across biology and code."],
      topAction:
        week4DoneRatio < 1
          ? "Complete Week 4 reflection tasks to clarify which bio-coding mix energizes you most."
          : "Try adjusting one interest chip to see how reversible pathways shift.",
    },
    {
      key: "streamAwareness",
      label: "Stream Awareness",
      weight: EXPLORATION_READINESS_WEIGHTS.streamAwareness,
      value: streamAwarenessVal,
      why: `Completed ${week1?.completedTasks ?? 0} of ${week1?.totalTasks ?? 0} Week 1 MPC vs BiPC comparison steps (exploratory only).`,
      supportingEvidence: [
        week1 && week1.completedTasks > 0
          ? "Reviewed reversible MPC, BiPC, and PCMB options."
          : "Has not compared MPC vs BiPC combinations yet.",
      ],
      whatIsMissing:
        streamAwarenessVal < 100
          ? [
              "Finish Week 1 comparison notes on Biotech & AI, Healthcare Data, and Bioinformatics.",
            ]
          : [
              "All Week 1 stream-awareness steps done — no final stream lock-in needed.",
            ],
      topAction:
        streamAwarenessVal < 100
          ? "Finish the remaining Week 1 MPC vs BiPC comparison task."
          : "Keep MPC vs BiPC flexible while completing Week 2-3 hands-on tries.",
    },
    {
      key: "skillExposure",
      label: "Skill Exposure",
      weight: EXPLORATION_READINESS_WEIGHTS.skillExposure,
      value: skillExposureVal,
      why: `Measured from Week 2 beginner Python practice (${week2?.completedTasks ?? 0}/${week2?.totalTasks ?? 0}) and Biology & Data challenge proof.`,
      supportingEvidence: hasSubmission
        ? ["Submitted accepted Biology and Data Exploration mini project."]
        : [
            "Strong Class 10 Science & Maths baseline; beginner Python exercise started.",
          ],
      whatIsMissing: [
        ...(week2Ratio < 1
          ? ["Run Week 2 browser Python & data thinking exercises."]
          : []),
        ...(!hasSubmission
          ? ["Submit the low-cost Biology and Data Exploration mini challenge."]
          : []),
      ],
      topAction: !hasSubmission
        ? "Try the 15-line Biology and Data Exploration challenge (free browser Python)."
        : "Try one more small bioinformatics sequence or health CSV question.",
    },
    {
      key: "activityCompletion",
      label: "Activity Completion",
      weight: EXPLORATION_READINESS_WEIGHTS.activityCompletion,
      value: activityCompletionVal,
      why: `Completed ${completedTasks} of ${totalTasks} 4-week exploration tasks${hasSubmission ? " plus the starter challenge" : ""}.`,
      supportingEvidence: [
        `${completedTasks}/${totalTasks} exploration checklist tasks done.`,
      ],
      whatIsMissing:
        activityCompletionVal < 100
          ? [
              "Complete remaining weekly exploration tasks or the beginner mini challenge.",
            ]
          : ["All starter exploration activities completed!"],
      topAction:
        completedTasks < totalTasks
          ? "Tick off the next open task in your 4-week exploration roadmap."
          : "Join the free Class 10 Bio-Coding Starter Camp demo workshop.",
    },
    {
      key: "confidence",
      label: "Exploratory Confidence",
      weight: EXPLORATION_READINESS_WEIGHTS.confidence,
      value: confidenceVal,
      why: `Built from ${student.hoursPerWeek} realistic weekly schedule + low-cost hands-on tries (keeps options reversible).`,
      supportingEvidence: [
        `Weekly commitment: ${student.hoursPerWeek} with zero/low-cost constraint respected.`,
      ],
      whatIsMissing:
        confidenceVal < 85
          ? [
              "Confidence grows fastest by finishing 1 tiny hands-on bio + data experiment.",
            ]
          : [
              "Strong confidence grounded in real exploration rather than guesswork.",
            ],
      topAction:
        "Complete Week 3 mini project and log an honest reflection before making any Class 11 decision.",
    },
  ];

  const totalScore = computeWeightedScore(components);

  return {
    careerId: topFit.careerId,
    careerTitle: "Class 10 Exploration (Reversible)",
    totalScore,
    explanation: `Exploratory Readiness is ${totalScore}% (Interest Clarity ${interestClarityVal}%, Stream Awareness ${streamAwarenessVal}%, Skill Exposure ${skillExposureVal}%, Activity Completion ${activityCompletionVal}%, Confidence ${confidenceVal}%). Reversible preview only — never a final stream verdict.`,
    components,
  };
}

/** Merges fit scoring + Gemini/fallback explanations with Riya's exploration-specific fields. */
export function mergeExplorationRecommendations(
  directions: ExplorationDirection[],
  fitResults: CareerFitResult[],
  explanations: Map<string, CareerDiscoveryExplanation>
): ExplorationRecommendation[] {
  const dirById = new Map(directions.map((d) => [d.id, d]));
  return fitResults.map((fit) => {
    const dir = dirById.get(fit.careerId)!;
    const exp = explanations.get(fit.careerId)!;
    return {
      ...dir,
      fitScore: fit.fitScore,
      factors: fit.factors,
      whyThisFits: exp.whyThisFits,
      explanationSource: exp.explanationSource,
      explanationLabel: exp.explanationLabel,
    };
  });
}

/** Reuses matching.ts + weeklyPlan.ts cleanly for Riya's beginner opportunity & weekly plan. */
export function buildRiyaOpportunityAndPlan(params: {
  student: ExplorationStudentProfile;
  topDirectionId: string;
  readiness: ReadinessReport;
  roadmap: RiyaRoadmapWeek[];
  opportunitySeed: OpportunityDefinition;
  submissions: SubmissionForReadiness[];
  lastEvaluation?: {
    evaluation: EvaluationResult;
    skillStatuses: SkillStatusOutcome[];
  } | null;
  statusOverrides?: Record<string, WeeklyActionStatus>;
}): {
  opportunity: OpportunityMatchResult;
  weeklyPlan: WeeklyPlan;
} {
  const matches = matchOpportunities({
    student: params.student,
    chosenCareerId: params.topDirectionId,
    submissions: params.submissions,
    opportunities: [params.opportunitySeed],
  });
  const opportunity = matches[0];
  const weeklyPlan = generateWeeklyPlan({
    readiness: params.readiness,
    roadmap: toPersonalizedRoadmapAdapter(params.student, params.roadmap),
    opportunities: [opportunity],
    statusOverrides: params.statusOverrides,
  });

  return { opportunity, weeklyPlan };
}
