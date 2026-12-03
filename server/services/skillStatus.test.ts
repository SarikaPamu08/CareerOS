import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import type { ChallengeDefinition } from "../../shared/types.js";
import { evaluateSkillStatuses, stripControlChars } from "./skillStatus.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const challengesFile = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../data/challenges.json"), "utf-8")
) as { challenges: ChallengeDefinition[] };

const cleaningChallenge = challengesFile.challenges.find(
  (c) => c.id === "data-cleaning-and-insight"
)!;

describe("challenges.json seed integrity", () => {
  it("has 3 challenges whose rubric weights sum to 100", () => {
    assert.equal(challengesFile.challenges.length, 3);
    for (const challenge of challengesFile.challenges) {
      const totalWeight = challenge.rubric.reduce(
        (sum, r) => sum + r.weight,
        0
      );
      assert.equal(
        totalWeight,
        100,
        `${challenge.id} rubric weights must sum to 100`
      );
      assert.ok(challenge.rubric.length >= 4 && challenge.rubric.length <= 5);
    }
  });
});

describe("evaluateSkillStatuses (pure)", () => {
  it("keeps all skills claimed when score < 40", () => {
    const outcomes = evaluateSkillStatuses({
      requiredSkills: cleaningChallenge.requiredSkills,
      rubricCriteria: cleaningChallenge.rubric,
      overallScore: 35,
      rubricScores: cleaningChallenge.rubric.map((r) => ({
        criterion: r.name,
        score: 8,
        maxScore: r.weight,
        reason: "Thin",
      })),
      demonstratedSkills: [{ skill: "Excel", evidence: "Mentioned Excel" }],
      submission: {
        githubRepoUrl: "https://github.com/aarav/demo",
        explanation: "A".repeat(120),
      },
    });
    assert.ok(outcomes.every((o) => o.status === "claimed"));
  });

  it("keeps skills claimed when submission has neither valid URL nor explanation", () => {
    const outcomes = evaluateSkillStatuses({
      requiredSkills: cleaningChallenge.requiredSkills,
      rubricCriteria: cleaningChallenge.rubric,
      overallScore: 85,
      rubricScores: cleaningChallenge.rubric.map((r) => ({
        criterion: r.name,
        score: r.weight,
        maxScore: r.weight,
        reason: "Full",
      })),
      demonstratedSkills: [{ skill: "Excel", evidence: "Good" }],
      submission: { githubRepoUrl: "javascript:alert(1)", explanation: "   " },
    });
    assert.ok(outcomes.every((o) => o.status === "claimed"));
  });

  it("marks listed skills artifact-backed when score >= 40 and < 75", () => {
    const outcomes = evaluateSkillStatuses({
      requiredSkills: cleaningChallenge.requiredSkills,
      rubricCriteria: cleaningChallenge.rubric,
      overallScore: 60,
      rubricScores: cleaningChallenge.rubric.map((r) => ({
        criterion: r.name,
        score: 15,
        maxScore: r.weight,
        reason: "Partial",
      })),
      demonstratedSkills: [
        { skill: "Excel", evidence: "Used pivot tables" },
        { skill: "Data Cleaning", evidence: "Removed 360 duplicates" },
      ],
      submission: {
        githubRepoUrl: "https://github.com/aarav/retail-cleaning",
        explanation: "Cleaned 12,000 rows in Excel and documented counts.",
      },
    });

    const bySkill = new Map(outcomes.map((o) => [o.skill, o.status]));
    assert.equal(bySkill.get("Excel"), "artifact-backed");
    assert.equal(bySkill.get("Data Cleaning"), "artifact-backed");
    assert.equal(bySkill.get("Python"), "claimed");
    assert.equal(bySkill.get("Basic Statistics"), "claimed");
  });

  it("never marks evidence-verified if overall >= 75 but the skill rubric criterion < 70%", () => {
    const rubricScores = [
      {
        criterion: "Spreadsheet & Data Audit Rigor",
        score: 24,
        maxScore: 25,
        reason: "Strong",
      },
      {
        criterion: "Reproducible Cleaning Workflow (Python/Excel)",
        score: 25,
        maxScore: 25,
        reason: "Strong",
      },
      {
        criterion: "Statistical Accuracy & Sanity Checks",
        score: 10,
        maxScore: 25,
        reason: "Weak stats",
      },
      {
        criterion: "Actionable Plain-English Insights",
        score: 25,
        maxScore: 25,
        reason: "Strong",
      },
    ];
    const outcomes = evaluateSkillStatuses({
      requiredSkills: cleaningChallenge.requiredSkills,
      rubricCriteria: cleaningChallenge.rubric,
      overallScore: 84,
      rubricScores,
      demonstratedSkills: [
        { skill: "Python", evidence: "Pandas script in repo" },
        { skill: "Data Cleaning", evidence: "Deduplicated rows" },
        { skill: "Basic Statistics", evidence: "Computed average" },
      ],
      submission: {
        githubRepoUrl: "https://github.com/aarav/retail-cleaning",
        explanation: "Detailed walkthrough of cleaning and stats.",
      },
    });

    const bySkill = new Map(outcomes.map((o) => [o.skill, o.status]));
    assert.equal(bySkill.get("Python"), "evidence-verified");
    assert.equal(bySkill.get("Data Cleaning"), "evidence-verified");
    assert.equal(bySkill.get("Basic Statistics"), "artifact-backed");
  });

  it("never marks evidence-verified if criterion >= 70% but overall score < 75", () => {
    const rubricScores = [
      {
        criterion: "Spreadsheet & Data Audit Rigor",
        score: 20,
        maxScore: 25,
        reason: "Good",
      },
      {
        criterion: "Reproducible Cleaning Workflow (Python/Excel)",
        score: 18,
        maxScore: 25,
        reason: "Good",
      },
      {
        criterion: "Statistical Accuracy & Sanity Checks",
        score: 15,
        maxScore: 25,
        reason: "Partial",
      },
      {
        criterion: "Actionable Plain-English Insights",
        score: 15,
        maxScore: 25,
        reason: "Partial",
      },
    ];
    const outcomes = evaluateSkillStatuses({
      requiredSkills: cleaningChallenge.requiredSkills,
      rubricCriteria: cleaningChallenge.rubric,
      overallScore: 68,
      rubricScores,
      demonstratedSkills: [
        { skill: "Data Cleaning", evidence: "Deduplicated rows" },
      ],
      submission: {
        githubRepoUrl: "https://github.com/aarav/retail-cleaning",
        explanation: "Cleaned dataset.",
      },
    });

    const bySkill = new Map(outcomes.map((o) => [o.skill, o.status]));
    assert.equal(bySkill.get("Data Cleaning"), "artifact-backed");
  });
});

describe("control character stripping", () => {
  it("strips control characters while preserving normal text and newlines", () => {
    assert.equal(
      stripControlChars("Hello\x00 World\x07!\nNext line"),
      "Hello World!\nNext line"
    );
  });
});
