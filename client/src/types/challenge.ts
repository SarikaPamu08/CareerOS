import type { ReadinessReport } from "./readiness.ts";

// TypeScript interfaces for Step 4 Proof Challenge Studio and AI evaluation results

export interface RubricCriterion {
  name: string;
  weight: number;
  relatedSkills: string[];
  zeroMarks: string;
  halfMarks: string;
  fullMarks: string;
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

export interface ChallengesPayload {
  demoNotice: string;
  challenges: ChallengeDefinition[];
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

export type EvaluationConfidence = "low" | "medium" | "high";
export type ProofSkillStatus =
  | "claimed"
  | "artifact-backed"
  | "evidence-verified";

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

export interface SubmissionResponseData {
  submissionId: string;
  submittedAt: string;
  challengeId: string;
  challengeTitle: string;
  submission: {
    challengeId: string;
    githubRepoUrl: string;
    liveDemoUrl?: string;
    explanation: string;
    screenshotsDescription?: string;
  };
  evaluation: EvaluationResult;
  skillStatuses: SkillStatusOutcome[];
  readinessBefore?: ReadinessReport;
  readinessAfter?: ReadinessReport;
  passportPath?: string;
}

