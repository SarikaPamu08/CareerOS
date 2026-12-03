// Pure, deterministic roadmap adaptation and progress functions (no LLM, no I/O).
import type {
  PersonalizedRoadmap,
  PrerequisitesMap,
  RoadmapProgress,
  RoadmapTask,
  RoadmapWeek,
  RoadmapWeekTemplate,
  SkillVerificationItem,
  TaskStatus,
} from "../../shared/types.js";
import {
  buildClaimedRoadmapState,
  buildSkillVerifications,
  findMissingPrerequisites,
  findSkippedAheadNoteForWeek,
} from "./roadmapPrerequisites.js";

export type { PersonalizedRoadmap, RoadmapTask, RoadmapWeek, TaskStatus };
export { findMissingPrerequisites };

export interface RoadmapTemplate {
  careerId: string;
  title: string;
  baseWeeklyHours: number;
  prerequisitesMap?: PrerequisitesMap;
  weeks: RoadmapWeekTemplate[];
}

function roundToHalfHour(hours: number): number {
  return Math.max(0.5, Math.round(hours * 2) / 2);
}

export function summarizeWeeks(
  weeks: RoadmapWeek[],
  currentWeek: number,
  prerequisitesMap: PrerequisitesMap,
  claimedSkills: string[]
): {
  weeks: RoadmapWeek[];
  skillVerifications: SkillVerificationItem[];
  progress: RoadmapProgress;
} {
  let totalTasks = 0;
  let completedTasks = 0;
  let totalHours = 0;
  let completedHours = 0;
  let overdueCount = 0;

  const updatedWeeks = weeks.map((week) => {
    const tasks = week.tasks.map((task) => ({
      ...task,
      isOverdue: week.weekNumber < currentWeek && task.status !== "done",
    }));

    const weekTotalTasks = tasks.length;
    const weekCompletedTasks = tasks.filter((t) => t.status === "done").length;
    const weekHours = tasks.reduce((sum, t) => sum + t.estimatedHours, 0);
    const weekDoneHours = tasks
      .filter((t) => t.status === "done")
      .reduce((sum, t) => sum + t.estimatedHours, 0);
    const weekOverdueCount = tasks.filter((t) => t.isOverdue).length;

    totalTasks += weekTotalTasks;
    completedTasks += weekCompletedTasks;
    totalHours += weekHours;
    completedHours += weekDoneHours;
    overdueCount += weekOverdueCount;

    return {
      ...week,
      estimatedHours: Math.round(weekHours * 10) / 10,
      completedTasks: weekCompletedTasks,
      totalTasks: weekTotalTasks,
      isCompleted: weekTotalTasks > 0 && weekCompletedTasks === weekTotalTasks,
      isCurrentWeek: week.weekNumber === currentWeek,
      hasOverdueTasks: weekOverdueCount > 0,
      skippedAheadNote: null,
      tasks,
    };
  });

  const weeksWithSkipNotes = updatedWeeks.map((week) => ({
    ...week,
    skippedAheadNote: findSkippedAheadNoteForWeek(
      week,
      updatedWeeks,
      prerequisitesMap
    ),
  }));

  const skillVerifications = buildSkillVerifications(
    weeksWithSkipNotes,
    prerequisitesMap,
    claimedSkills
  );

  return {
    weeks: weeksWithSkipNotes,
    skillVerifications,
    progress: {
      completedTasks,
      totalTasks,
      progressPercent:
        totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0,
      completedHours: Math.round(completedHours * 10) / 10,
      totalHours: Math.round(totalHours * 10) / 10,
      overdueCount,
      artifactBackedSkillsCount: skillVerifications.filter(
        (item) => item.artifactBacked
      ).length,
      claimedSkillsCount: skillVerifications.filter(
        (item) => item.status === "claimed"
      ).length,
    },
  };
}

export function adaptRoadmapToStudent(
  template: RoadmapTemplate,
  weeklyHours: number,
  currentWeek = 1,
  existingStatuses: Record<string, TaskStatus> = {},
  options: { week5ChallengeStarted?: boolean; claimedSkills?: string[] } = {}
): PersonalizedRoadmap {
  const safeWeeklyHours = Math.max(1, weeklyHours);
  const safeCurrentWeek = Math.min(
    Math.max(1, currentWeek),
    template.weeks.length
  );
  const scaleFactor = safeWeeklyHours / Math.max(template.baseWeeklyHours, 1);
  const prerequisitesMap = template.prerequisitesMap ?? {};
  const claimedSkills = [...(options.claimedSkills ?? [])];

  const rawWeeks: RoadmapWeek[] = template.weeks.map((week) => {
    const scaledTasks: RoadmapTask[] = week.tasks.map((task) => {
      const status = existingStatuses[task.id] ?? task.status;
      return {
        ...task,
        status,
        baseEstimatedHours: task.estimatedHours,
        estimatedHours: roundToHalfHour(task.estimatedHours * scaleFactor),
        isOverdue: week.weekNumber < safeCurrentWeek && status !== "done",
      };
    });

    return {
      weekNumber: week.weekNumber,
      title: week.title,
      objective: week.objective,
      skillDeveloped: week.skillDeveloped,
      estimatedHours: 0,
      milestone: week.milestone,
      completedTasks: 0,
      totalTasks: scaledTasks.length,
      isCompleted: false,
      isCurrentWeek: week.weekNumber === safeCurrentWeek,
      hasOverdueTasks: false,
      skippedAheadNote: null,
      tasks: scaledTasks,
    };
  });

  const summarized = summarizeWeeks(
    rawWeeks,
    safeCurrentWeek,
    prerequisitesMap,
    claimedSkills
  );

  return {
    careerId: template.careerId,
    title: template.title,
    weeklyHours: safeWeeklyHours,
    currentWeek: safeCurrentWeek,
    prerequisitesMap,
    week5ChallengeStarted: Boolean(options.week5ChallengeStarted),
    claimedSkills,
    ...summarized,
  };
}

export function recalculateRoadmapProgress(
  roadmap: PersonalizedRoadmap,
  taskId: string,
  nextStatus: TaskStatus
): { roadmap: PersonalizedRoadmap; found: boolean } {
  let found = false;

  const updatedWeeks = roadmap.weeks.map((week) => ({
    ...week,
    tasks: week.tasks.map((task) => {
      if (task.id !== taskId) return task;
      found = true;
      return { ...task, status: nextStatus };
    }),
  }));

  if (!found) return { roadmap, found: false };

  const summarized = summarizeWeeks(
    updatedWeeks,
    roadmap.currentWeek,
    roadmap.prerequisitesMap,
    roadmap.claimedSkills
  );

  return { found: true, roadmap: { ...roadmap, ...summarized } };
}

export function claimSkippedPrerequisites(
  roadmap: PersonalizedRoadmap,
  targetWeek = 5
): PersonalizedRoadmap {
  return buildClaimedRoadmapState(roadmap, summarizeWeeks, targetWeek);
}
