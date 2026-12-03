// TypeScript interfaces matching the Step 3 & roadmap navigation API responses

export type TaskStatus = "todo" | "done";

export interface RoadmapTask {
  id: string;
  title: string;
  status: TaskStatus;
  isPractical: boolean;
  estimatedHours: number;
  baseEstimatedHours: number;
  whyThisMatters: string;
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
  week5ChallengeStarted: boolean;
  claimedSkills: string[];
  skillVerifications: SkillVerificationItem[];
  weeks: RoadmapWeek[];
  progress: RoadmapProgress;
}

export interface StartWeek5Response {
  started: boolean;
  missingPrerequisites: MissingPrerequisitesResult;
  roadmap: PersonalizedRoadmap;
}

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
}
