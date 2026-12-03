import type {
  MissingPrerequisitesResult,
  PersonalizedRoadmap,
} from "../../../shared/types.ts";

export type {
  ApiEnvelope,
  MissingPrerequisiteItem,
  MissingPrerequisitesResult,
  PersonalizedRoadmap,
  RoadmapProgress,
  RoadmapTask,
  RoadmapWeek,
  SkillVerificationItem,
  SkillVerificationStatus,
  TaskStatus,
} from "../../../shared/types.ts";

export interface StartWeek5Response {
  started: boolean;
  missingPrerequisites: MissingPrerequisitesResult;
  roadmap: PersonalizedRoadmap;
}
