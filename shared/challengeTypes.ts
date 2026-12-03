// Shared Proof Challenge, evaluation, weekly plan, activity feed, and chat types

export type ProofSkillStatus =
  "claimed" | "artifact-backed" | "evidence-verified";

export interface RubricCriterion {
  name: string;
  weight: number;
  relatedSkills: string[];
  zeroMarks: string;
  halfMarks: string;
  fullMarks: string;
}

export interface RubricScoreItem {
  criterion: string;
  score: number;
  maxScore: number;
  reason: string;
}

export interface DemonstratedSkill {
  skill: string;
  evidence: string;
}

export interface ChallengeDefinition {
  id: string;
  title: string;
  difficulty: string;
  estimatedDuration: string;
  problemStatement: string;
  requiredSkills: string[];
  datasetSuggestion: string;
  deliverables: string[];
  submissionChecklist: string[];
  evidenceTypesAccepted: string[];
  strongEvidenceExample: string;
  weakEvidenceExample: string;
  rubric: RubricCriterion[];
}

export type EvaluationConfidence = "low" | "medium" | "high";

export interface SkillStatusOutcome {
  skill: string;
  status: ProofSkillStatus;
  reason: string;
}

export interface EvaluationResult {
  overallScore: number;
  rubricScores: RubricScoreItem[];
  demonstratedSkills: DemonstratedSkill[];
  strengths: string[];
  gaps: string[];
  improvementActions: string[];
  summary: string;
  confidence: EvaluationConfidence;
  assessmentSource: "gemini" | "fallback";
  assessmentLabel: string;
  cached: boolean;
  submissionHash: string;
}

export interface SubmissionPayload {
  challengeId: string;
  githubRepoUrl: string;
  liveDemoUrl?: string;
  explanation: string;
  screenshotsDescription?: string;
}

export type WeeklyActionStatus =
  "pending" | "completed" | "dismissed" | "deferred";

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

export type ActivityEventType =
  | "submission_evaluated"
  | "skills_artifact_backed"
  | "top_gap_changed"
  | "opportunities_rematched"
  | "weekly_plan_regenerated";

export interface ActivityFeedEvent {
  id: string;
  timestamp: string;
  eventType: ActivityEventType;
  message: string;
}

export interface AgentChatResponse {
  reply: string;
  source: "gemini" | "fallback";
  label: string;
}
