import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  scoreCareerFit,
  type CareerPath,
  type StudentProfile,
} from "./recommendation.js";
import { calculateReadiness, READINESS_WEIGHTS } from "./readiness.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const careersFile = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../data/careers.json"), "utf-8")
) as { careers: CareerPath[] };
const aarav = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../data/student-aarav.json"),
    "utf-8"
  )
) as StudentProfile;

const dataAnalyst = careersFile.careers.find((c) => c.id === "data-analyst")!;

describe("readiness formula and pure calculations", () => {
  it("has weights that sum strictly to 1", () => {
    const sum = Object.values(READINESS_WEIGHTS).reduce((acc, w) => acc + w, 0);
    assert.ok(
      Math.abs(sum - 1) < 1e-9,
      `Expected weights to sum to 1, got ${sum}`
    );
  });

  it("computes baseline readiness with 0 submissions and full explanations on every component", () => {
    const fit = scoreCareerFit(aarav, dataAnalyst);
    const report = calculateReadiness({
      career: dataAnalyst,
      interestFactor: fit.factors.interestOverlap,
      studentWeeklyHours: 7,
      roadmapBaseWeeklyHours: 7,
      submissions: [],
    });

    // 0*0.35 + 0*0.25 + 0*0.20 + 100*0.10 + 100*0.10 = 20
    assert.equal(report.totalScore, 20);
    assert.equal(report.components.length, 5);

    for (const comp of report.components) {
      assert.ok(comp.value >= 0 && comp.value <= 100);
      assert.ok(comp.why.length > 0);
      assert.ok(comp.supportingEvidence.length > 0);
      assert.ok(comp.whatIsMissing.length > 0);
      assert.ok(comp.topAction.length > 0);
    }
  });

  it("increases readiness using the exact formula when accepted submissions cover core skills", () => {
    const fit = scoreCareerFit(aarav, dataAnalyst);
    const report = calculateReadiness({
      career: dataAnalyst,
      interestFactor: fit.factors.interestOverlap,
      studentWeeklyHours: 7,
      roadmapBaseWeeklyHours: 7,
      submissions: [
        {
          challengeId: "data-cleaning-and-insight",
          challengeTitle: "Data Cleaning and Insight",
          targetCareers: ["data-analyst"],
          overallScore: 80,
          isAccepted: true,
          skillStatuses: [
            { skill: "Excel", status: "evidence-verified", reason: "ok" },
            { skill: "Python", status: "evidence-verified", reason: "ok" },
            { skill: "Data Cleaning", status: "artifact-backed", reason: "ok" },
            {
              skill: "Basic Statistics",
              status: "claimed",
              reason: "not listed",
            },
          ],
        },
      ],
    });

    // EvidenceCoverage: 3/6 core skills (Excel, Python, Data Cleaning) = 50%
    // EvidenceQuality: 80%
    // RoleRelevance: 100%
    // InterestAlignment: 100%
    // PracticalConstraints: 100%
    // Total = 0.35*50 + 0.25*80 + 0.20*100 + 0.10*100 + 0.10*100 = 17.5 + 20 + 20 + 10 + 10 = 77.5 -> 78
    assert.equal(report.totalScore, 78);
    const byKey = new Map(report.components.map((c) => [c.key, c]));
    assert.equal(byKey.get("evidenceCoverage")?.value, 50);
    assert.equal(byKey.get("evidenceQuality")?.value, 80);
    assert.equal(byKey.get("roleRelevance")?.value, 100);
  });

  it("ignores claimed skills in EvidenceCoverage and reflects partial weekly hours", () => {
    const fit = scoreCareerFit(aarav, dataAnalyst);
    const report = calculateReadiness({
      career: dataAnalyst,
      interestFactor: fit.factors.interestOverlap,
      studentWeeklyHours: 3.5,
      roadmapBaseWeeklyHours: 7,
      submissions: [
        {
          challengeId: "sql-analysis",
          challengeTitle: "SQL Analysis",
          targetCareers: ["product-analyst"],
          overallScore: 30, // Not accepted (< 40)
          isAccepted: false,
          skillStatuses: [
            { skill: "SQL", status: "claimed", reason: "score < 40" },
          ],
        },
      ],
    });

    const byKey = new Map(report.components.map((c) => [c.key, c]));
    assert.equal(byKey.get("evidenceCoverage")?.value, 0);
    assert.equal(byKey.get("evidenceQuality")?.value, 0);
    assert.equal(byKey.get("roleRelevance")?.value, 0);
    assert.equal(byKey.get("practicalConstraints")?.value, 50);
  });
});
