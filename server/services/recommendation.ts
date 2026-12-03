// Pure, deterministic career fit scoring (no LLM calls, no I/O, no side effects).
import type {
  CareerPath,
  FitFactors,
  StudentProfile,
  StudentSkill,
} from "../../shared/types.js";
import { normalizeText, parseHoursValue } from "./mathUtils.js";

export type { CareerPath, FitFactors, StudentProfile, StudentSkill };

export interface CareerFitResult {
  careerId: string;
  title: string;
  fitScore: number;
  factors: FitFactors;
}

const MAX_SKILL_SCORE = 45;
const MAX_INTEREST_SCORE = 35;
const MAX_TIME_SCORE = 20;

const CAREER_INTEREST_KEYWORDS: Record<string, string[]> = {
  "data-analyst": [
    "data",
    "technology",
    "problem-solving",
    "analytics",
    "numbers",
    "research",
  ],
  "product-analyst": [
    "data",
    "problem-solving",
    "product",
    "business",
    "users",
    "metrics",
  ],
  "frontend-developer": [
    "technology",
    "problem-solving",
    "design",
    "web",
    "ui",
    "building",
  ],
  "biotech-ai": [
    "biology",
    "coding",
    "ai",
    "science",
    "research",
    "experiments",
  ],
  "healthcare-data-science": [
    "healthcare",
    "coding",
    "problem-solving",
    "data",
    "maths",
    "public-health",
  ],
  bioinformatics: [
    "biology",
    "coding",
    "problem-solving",
    "genetics",
    "dna",
    "research",
  ],
};

const CAREER_RECOMMENDED_HOURS: Record<string, number> = {
  "data-analyst": 6,
  "product-analyst": 7,
  "frontend-developer": 10,
  "biotech-ai": 4,
  "healthcare-data-science": 4,
  bioinformatics: 5,
};

export function parseWeeklyHours(hoursText: string): number {
  return parseHoursValue(hoursText, 6);
}

function getSkillWeight(level?: string): number {
  const normalized = normalizeText(level ?? "");
  if (normalized === "intermediate" || normalized === "advanced") return 1.0;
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
  const studentSkillMap = new Map<string, StudentSkill>();
  for (const skill of student.skills) {
    studentSkillMap.set(normalizeText(skill.name), skill);
  }

  const matchedSkills: string[] = [];
  const missingCoreSkills: string[] = [];
  let weightedMatchTotal = 0;

  for (const coreSkill of career.coreSkills) {
    const match = studentSkillMap.get(normalizeText(coreSkill));
    if (match) {
      matchedSkills.push(coreSkill);
      weightedMatchTotal += getSkillWeight(match.level);
    } else {
      missingCoreSkills.push(coreSkill);
    }
  }

  const totalCore = Math.max(career.coreSkills.length, 1);
  const skillScore = Math.round(
    (weightedMatchTotal / totalCore) * MAX_SKILL_SCORE
  );
  const skillSummary =
    matchedSkills.length > 0
      ? `Matches ${matchedSkills.length} of ${career.coreSkills.length} core skills (${matchedSkills.join(", ")}); key gaps: ${missingCoreSkills.slice(0, 3).join(", ")}.`
      : `0 of ${career.coreSkills.length} core skills matched yet; key skills to build: ${missingCoreSkills.slice(0, 3).join(", ")}.`;

  const careerKeywords = new Set(
    CAREER_INTEREST_KEYWORDS[career.id] ??
      [career.title, ...career.typicalWork, ...career.coreSkills].flatMap(
        (item) => normalizeText(item).split(/[\s,/&-]+/)
      )
  );

  const matchedInterests = student.interests.filter((interest) =>
    careerKeywords.has(normalizeText(interest))
  );
  const totalInterests = Math.max(student.interests.length, 1);
  const interestScore = Math.round(
    (matchedInterests.length / totalInterests) * MAX_INTEREST_SCORE
  );
  const interestSummary =
    matchedInterests.length > 0
      ? `Aligns with ${matchedInterests.length} of ${student.interests.length} interests (${matchedInterests.join(", ")}).`
      : `Limited direct overlap with stated interests (${student.interests.join(", ")}).`;

  const studentHours = parseWeeklyHours(student.hoursPerWeek);
  const recommendedHours = CAREER_RECOMMENDED_HOURS[career.id] ?? 7;
  const timeScore = Math.round(
    Math.min(studentHours / recommendedHours, 1) * MAX_TIME_SCORE
  );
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

export function scoreAllCareers(
  student: StudentProfile,
  careers: CareerPath[]
): CareerFitResult[] {
  return careers
    .map((career) => scoreCareerFit(student, career))
    .sort((a, b) => b.fitScore - a.fitScore);
}
