// Pure, deterministic roadmap adaptation, prerequisite checks, and progress functions (no LLM, no I/O).

export type TaskStatus = "todo" | "done";

export interface RoadmapTaskTemplate {
  id: string;
  title: string;
  status: TaskStatus;
  isPractical: boolean;
  estimatedHours: number;
  whyThisMatters: string;
}

export interface RoadmapWeekTemplate {
  weekNumber: number;
  title: string;
  objective: string;
  skillDeveloped: string;
  estimatedHours: number;
  milestone: string;
  tasks: RoadmapTaskTemplate[];
}

export interface PrerequisiteSkillRequirement {
  weekNumber: number;
  skill: string;
  taskIds: string[];
  reason: string;
}

export interface WeekPrerequisitesSpec {
  targetWeek: number;
  targetTitle: string;
  requiredSkills: PrerequisiteSkillRequirement[];
}

export type PrerequisitesMap = Record<string, WeekPrerequisitesSpec>;

export interface RoadmapTemplate {
  careerId: string;
  title: string;
  baseWeeklyHours: number;
  prerequisitesMap?: PrerequisitesMap;
  weeks: RoadmapWeekTemplate[];
}

export interface RoadmapTask extends RoadmapTaskTemplate {
  baseEstimatedHours: number;
  isOverdue: boolean;
}

export interface RoadmapWeek {
  weekNumber: number;
  title: string;
  objective: string;
  skillDeveloped: string;
  estimatedHours: number;
  milestone: string;
  completedTasks: number;
  totalTasks: number;
  isCompleted: boolean;
  isCurrentWeek: boolean;
  hasOverdueTasks: boolean;
  skippedAheadNote: string | null;
  tasks: RoadmapTask[];
}

export interface RoadmapProgress {
  completedTasks: number;
  totalTasks: number;
  progressPercent: number;
  completedHours: number;
  totalHours: number;
  overdueCount: number;
  artifactBackedSkillsCount: number;
  claimedSkillsCount: number;
}

export type SkillVerificationStatus =
  | "not-started"
  | "practiced"
  | "claimed"
  | "artifact-backed";

export interface SkillVerificationItem {
  skill: string;
  weekNumber: number;
  status: SkillVerificationStatus;
  artifactBacked: boolean;
  note: string;
}

export interface PersonalizedRoadmap {
  careerId: string;
  title: string;
  weeklyHours: number;
  currentWeek: number;
  prerequisitesMap: PrerequisitesMap;
  week5ChallengeStarted: boolean;
  claimedSkills: string[];
  skillVerifications: SkillVerificationItem[];
  weeks: RoadmapWeek[];
  progress: RoadmapProgress;
}

export interface MissingPrerequisiteItem {
  weekNumber: number;
  skill: string;
  reason: string;
  openTasks: {
    id: string;
    title: string;
    estimatedHours: number;
  }[];
}

export interface MissingPrerequisitesResult {
  targetWeek: number;
  hasMissing: boolean;
  missingBySkill: MissingPrerequisiteItem[];
  missingTaskIds: string[];
  missingSkills: string[];
}

function roundToHalfHour(hours: number): number {
  return Math.max(0.5, Math.round(hours * 2) / 2);
}

/**
 * Pure function: Checks the prerequisites map for a target week (default Week 5)
 * and returns any prerequisite skills and open tasks not yet marked "done".
 */
