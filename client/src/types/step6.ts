import type {
  ActivityFeedEvent,
  OpportunityMatchResult,
} from "../../../shared/types.ts";

export type {
  ActivityFeedEvent,
  AgentChatResponse,
  OpportunityMatchResult,
  OpportunityType,
  WeeklyActionCategory,
  WeeklyActionStatus,
  WeeklyPlan,
  WeeklyPlanAction,
} from "../../../shared/types.ts";

export interface OpportunitiesPayload {
  demoNotice: string;
  opportunities: OpportunityMatchResult[];
}

export interface ActivityFeedPayload {
  events: ActivityFeedEvent[];
}
