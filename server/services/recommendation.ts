// Pure, deterministic career fit scoring (no LLM calls, no I/O, no side effects).

export interface StudentSkill {
  name: string;
  level?: string;
}

export interface StudentProfile {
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

export interface CareerFitResult {
  careerId: string;
  title: string;
  fitScore: number;
  factors: FitFactors;
}

const MAX_SKILL_SCORE = 45;
const MAX_INTEREST_SCORE = 35;
const MAX_TIME_SCORE = 20;

// Deterministic domain tags for each seeded career path
const CAREER_INTEREST_KEYWORDS: Record<string, string[]> = {
  "data-analyst": ["data", "technology", "problem-solving", "analytics", "numbers", "research"],
  "product-analyst": ["data", "problem-solving", "product", "business", "users", "metrics"],
  "frontend-developer": ["technology", "problem-solving", "design", "web", "ui", "building"],
};

// Recommended weekly hours to keep pace with an 8-week starter plan
const CAREER_RECOMMENDED_HOURS: Record<string, number> = {
  "data-analyst": 6,
  "product-analyst": 7,
  "frontend-developer": 10,
};

function normalize(value: string): string {
  return value.trim().toLowerCase();
}

// Extract an average weekly hours number from strings like "6-8 hrs/week" or "10 hrs"
export function parseWeeklyHours(hoursText: string): number {
  const matches = hoursText.match(/\d+(\.\d+)?/g);
  if (!matches || matches.length === 0) return 6;
  const nums = matches.map(Number).filter((n) => Number.isFinite(n) && n > 0);
  if (nums.length === 0) return 6;
  if (nums.length === 1) return nums[0];
  return (nums[0] + nums[1]) / 2;
}

function getSkillWeight(level?: string): number {
  const normalized = normalize(level ?? "");
  if (normalized === "intermediate" || normalized === "advanced") return 1.0;
  if (normalized === "basic" || normalized === "beginner") return 0.9;
  return 0.9;
}

/**
 * Pure function that scores how well a single career fits a student (0-100)
 * using skill overlap, interest overlap, and weekly time availability.
 */
export function scoreCareerFit(
  student: StudentProfile,
  career: CareerPath
): CareerFitResult {
  // 1. Skill overlap (0-45)
  const studentSkillMap = new Map<string, StudentSkill>();
  for (const skill of student.skills) {
    studentSkillMap.set(normalize(skill.name), skill);
  }

  const matchedSkills: string[] = [];
  const missingCoreSkills: string[] = [];
  let weightedMatchTotal = 0;

  for (const coreSkill of career.coreSkills) {
    const match = studentSkillMap.get(normalize(coreSkill));
    if (match) {
      matchedSkills.push(coreSkill);
      weightedMatchTotal += getSkillWeight(match.level);
    } else {
      missingCoreSkills.push(coreSkill);
    }
  }

  const totalCore = Math.max(career.coreSkills.length, 1);
  const skillScore = Math.round((weightedMatchTotal / totalCore) * MAX_SKILL_SCORE);

  const skillSummary =
    matchedSkills.length > 0
      ? `Matches ${matchedSkills.length} of ${career.coreSkills.length} core skills (${matchedSkills.join(", ")}); key gaps: ${missingCoreSkills.slice(0, 3).join(", ")}.`
      : `0 of ${career.coreSkills.length} core skills matched yet; key skills to build: ${missingCoreSkills.slice(0, 3).join(", ")}.`;

  // 2. Interest overlap (0-35)
  const careerKeywords = new Set(
    CAREER_INTEREST_KEYWORDS[career.id] ??
      [career.title, ...career.typicalWork, ...career.coreSkills].flatMap((item) =>
        normalize(item).split(/[\s,/&-]+/)
      )
  );

  const matchedInterests: string[] = [];
  for (const interest of student.interests) {
    const key = normalize(interest);
    if (careerKeywords.has(key)) {
      matchedInterests.push(interest);
    }
  }

  const totalInterests = Math.max(student.interests.length, 1);
  const interestScore = Math.round(
    (matchedInterests.length / totalInterests) * MAX_INTEREST_SCORE
  );

  const interestSummary =
    matchedInterests.length > 0
      ? `Aligns with ${matchedInterests.length} of ${student.interests.length} interests (${matchedInterests.join(", ")}).`
      : `Limited direct overlap with stated interests (${student.interests.join(", ")}).`;

  // 3. Time availability (0-20)
  const studentHours = parseWeeklyHours(student.hoursPerWeek);
  const recommendedHours = CAREER_RECOMMENDED_HOURS[career.id] ?? 7;
  const timeRatio = Math.min(studentHours / recommendedHours, 1);
  const timeScore = Math.round(timeRatio * MAX_TIME_SCORE);

  const timeSummary =
    studentHours >= recommendedHours
      ? `${student.hoursPerWeek} fits the ~${recommendedHours} hrs/week starter pace.`
      : `${student.hoursPerWeek} is below the ~${recommendedHours} hrs/week starter pace, so progress may take longer.`;

  const fitScore = Math.max(
    0,
    Math.min(100, skillScore + interestScore + timeScore)
  );

  return {
    careerId: career.id,
    title: career.title,
    fitScore,
    factors: {
      skillOverlap: {
        score: skillScore,
        maxScore: MAX_SKILL_SCORE,
        matchedSkills,
        missingCoreSkills,
        summary: skillSummary,
      },
      interestOverlap: {
        score: interestScore,
        maxScore: MAX_INTEREST_SCORE,
        matchedInterests,
        summary: interestSummary,
      },
      timeAvailability: {
        score: timeScore,
        maxScore: MAX_TIME_SCORE,
        studentHoursPerWeek: studentHours,
        recommendedHoursPerWeek: recommendedHours,
        summary: timeSummary,
      },
    },
  };
}

/**
 * Scores all careers for a student and sorts highest fit first.
 */
export function scoreAllCareers(
  student: StudentProfile,
  careers: CareerPath[]
): CareerFitResult[] {
  return careers
    .map((career) => scoreCareerFit(student, career))
    .sort((a, b) => b.fitScore - a.fitScore);
}

