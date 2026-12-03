// TypeScript interfaces for Step 5 Readiness Radar and Public Career Passport

export interface ReadinessComponent {
  key:
    | "evidenceCoverage"
    | "evidenceQuality"
    | "roleRelevance"
    | "interestAlignment"
    | "practicalConstraints";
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

