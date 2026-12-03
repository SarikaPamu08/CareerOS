// Shared roadmap, challenge, evaluation, weekly plan, activity feed, and chat types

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
  "not-started" | "practiced" | "claimed" | "artifact-backed";

export interface SkillVerificationItem {
  skill: string;
  weekNumber: number;
  status: SkillVerificationStatus;
  artifactBacked: boolean;
  note: string;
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
