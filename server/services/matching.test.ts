import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  MATCHING_WEIGHTS,
  matchOpportunities,
  type OpportunityDefinition,
} from "./matching.js";
import type { StudentProfile } from "./recommendation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const oppsFile = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../data/opportunities.json"),
    "utf-8"
  )
) as { opportunities: OpportunityDefinition[] };
const aarav = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../data/student-aarav.json"),
    "utf-8"
  )
) as StudentProfile;

describe("opportunities.json seed and pure matching formula", () => {
  it("contains 10 fictional opportunities and weights sum to 1", () => {
    assert.equal(oppsFile.opportunities.length, 10);
    const weightSum = Object.values(MATCHING_WEIGHTS).reduce(
      (a, b) => a + b,
      0
    );
    assert.ok(Math.abs(weightSum - 1) < 1e-9);
  });

  it("does NOT count claimed-only skills in SkillMatch", () => {
    // Aarav claims Python (basic) and Excel (basic) on his profile, with 0 accepted submissions
    const results = matchOpportunities({
      student: aarav,
      chosenCareerId: "data-analyst",
      submissions: [],
      opportunities: oppsFile.opportunities,
      referenceDate: new Date("2026-12-03T00:00:00Z"),
    });

    const dataWorks = results.find((o) => o.id === "opp-1")!;
    assert.equal(dataWorks.components.skillMatch, 0);
    assert.deepEqual(dataWorks.matchedSkills, []);
    assert.ok(
      dataWorks.missingRequirements.some((r) => r.includes("claimed only"))
    );
    assert.ok(dataWorks.explanation.includes("claimed only"));
  });

  it("counts artifact-backed and evidence-verified skills and ranks matches highest first", () => {
    const results = matchOpportunities({
      student: aarav,
      chosenCareerId: "data-analyst",
      submissions: [
        {
          challengeId: "data-cleaning-and-insight",
          challengeTitle: "Data Cleaning and Insight",
          targetCareers: ["data-analyst"],
          overallScore: 80,
          isAccepted: true,
          skillStatuses: [
            { skill: "Excel", status: "evidence-verified", reason: "ok" },
            { skill: "Python", status: "artifact-backed", reason: "ok" },
            { skill: "Data Cleaning", status: "artifact-backed", reason: "ok" },
            {
              skill: "Basic Statistics",
              status: "claimed",
              reason: "not listed",
            },
          ],
        },
      ],
      opportunities: oppsFile.opportunities,
      referenceDate: new Date("2026-12-03T00:00:00Z"),
    });

    const opp1 = results.find((o) => o.id === "opp-1")!; // requires Excel, Python, Data Cleaning -> 100%
    assert.equal(opp1.components.skillMatch, 100);
    assert.equal(opp1.components.evidenceQuality, 80);
    assert.equal(opp1.components.projectRelevance, 100);
    assert.equal(opp1.isDeadlineSoon, true); // 2026-12-07 is 4 days from 2026-12-03

    // Ranked descending by fitScore
    for (let i = 1; i < results.length; i++) {
      assert.ok(results[i - 1].fitScore >= results[i].fitScore);
    }
  });
});
