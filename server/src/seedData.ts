// Static JSON seed imports so Node/ESM and bundlers always include server/data/*.json
import type {
  CareerPath,
  ChallengeDefinition,
  ExplorationDirection,
  ExplorationStudentProfile,
  OpportunityDefinition,
  RoadmapWeekTemplate,
  StudentProfile,
} from "../../shared/types.js";
import type { RoadmapTemplate } from "../services/roadmap.js";
import careersSeedJson from "../data/careers.json" with { type: "json" };
import studentAaravSeedJson from "../data/student-aarav.json" with { type: "json" };
import roadmapTemplatesSeedJson from "../data/roadmap-templates.json" with { type: "json" };
import challengesSeedJson from "../data/challenges.json" with { type: "json" };
import opportunitiesSeedJson from "../data/opportunities.json" with { type: "json" };
import riyaExplorationJson from "../data/riya-exploration.json" with { type: "json" };

export interface CareersSeedFile {
  _demoNotice: string;
  careers: CareerPath[];
}

export interface DemoStudentSeedFile extends StudentProfile {
  _demoNotice: string;
}

export interface RoadmapTemplatesSeedFile {
  _demoNotice: string;
  templates: RoadmapTemplate[];
}

export interface ChallengesSeedFile {
  _demoNotice: string;
  challenges: ChallengeDefinition[];
}

export interface OpportunitiesSeedFile {
  _demoNotice: string;
  opportunities: OpportunityDefinition[];
}

export interface RiyaExplorationSeedFile {
  _demoNotice: string;
  exploratoryBanner: string;
  student: ExplorationStudentProfile;
  directions: ExplorationDirection[];
  roadmap: RoadmapWeekTemplate[];
  challenge: ChallengeDefinition;
  opportunity: OpportunityDefinition;
}

export const careersSeed = careersSeedJson as CareersSeedFile;
export const aaravSeed = studentAaravSeedJson as DemoStudentSeedFile;
export const templatesFile =
  roadmapTemplatesSeedJson as RoadmapTemplatesSeedFile;
export const challengesSeed = challengesSeedJson as ChallengesSeedFile;
export const oppsFile = opportunitiesSeedJson as OpportunitiesSeedFile;
export const riyaSeed = riyaExplorationJson as RiyaExplorationSeedFile;
