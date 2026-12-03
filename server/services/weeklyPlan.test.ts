import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { matchOpportunities, type OpportunityDefinition } from "./matching.js";
import { calculateReadiness } from "./readiness.js";
import {
  scoreCareerFit,
  type CareerPath,
  type StudentProfile,
} from "./recommendation.js";
import { adaptRoadmapToStudent, type RoadmapTemplate } from "./roadmap.js";
import { generateWeeklyPlan } from "./weeklyPlan.js";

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
const templatesFile = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../data/roadmap-templates.json"),
    "utf-8"
  )
) as { templates: RoadmapTemplate[] };
const oppsFile = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../data/opportunities.json"),
    "utf-8"
  )
) as { opportunities: OpportunityDefinition[] };

const dataAnalyst = careersFile.careers.find((c) => c.id === "data-analyst")!;
const daTemplate = templatesFile.templates.find(
  (t) => t.careerId === "data-analyst"
)!;

describe("generateWeeklyPlan prioritization (pure)", () => {
  it("returns 3-5 prioritized actions putting biggest readiness gap first and upcoming opportunity", () => {
    const fit = scoreCareerFit(aarav, dataAnalyst);
    const readiness = calculateReadiness({
      career: dataAnalyst,
      interestFactor: fit.factors.interestOverlap,
      studentWeeklyHours: 7,
      roadmapBaseWeeklyHours: 7,
      submissions: [],
    });
    const roadmap = adaptRoadmapToStudent(daTemplate, 7, 1);
    const opportunities = matchOpportunities({
      student: aarav,
      chosenCareerId: "data-analyst",
      submissions: [],
      opportunities: oppsFile.opportunities,
      referenceDate: new Date("2026-12-03T00:00:00Z"),
    });

    const plan = generateWeeklyPlan({ readiness, roadmap, opportunities });

    assert.ok(plan.actions.length >= 3 && plan.actions.length <= 5);
    assert.equal(plan.topReadinessGap.key, "evidenceCoverage");
    assert.equal(plan.actions[0].category, "readiness-gap");
    assert.ok(plan.actions.some((a) => a.category === "opportunity-deadline"));
    assert.ok(plan.actions.some((a) => a.category === "roadmap-task"));
  });

  it("prioritizes skipped prerequisites and overdue roadmap tasks ahead of later tasks", () => {
    const fit = scoreCareerFit(aarav, dataAnalyst);
    const readiness = calculateReadiness({
      career: dataAnalyst,
      interestFactor: fit.factors.interestOverlap,
      studentWeeklyHours: 7,
      roadmapBaseWeeklyHours: 7,
      submissions: [],
    });
    const roadmap = adaptRoadmapToStudent(
      daTemplate,
      7,
      2,
      {},
      { claimedSkills: ["SQL"], week5ChallengeStarted: true }
    );
    const opportunities = matchOpportunities({
      student: aarav,
      chosenCareerId: "data-analyst",
      submissions: [],
      opportunities: oppsFile.opportunities,
      referenceDate: new Date("2026-12-03T00:00:00Z"),
    });

    const plan = generateWeeklyPlan({
      readiness,
      roadmap,
      opportunities,
      statusOverrides: { "gap-evidenceCoverage": "completed" },
    });

    assert.equal(plan.actions[0].status, "completed");
    assert.ok(plan.actions.some((a) => a.category === "skipped-prerequisite"));
    const firstTaskAction = plan.actions.find(
      (a) => a.category === "roadmap-task"
    )!;
    assert.ok(firstTaskAction.reason.includes("Overdue task"));
  });
});
