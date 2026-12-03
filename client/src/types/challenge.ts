import type {
  ChallengeDefinition,
  EvaluationResult,
  ReadinessReport,
  SkillStatusOutcome,
  SubmissionPayload,
} from "../../../shared/types.ts";

export type {
  ChallengeDefinition,
  DemonstratedSkill,
  EvaluationConfidence,
  EvaluationResult,
  ProofSkillStatus,
  RubricCriterion,
  RubricScoreItem,
  SkillStatusOutcome,
} from "../../../shared/types.ts";

export interface ChallengesPayload {
  demoNotice: string;
  challenges: ChallengeDefinition[];
}

export interface SubmissionResponseData {
  submissionId: string;
  submittedAt: string;
  challengeId: string;
  challengeTitle: string;
  submission: SubmissionPayload;
  evaluation: EvaluationResult;
  skillStatuses: SkillStatusOutcome[];
  readinessBefore?: ReadinessReport;
  readinessAfter?: ReadinessReport;
  passportPath?: string;
}
