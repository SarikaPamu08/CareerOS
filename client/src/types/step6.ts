// TypeScript interfaces for Step 6 Opportunity Matcher, Weekly Plan, Activity Feed, and Chat

export type OpportunityType =
  | "internship"
  | "hackathon"
  | "micro-internship"
  | "workshop";

export interface OpportunityMatchResult {
  id: string;
  title: string;
  organization: string;
  type: OpportunityType;
  stageEligibility: string;
  locationRemote: string;
  eligibility: string;
  requiredSkills: string[];
  preferredEvidence: string[];
  deadline: string;
  applicationLink: string;
  careerValue: string;
  timeCommitment: string;
  targetCareers: string[];
  fitScore: number;
  components: {
    skillMatch: number;
    evidenceQuality: number;
    projectRelevance: number;
    interestAlignment: number;
    locationTimePreference: number;
  };
  matchedSkills: string[];
  missingRequirements: string[];
  explanation: string;
  daysUntilDeadline: number;
  isDeadlineSoon: boolean;
}

export interface OpportunitiesPayload {
  demoNotice: string;
  opportunities: OpportunityMatchResult[];
}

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

export interface ActivityFeedEvent {
  id: string;
  timestamp: string;
  eventType:
    | "submission_evaluated"
    | "skills_artifact_backed"
    | "top_gap_changed"
    | "opportunities_rematched"
    | "weekly_plan_regenerated";
  message: string;
}

export interface ActivityFeedPayload {
  events: ActivityFeedEvent[];
}

export interface AgentChatResponse {
  reply: string;
  source: "gemini" | "fallback";
  label: string;
}

