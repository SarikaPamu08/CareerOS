// Pure, deterministic Weekly Plan generator (no LLM, no I/O).
import type { OpportunityMatchResult } from "./matching.js";
import type { ReadinessComponent, ReadinessReport } from "./readiness.js";
import type { PersonalizedRoadmap } from "./roadmap.js";

export type WeeklyActionStatus =
  | "pending"
  | "completed"
  | "dismissed"
  | "deferred";

export type WeeklyActionCategory =
  | "readiness-gap"
  | "skipped-prerequisite"
  | "opportunity-deadline"
  | "roadmap-task";

export interface WeeklyPlanAction {
  id: string;
  priority: number;
  category: WeeklyActionCategory;
  title: string;
  reason: string;
  expectedImpact: string;
  status: WeeklyActionStatus;
}

export interface WeeklyPlan {
  generatedAt: string;
  topReadinessGap: {
    key: string;
    label: string;
    value: number;
    weight: number;
  };
  actions: WeeklyPlanAction[];
}

export interface GenerateWeeklyPlanInput {
  readiness: ReadinessReport;
  roadmap: PersonalizedRoadmap | null;
  opportunities: OpportunityMatchResult[];
  statusOverrides?: Record<string, WeeklyActionStatus>;
  generatedAt?: string;
}

// Pick the readiness component with the largest weighted gap: weight * (100 - value)
export function findBiggestReadinessGap(
  components: ReadinessComponent[]
): ReadinessComponent {
  return [...components].sort((a, b) => {
    const gapA = a.weight * (100 - a.value);
    const gapB = b.weight * (100 - b.value);
    return gapB - gapA || a.value - b.value;
  })[0];
}

/**
 * Pure function generating 3-5 prioritized weekly actions from:
 * 1. Readiness component with the biggest weighted gap
 * 2. Skipped prerequisites (claimed skills lacking evidence)
 * 3. Best-matching opportunity with an upcoming deadline
 * 4. Open roadmap tasks (overdue first, then current week)
 */
