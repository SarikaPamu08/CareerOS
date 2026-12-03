import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import type { ChallengeDefinition } from "../../shared/types.js";
import {
  buildFallbackEvaluation,
  clearEvaluationCacheForTests,
  computeSubmissionHash,
  evaluateSubmission,
} from "./evaluation.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const challengesFile = JSON.parse(
  fs.readFileSync(path.resolve(__dirname, "../data/challenges.json"), "utf-8")
) as { challenges: ChallengeDefinition[] };

const cleaningChallenge = challengesFile.challenges.find(
  (c) => c.id === "data-cleaning-and-insight"
)!;

describe("evaluation fallback and hash caching", () => {
  it("builds a low-confidence checklist fallback and caches repeat submissions by hash", async () => {
    clearEvaluationCacheForTests();
    const origKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;

    try {
      const payload = {
        challengeId: cleaningChallenge.id,
        githubRepoUrl: "https://github.com/aarav/sales-cleaning",
        explanation:
          "Used Python pandas and Excel pivot tables to clean 12,000 duplicate order rows, standardized city names, and verified median vs mean order value.",
      };

      const hash = computeSubmissionHash(payload);
      const first = await evaluateSubmission(cleaningChallenge, payload);
      assert.equal(first.assessmentSource, "fallback");
      assert.equal(first.confidence, "low");
      assert.equal(first.cached, false);
      assert.equal(first.submissionHash, hash);

      const second = await evaluateSubmission(cleaningChallenge, payload);
      assert.equal(second.cached, true);
      assert.equal(second.overallScore, first.overallScore);

      const directFallback = buildFallbackEvaluation(
        cleaningChallenge,
        payload,
        hash
      );
      assert.equal(directFallback.rubricScores.length, 4);
    } finally {
      if (origKey !== undefined) process.env.GEMINI_API_KEY = origKey;
    }
  });
});
