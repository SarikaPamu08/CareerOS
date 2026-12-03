import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { riyaSeed } from "../src/seedData.js";
import { evaluateSubmission } from "./evaluation.js";
import { generateDiscoveryExplanations } from "./geminiDiscovery.js";
import { scoreAllCareers } from "./recommendation.js";
import {
  buildRiyaOpportunityAndPlan,
  buildRiyaRoadmap,
  calculateExplorationReadiness,
  EXPLORATION_READINESS_WEIGHTS,
  mergeExplorationRecommendations,
} from "./riyaExploration.js";
import { evaluateSkillStatuses } from "./skillStatus.js";

describe("Riya Class 10 exploratory seed and scoring", () => {
  it("keeps exploration weights summing to 1 and seeds 3 directions, 4 weeks, 1 challenge, 1 opportunity", () => {
    const weightSum = Object.values(EXPLORATION_READINESS_WEIGHTS).reduce(
      (sum, w) => sum + w,
      0
    );
    assert.ok(Math.abs(weightSum - 1) < 1e-9);
    assert.equal(riyaSeed.student.age, 16);
    assert.equal(riyaSeed.directions.length, 3);
    assert.equal(riyaSeed.roadmap.length, 4);
    assert.equal(riyaSeed.challenge.id, "biology-and-data-exploration");
    assert.equal(riyaSeed.opportunity.id, "opp-riya-1");
  });

  it("visibly updates recommendation scores when interests or hours change, and never locks a final stream", async () => {
    const initialFits = scoreAllCareers(riyaSeed.student, riyaSeed.directions);
    const updatedStudent = {
      ...riyaSeed.student,
      interests: ["biology", "ai", "research"],
      hoursPerWeek: "2-3 hrs/week",
    };
    const updatedFits = scoreAllCareers(updatedStudent, riyaSeed.directions);

    assert.notDeepEqual(
      initialFits.map((f) => ({ id: f.careerId, score: f.fitScore })),
      updatedFits.map((f) => ({ id: f.careerId, score: f.fitScore }))
    );

    const explanations = await generateDiscoveryExplanations(
      updatedStudent,
      riyaSeed.directions,
      updatedFits
    );
    const recs = mergeExplorationRecommendations(
      riyaSeed.directions,
      updatedFits,
      explanations
    );
    for (const rec of recs) {
      assert.match(rec.whyThisFits.toLowerCase(), /exploratory|reversible/);
    }
  });

  it("increases exploration readiness and updates weekly plan when tasks and challenge are completed", async () => {
    const fits = scoreAllCareers(riyaSeed.student, riyaSeed.directions);
    const initialDone = new Set<string>(["riya-w1-t1"]);
    const initialRoadmap = buildRiyaRoadmap(riyaSeed.roadmap, initialDone);
    const initialReadiness = calculateExplorationReadiness({
      student: riyaSeed.student,
      topFit: fits[0],
      roadmap: initialRoadmap,
      acceptedSubmissions: [],
    });

    const evalResult = await evaluateSubmission(riyaSeed.challenge, {
      challengeId: riyaSeed.challenge.id,
      githubRepoUrl: "https://github.com/example/bio-dna-explore",
      explanation:
        "I explored a 120-base sample DNA string in Python using a simple loop to count A, T, G, C bases and calculated 52% GC-content, realizing I enjoy logic puzzles with biology.",
    });
    const skillStatuses = evaluateSkillStatuses({
      requiredSkills: riyaSeed.challenge.requiredSkills,
      rubricCriteria: riyaSeed.challenge.rubric,
      overallScore: evalResult.overallScore,
      rubricScores: evalResult.rubricScores,
      demonstratedSkills: evalResult.demonstratedSkills,
      submission: {
        githubRepoUrl: "https://github.com/example/bio-dna-explore",
        explanation:
          "I explored a 120-base sample DNA string in Python using a simple loop to count A, T, G, C bases and calculated 52% GC-content.",
      },
    });

    const moreDone = new Set<string>([
      "riya-w1-t1",
      "riya-w1-t2",
      "riya-w2-t1",
      "riya-w3-t1",
    ]);
    const updatedRoadmap = buildRiyaRoadmap(initialRoadmap, moreDone);
    const afterReadiness = calculateExplorationReadiness({
      student: riyaSeed.student,
      topFit: fits[0],
      roadmap: updatedRoadmap,
      acceptedSubmissions: [
        {
          challengeId: riyaSeed.challenge.id,
          challengeTitle: riyaSeed.challenge.title,
          targetCareers: ["bioinformatics", "biotech-ai"],
          overallScore: evalResult.overallScore,
          isAccepted: evalResult.overallScore >= 40,
          skillStatuses,
        },
      ],
    });

    assert.ok(afterReadiness.totalScore > initialReadiness.totalScore);
    const { weeklyPlan } = buildRiyaOpportunityAndPlan({
      student: riyaSeed.student,
      topDirectionId: fits[0].careerId,
      readiness: afterReadiness,
      roadmap: updatedRoadmap,
      opportunitySeed: riyaSeed.opportunity,
      submissions: [],
    });
    assert.ok(weeklyPlan.actions.length >= 3 && weeklyPlan.actions.length <= 5);
  });
});