export function findMissingPrerequisites(
  weeks: RoadmapWeek[],
  prerequisitesMap: PrerequisitesMap,
  targetWeek = 5
): MissingPrerequisitesResult {
  const spec = prerequisitesMap[String(targetWeek)];
  if (!spec) {
    return {
      targetWeek,
      hasMissing: false,
      missingBySkill: [],
      missingTaskIds: [],
      missingSkills: [],
    };
  }

  const taskById = new Map<string, RoadmapTask>();
  for (const week of weeks) {
    for (const task of week.tasks) {
      taskById.set(task.id, task);
    }
  }

  const missingBySkill: MissingPrerequisiteItem[] = [];
  const missingTaskIds: string[] = [];
  const missingSkills: string[] = [];

  for (const req of spec.requiredSkills) {
    const openTasks: MissingPrerequisiteItem["openTasks"] = [];

    for (const taskId of req.taskIds) {
      const task = taskById.get(taskId);
      if (task && task.status !== "done") {
        openTasks.push({
          id: task.id,
          title: task.title,
          estimatedHours: task.estimatedHours,
        });
        missingTaskIds.push(task.id);
      }
    }

    if (openTasks.length > 0) {
      missingBySkill.push({
        weekNumber: req.weekNumber,
        skill: req.skill,
        reason: req.reason,
        openTasks,
      });
      missingSkills.push(req.skill);
    }
  }

  return {
    targetWeek,
    hasMissing: missingBySkill.length > 0,
    missingBySkill,
    missingTaskIds,
    missingSkills,
  };
}

/**
 * Pure function: Finds Weeks 1-4 that still have open tasks while a later week
 * already has completed tasks, returning a note naming the dependent later week.
 */
export function findSkippedAheadNoteForWeek(
  week: RoadmapWeek,
  allWeeks: RoadmapWeek[],
  prerequisitesMap: PrerequisitesMap
): string | null {
  if (week.weekNumber > 4) return null;

  const hasOpenTasks = week.tasks.some((t) => t.status !== "done");
  if (!hasOpenTasks) return null;

  const laterWeekWithDone = allWeeks.some(
    (other) =>
      other.weekNumber > week.weekNumber &&
      other.tasks.some((t) => t.status === "done")
  );
  if (!laterWeekWithDone) return null;

  // Find later weeks that explicitly depend on this week in the prerequisites map
  const dependentTargets: string[] = [];
  for (const spec of Object.values(prerequisitesMap)) {
    const dependsOnWeek = spec.requiredSkills.some(
      (req) => req.weekNumber === week.weekNumber
    );
    if (dependsOnWeek) {
      dependentTargets.push(`Week ${spec.targetWeek} (${spec.targetTitle})`);
    }
  }

  const dependentText =
    dependentTargets.length > 0
      ? dependentTargets.join(" and ")
      : `Week ${week.weekNumber + 1}`;

  return `Skipped ahead. These tasks build skills you need later — ${dependentText} depends on ${week.skillDeveloped}.`;
}

// Compute verification status for Week 1-4 prerequisite skills.
// Skills from skipped tasks stay "claimed" (never artifact-backed) until evidence exists.
function buildSkillVerifications(
  weeks: RoadmapWeek[],
  prerequisitesMap: PrerequisitesMap,
  claimedSkills: string[]
): SkillVerificationItem[] {
  const claimedSet = new Set(claimedSkills);
  const week5Spec = prerequisitesMap["5"];
  const requirements = week5Spec ? week5Spec.requiredSkills : [];

  return requirements.map((req) => {
    const week = weeks.find((w) => w.weekNumber === req.weekNumber);
    const weekTasks = week ? week.tasks : [];
    const doneCount = weekTasks.filter((t) => t.status === "done").length;
    const allDone = weekTasks.length > 0 && doneCount === weekTasks.length;

    if (allDone) {
      return {
        skill: req.skill,
        weekNumber: req.weekNumber,
        status: "practiced",
        artifactBacked: false,
        note: "Tasks completed — submit Proof Challenge evidence in Week 5 to make it artifact-backed.",
      };
    }

    if (claimedSet.has(req.skill)) {
      return {
        skill: req.skill,
        weekNumber: req.weekNumber,
        status: "claimed",
        artifactBacked: false,
        note: "Claimed (skipped prerequisites) — not counted as artifact-backed until evidence exists.",
      };
    }

    return {
      skill: req.skill,
      weekNumber: req.weekNumber,
      status: "not-started",
      artifactBacked: false,
      note: `${doneCount}/${weekTasks.length} prerequisite tasks done.`,
    };
  });
}