export function generateWeeklyPlan(input: GenerateWeeklyPlanInput): WeeklyPlan {
  const {
    readiness,
    roadmap,
    opportunities,
    statusOverrides = {},
    generatedAt = new Date().toISOString(),
  } = input;

  const candidates: Omit<WeeklyPlanAction, "priority" | "status">[] = [];

  // 1. Biggest readiness gap
  const biggestGap = findBiggestReadinessGap(readiness.components);
  const potentialPts = Math.max(
    1,
    Math.round(biggestGap.weight * (100 - biggestGap.value) * 0.5)
  );
  candidates.push({
    id: `gap-${biggestGap.key}`,
    category: "readiness-gap",
    title: `Close ${biggestGap.label} gap: ${biggestGap.topAction}`,
    reason: `${biggestGap.label} is currently ${biggestGap.value}% (weight ${Math.round(biggestGap.weight * 100)}%) — ${biggestGap.why}`,
    expectedImpact: `Up to +${potentialPts}% overall Readiness`,
  });

  // 2. Skipped prerequisites from roadmap (claimed skills awaiting proof)
  if (roadmap && roadmap.claimedSkills.length > 0) {
    const firstClaimed = roadmap.claimedSkills[0];
    const matchingWeek = roadmap.weeks.find(
      (w) =>
        w.skillDeveloped.toLowerCase() === firstClaimed.toLowerCase() &&
        !w.isCompleted
    );
    if (matchingWeek) {
      candidates.push({
        id: `prereq-week-${matchingWeek.weekNumber}`,
        category: "skipped-prerequisite",
        title: `Complete skipped Week ${matchingWeek.weekNumber} (${matchingWeek.skillDeveloped}) foundation`,
        reason: `You marked "${matchingWeek.skillDeveloped}" as claimed when bypassing Week 5 prerequisites, so it is not yet artifact-backed.`,
        expectedImpact: "+6% to +12% Evidence Coverage once backed by proof",
      });
    }
  }

  // 3. Best-matching opportunity with an upcoming deadline
  const upcomingOpportunities = opportunities.filter(
    (o) => o.daysUntilDeadline >= 0
  );
  const urgentOpps = upcomingOpportunities.filter((o) => o.isDeadlineSoon);
  const bestUpcoming = (urgentOpps.length > 0 ? urgentOpps : upcomingOpportunities)[0];

  if (bestUpcoming) {
    const deadlineTag = bestUpcoming.isDeadlineSoon
      ? `due in ${bestUpcoming.daysUntilDeadline} day(s)`
      : `deadline ${bestUpcoming.deadline}`;
    candidates.push({
      id: `opp-${bestUpcoming.id}`,
      category: "opportunity-deadline",
      title: `Prepare for "${bestUpcoming.title}" (${bestUpcoming.organization}, ${deadlineTag})`,
      reason: `${bestUpcoming.explanation}`,
      expectedImpact: `Targets ${bestUpcoming.requiredSkills.slice(0, 2).join(" & ")} for a ${bestUpcoming.fitScore}% match`,
    });
  }

  // 4. Open roadmap tasks (overdue tasks first, then current week, then next open tasks)
  if (roadmap) {
    const openTasks = roadmap.weeks.flatMap((week) =>
      week.tasks
        .filter((task) => task.status !== "done")
        .map((task) => ({
          weekNumber: week.weekNumber,
          isCurrentWeek: week.isCurrentWeek,
          skillDeveloped: week.skillDeveloped,
          task,
        }))
    );

    openTasks.sort((a, b) => {
      if (a.task.isOverdue !== b.task.isOverdue) {
        return a.task.isOverdue ? -1 : 1;
      }
      if (a.isCurrentWeek !== b.isCurrentWeek) {
        return a.isCurrentWeek ? -1 : 1;
      }
      return a.weekNumber - b.weekNumber;
    });

    for (const item of openTasks.slice(0, 3)) {
      if (candidates.length >= 5) break;
      candidates.push({
        id: `task-${item.task.id}`,
        category: "roadmap-task",
        title: `Week ${item.weekNumber}: ${item.task.title}`,
        reason: item.task.isOverdue
          ? `Overdue task (${item.task.estimatedHours} hrs) building ${item.skillDeveloped}.`
          : `Current roadmap step (${item.task.estimatedHours} hrs) — ${item.task.whyThisMatters}`,
        expectedImpact: `Advances ${item.skillDeveloped} toward Week 5 Proof Challenge`,
      });
    }
  } else {
    // Fallback open starter actions if student hasn't opened the roadmap yet
    candidates.push({
      id: "starter-choose-roadmap",
      category: "roadmap-task",
      title: "Choose Data Analyst on Discovery to activate your 8-week roadmap",
      reason: "Activating your roadmap tailors weekly tasks to your 6-8 hrs/week schedule.",
      expectedImpact: "Unlocks week-by-week proof milestones",
    });
    candidates.push({
      id: "starter-first-challenge",
      category: "roadmap-task",
      title: "Submit 'Data Cleaning and Insight' in Proof Challenge Studio",
      reason: "Builds artifact-backed evidence for Excel, Python, Data Cleaning, and Basic Statistics.",
      expectedImpact: "+25% to +45% overall Readiness",
    });
  }

  // Ensure 3-5 prioritized actions
  const trimmed = candidates.slice(0, 5);
  const actions: WeeklyPlanAction[] = trimmed.map((item, idx) => ({
    ...item,
    priority: idx + 1,
    status: statusOverrides[item.id] ?? "pending",
  }));

  return {
    generatedAt,
    topReadinessGap: {
      key: biggestGap.key,
      label: biggestGap.label,
      value: biggestGap.value,
      weight: biggestGap.weight,
    },
    actions,
  };
}

