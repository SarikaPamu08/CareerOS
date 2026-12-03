// Shared career discovery, readiness, passport, opportunity, and chat types
// used by both client/ and server/.

export interface ApiEnvelope<T> {
  ok: boolean;
  data: T | null;
  error: string | null;
}

export interface HealthStatus {
  status: string;
  service: string;
  geminiKeyConfigured: boolean;
  timestamp?: string;
}

export interface StudentSkill {
  name: string;
  level?: string;
}

export interface StudentProfile {
  _demoNotice?: string;
  id?: string;
  name: string;
  age?: number;
  yearOfStudy?: string;
  location?: string;
  skills: StudentSkill[];
  interests: string[];
  hoursPerWeek: string;
  budget?: string;
  goal?: string;
  streamComfort?: string;
}

export interface FitFactors {
  skillOverlap: {
    score: number;
    maxScore: number;
    matchedSkills: string[];
    missingCoreSkills: string[];
    summary: string;
  };
  interestOverlap: {
    score: number;
    maxScore: number;
    matchedInterests: string[];
    summary: string;
  };
  timeAvailability: {
    score: number;
    maxScore: number;
    studentHoursPerWeek: number;
    recommendedHoursPerWeek: number;
    summary: string;
  };
}

export interface CareerPath {
  id: string;
  title: string;
  coreSkills: string[];
  entryRoles: string[];
  typicalWork: string[];
  firstProofChallenge: string;
  evidenceRequired: string[];
  startingPlan: string[];
  uncertainties: string[];
  alternatives: string[];
}

export interface CareerRecommendation extends CareerPath {
  fitScore: number;
  factors: FitFactors;
  whyThisFits: string;
  explanationSource: "gemini" | "fallback";
  explanationLabel: string;
}

export interface DiscoveryResponse {
  demoNotice: string;
  student: StudentProfile;
  recommendations: CareerRecommendation[];
}

export type ReadinessComponentKey =
  | "evidenceCoverage"
  | "evidenceQuality"
  | "roleRelevance"
  | "interestAlignment"
  | "practicalConstraints"
  | "interestClarity"
  | "streamAwareness"
  | "skillExposure"
  | "activityCompletion"
  | "confidence";

export interface ReadinessComponent {
  key: ReadinessComponentKey;
  label: string;
  weight: number;
  value: number;
  why: string;
  supportingEvidence: string[];
  whatIsMissing: string[];
  topAction: string;
}

export interface ReadinessReport {
  careerId: string;
  careerTitle: string;
  totalScore: number;
  explanation: string;
  components: ReadinessComponent[];
}

export interface PassportSkillEntry {
  skill: string;
  evidenceNote: string;
}

export interface PassportSkillGroup {
  explanation: string;
  skills: PassportSkillEntry[];
}

export interface PublicCareerPassport {
  slug: string;
  name: string;
  stage: string;
  chosenPath: string;
  readinessScore: number;
  readinessExplanation: string;
  whatICanDo: {
    text: string;
    source: "gemini" | "template";
    label: string;
  };
  completedChallenges: {
    title: string;
    score: number;
    summary: string;
    assessmentLabel: string;
    confidence: "low" | "medium" | "high";
    projectLinks: {
      githubRepoUrl: string;
      liveDemoUrl?: string;
    };
  }[];
  skillGroups: {
    claimed: PassportSkillGroup;
    artifactBacked: PassportSkillGroup;
    evidenceVerified: PassportSkillGroup;
  };
  mismatches: string[];
}

export type OpportunityType =
  "internship" | "hackathon" | "micro-internship" | "workshop";

export interface OpportunityDefinition {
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
}

export interface OpportunityMatchComponents {
  skillMatch: number;
  evidenceQuality: number;
  projectRelevance: number;
  interestAlignment: number;
  locationTimePreference: number;
}

export interface OpportunityMatchResult extends OpportunityDefinition {
  fitScore: number;
  components: OpportunityMatchComponents;
  matchedSkills: string[];
  missingRequirements: string[];
  explanation: string;
  daysUntilDeadline: number;
  isDeadlineSoon: boolean;
}
