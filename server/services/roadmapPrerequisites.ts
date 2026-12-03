// Pure prerequisite checking, skip-ahead notes, and skill claim status helpers
import type {
  MissingPrerequisiteItem,
  MissingPrerequisitesResult,
  PersonalizedRoadmap,
  PrerequisitesMap,
  RoadmapTask,
  RoadmapWeek,
  SkillVerificationItem,
} from "../../shared/types.js";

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
export function buildSkillVerifications(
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

/**
 * Pure function: Marks any skipped Week 1-4 prerequisite skills as "claimed"
 * (never artifact-backed) when the student continues into Week 5 anyway.
 */
export function buildClaimedRoadmapState(
  roadmap: PersonalizedRoadmap,
  summarizeFn: (
    weeks: RoadmapWeek[],
    currentWeek: number,
    prerequisitesMap: PrerequisitesMap,
    claimedSkills: string[]
  ) => Pick<PersonalizedRoadmap, "weeks" | "skillVerifications" | "progress">,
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

  const summarized = summarizeFn(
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
