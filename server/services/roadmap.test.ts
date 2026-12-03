import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  adaptRoadmapToStudent,
  claimSkippedPrerequisites,
  findMissingPrerequisites,
  recalculateRoadmapProgress,
  type RoadmapTemplate,
} from "./roadmap.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const templatesFile = JSON.parse(
  fs.readFileSync(
    path.resolve(__dirname, "../data/roadmap-templates.json"),
    "utf-8"
  )
) as { templates: RoadmapTemplate[] };

const dataAnalystTemplate = templatesFile.templates.find(
  (t) => t.careerId === "data-analyst"
)!;

describe("findMissingPrerequisites (pure)", () => {
  it("lists all Week 1-4 prerequisite skills and open tasks initially", () => {
    const roadmap = adaptRoadmapToStudent(dataAnalystTemplate, 7, 1);
    const missing = findMissingPrerequisites(
      roadmap.weeks,
      roadmap.prerequisitesMap,
      5
    );

    assert.equal(missing.hasMissing, true);
    assert.equal(missing.targetWeek, 5);
    assert.deepEqual(missing.missingSkills, [
      "Excel & Basic Statistics",
      "SQL",
      "Python & Pandas",
      "Data Visualization",
    ]);
    assert.equal(missing.missingTaskIds.length, 12);
    assert.equal(missing.missingBySkill.length, 4);
  });

  it("excludes a prerequisite skill once all its tasks are marked done", () => {
    const roadmap = adaptRoadmapToStudent(dataAnalystTemplate, 7, 1, {
      "w1-t1": "done",
      "w1-t2": "done",
      "w1-t3": "done",
      "w2-t1": "done",
    });

    const missing = findMissingPrerequisites(
      roadmap.weeks,
      roadmap.prerequisitesMap,
      5
    );

    assert.equal(missing.hasMissing, true);
    assert.deepEqual(missing.missingSkills, [
      "SQL",
      "Python & Pandas",
      "Data Visualization",
    ]);
    // Week 2 has 2 remaining open tasks (w2-t2, w2-t3)
    const sqlEntry = missing.missingBySkill.find((m) => m.skill === "SQL");
    assert.deepEqual(
      sqlEntry?.openTasks.map((t) => t.id),
      ["w2-t2", "w2-t3"]
    );
  });

  it("returns hasMissing=false when all Week 1-4 prerequisites are done", () => {
    const allW1ToW4Done: Record<string, "done"> = {
      "w1-t1": "done",
      "w1-t2": "done",
      "w1-t3": "done",
      "w2-t1": "done",
      "w2-t2": "done",
      "w2-t3": "done",
      "w3-t1": "done",
      "w3-t2": "done",
      "w3-t3": "done",
      "w4-t1": "done",
      "w4-t2": "done",
      "w4-t3": "done",
    };

    const roadmap = adaptRoadmapToStudent(
      dataAnalystTemplate,
      7,
      5,
      allW1ToW4Done
    );
    const missing = findMissingPrerequisites(
      roadmap.weeks,
      roadmap.prerequisitesMap,
      5
    );

    assert.equal(missing.hasMissing, false);
    assert.deepEqual(missing.missingBySkill, []);
    assert.deepEqual(missing.missingTaskIds, []);
  });

  it("returns hasMissing=false when a week has no prerequisite entry", () => {
    const roadmap = adaptRoadmapToStudent(dataAnalystTemplate, 7, 1);
    const missing = findMissingPrerequisites(
      roadmap.weeks,
      roadmap.prerequisitesMap,
      2
    );

    assert.equal(missing.hasMissing, false);
    assert.deepEqual(missing.missingBySkill, []);
  });
});

describe("skipped ahead notes and claimed skills", () => {
  it("adds a skipped-ahead note on earlier open weeks when a later week has done tasks", () => {
    const initial = adaptRoadmapToStudent(dataAnalystTemplate, 7, 1);
    const { roadmap } = recalculateRoadmapProgress(initial, "w3-t1", "done");

    const w1 = roadmap.weeks.find((w) => w.weekNumber === 1)!;
    const w2 = roadmap.weeks.find((w) => w.weekNumber === 2)!;
    const w3 = roadmap.weeks.find((w) => w.weekNumber === 3)!;

    assert.ok(
      w1.skippedAheadNote?.includes(
        "Skipped ahead. These tasks build skills you need later"
      )
    );
    assert.ok(w1.skippedAheadNote?.includes("Week 5"));
    assert.ok(
      w2.skippedAheadNote?.includes(
        "Skipped ahead. These tasks build skills you need later"
      )
    );
    assert.equal(w3.skippedAheadNote, null);
  });

  it("marks skipped prerequisite skills as claimed and never artifact-backed", () => {
    const initial = adaptRoadmapToStudent(dataAnalystTemplate, 7, 1, {
      "w1-t1": "done",
      "w1-t2": "done",
      "w1-t3": "done",
    });

    const afterBypass = claimSkippedPrerequisites(initial, 5);

    assert.equal(afterBypass.week5ChallengeStarted, true);
    assert.equal(afterBypass.progress.artifactBackedSkillsCount, 0);
    assert.equal(afterBypass.progress.claimedSkillsCount, 3);

    const sqlVerification = afterBypass.skillVerifications.find(
      (s) => s.skill === "SQL"
    );
    assert.equal(sqlVerification?.status, "claimed");
    assert.equal(sqlVerification?.artifactBacked, false);
  });
});

describe("roadmap adaptation and overdue flagging", () => {
  it("scales hours to availability and flags past unfinished tasks overdue", () => {
    const adapted = adaptRoadmapToStudent(dataAnalystTemplate, 14, 2, {
      "w1-t1": "done",
    });

    assert.equal(adapted.weeks[0].estimatedHours, 14);
    assert.equal(adapted.progress.completedTasks, 1);
    assert.equal(adapted.progress.overdueCount, 2);
  });
});