// Compute per-week summaries, skip notes, skill verification status, and overall progress
function summarizeWeeks(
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

  // Second pass to compute skipped-ahead notes across all weeks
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

  const artifactBackedSkillsCount = skillVerifications.filter(
    (item) => item.artifactBacked
  ).length;
  const claimedSkillsCount = skillVerifications.filter(
    (item) => item.status === "claimed"
  ).length;

  const progressPercent =
    totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

  return {
    weeks: weeksWithSkipNotes,
    skillVerifications,
    progress: {
      completedTasks,
      totalTasks,
      progressPercent,
      completedHours: Math.round(completedHours * 10) / 10,
      totalHours: Math.round(totalHours * 10) / 10,
      overdueCount,
      artifactBackedSkillsCount,
      claimedSkillsCount,
    },
  };
}

/**
 * Pure function #1: Adapts a seeded 8-week template to a student's weekly hours
 * and current week, scaling task hours and flagging overdue unfinished tasks.
 */
export function adaptRoadmapToStudent(
  template: RoadmapTemplate,
  weeklyHours: number,
  currentWeek = 1,
  existingStatuses: Record<string, TaskStatus> = {},
  options: {
    week5ChallengeStarted?: boolean;
    claimedSkills?: string[];
  } = {}
): PersonalizedRoadmap {
  const safeWeeklyHours = Math.max(1, weeklyHours);
  const safeCurrentWeek = Math.min(Math.max(1, currentWeek), template.weeks.length);
  const scaleFactor = safeWeeklyHours / Math.max(template.baseWeeklyHours, 1);
  const prerequisitesMap = template.prerequisitesMap ?? {};
  const claimedSkills = [...(options.claimedSkills ?? [])];
  const week5ChallengeStarted = Boolean(options.week5ChallengeStarted);

  const rawWeeks: RoadmapWeek[] = template.weeks.map((week) => {
    const scaledTasks: RoadmapTask[] = week.tasks.map((task) => {
      const status = existingStatuses[task.id] ?? task.status;
      const scaledHours = roundToHalfHour(task.estimatedHours * scaleFactor);
      const isOverdue = week.weekNumber < safeCurrentWeek && status !== "done";

      return {
        ...task,
        status,
        baseEstimatedHours: task.estimatedHours,
        estimatedHours: scaledHours,
        isOverdue,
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
    week5ChallengeStarted,
    claimedSkills,
    skillVerifications: summarized.skillVerifications,
    weeks: summarized.weeks,
    progress: summarized.progress,
  };
}

/**
 * Pure function #2: Marks a task done/undone and recalculates all week,
 * skip-ahead notes, skill verifications, and overall progress metrics.
 */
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
      return {
        ...task,
        status: nextStatus,
      };
    }),
  }));

  if (!found) {
    return { roadmap, found: false };
  }

  const summarized = summarizeWeeks(
    updatedWeeks,
    roadmap.currentWeek,
    roadmap.prerequisitesMap,
    roadmap.claimedSkills
  );

  return {
    found: true,
    roadmap: {
      ...roadmap,
      skillVerifications: summarized.skillVerifications,
      weeks: summarized.weeks,
      progress: summarized.progress,
    },
  };
}

/**
 * Pure function #3: Marks any skipped Week 1-4 prerequisite skills as "claimed"
 * (never artifact-backed) when the student continues into Week 5 anyway.
 */
export function claimSkippedPrerequisites(
  roadmap: PersonalizedRoadmap,
  targetWeek = 5
): PersonalizedRoadmap {
  const missing = findMissingPrerequisites(
    roadmap.weeks,
    roadmap.prerequisitesMap,
    targetWeek
  );

  const mergedClaimed = Array.from(
    new Set([...roadmap.claimedSkills, ...missing.missingSkills])
  );

  const summarized = summarizeWeeks(
    roadmap.weeks,
    roadmap.currentWeek,
    roadmap.prerequisitesMap,
    mergedClaimed
  );

  return {
    ...roadmap,
    week5ChallengeStarted: true,
    claimedSkills: mergedClaimed,
    skillVerifications: summarized.skillVerifications,
    weeks: summarized.weeks,
    progress: summarized.progress,
  };
}
