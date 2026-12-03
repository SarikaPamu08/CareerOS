import type {
  CareerRecommendation,
  CareerPath,
  ReadinessReport,
  StudentProfile,
} from "./careerTypes.js";
import type {
  ChallengeDefinition,
  EvaluationResult,
  SkillStatusOutcome,
  WeeklyPlan,
} from "./challengeTypes.js";
import type { OpportunityMatchResult } from "./careerTypes.js";
import type { RoadmapWeekTemplate } from "./roadmapTypes.js";

export interface ExplorationStudentProfile extends StudentProfile {
  unsureBetween: string[];
  streamComfort: string;
}

export interface ExplorationDirection extends CareerPath {
  relevantSubjectsAndStreams: string[];
  foundationalSkills: string[];
  lowCostBeginnerActivity: string;
  exploratoryNote: string;
}

export type ExplorationRecommendation = CareerRecommendation & {
  relevantSubjectsAndStreams: string[];
  foundationalSkills: string[];
  lowCostBeginnerActivity: string;
  exploratoryNote: string;
};

export interface RiyaRoadmapWeek extends RoadmapWeekTemplate {
  completedTasks: number;
  totalTasks: number;
  isCompleted: boolean;
}

export interface RiyaWorkspacePayload {
  demoNotice: string;
  exploratoryBanner: string;
  student: ExplorationStudentProfile;
  recommendations: ExplorationRecommendation[];
  roadmap: RiyaRoadmapWeek[];
  challenge: ChallengeDefinition;
  readiness: ReadinessReport;
  opportunity: OpportunityMatchResult;
  weeklyPlan: WeeklyPlan;
  lastEvaluation?: {
    evaluation: EvaluationResult;
    skillStatuses: SkillStatusOutcome[];
  } | null;
}

