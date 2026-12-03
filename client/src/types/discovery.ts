// Shared TypeScript interfaces for the Step 2 discovery API responses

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

export interface CareerRecommendation {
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

