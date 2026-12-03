import { Router } from "express";
import { z } from "zod";
import type { StudentProfile } from "../../../shared/types.js";
import { hasValidGeminiKey } from "../../services/geminiClient.js";
import { generateDiscoveryExplanations } from "../../services/geminiDiscovery.js";
import { scoreAllCareers } from "../../services/recommendation.js";
import { asyncHandler, parseWithZod, sendOk } from "../http.js";
import { aaravSeed, careersSeed } from "../seedData.js";

const StudentSkillSchema = z.object({
  name: z.string().trim().min(1, "Skill name is required"),
  level: z.string().trim().optional(),
});

const StudentProfileSchema = z.object({
  id: z.string().trim().optional(),
  name: z.string().trim().min(1, "Student name is required"),
  age: z.number().int().positive().optional(),
  yearOfStudy: z.string().trim().optional(),
  location: z.string().trim().optional(),
  skills: z.array(StudentSkillSchema).min(1, "At least one skill is required"),
  interests: z
    .array(z.string().trim().min(1))
    .min(1, "At least one interest is required"),
  hoursPerWeek: z.string().trim().min(1, "Weekly hours are required"),
  budget: z.string().trim().optional(),
  goal: z.string().trim().optional(),
});

const DiscoveryRequestSchema = z
  .object({
    studentId: z.literal("aarav").optional(),
    student: StudentProfileSchema.optional(),
  })
  .refine((body) => Boolean(body.studentId || body.student), {
    message:
      'Request body must include either "studentId": "aarav" or a "student" profile object.',
  });

export const discoveryRouter = Router();

// Isolated health check (does not read seed files)
discoveryRouter.get("/health", (_req, res) => {
  sendOk(res, {
    status: "ok",
    service: "CareerOS API",
    geminiKeyConfigured: hasValidGeminiKey(),
    timestamp: new Date().toISOString(),
  });
});

discoveryRouter.get("/demo/student", (_req, res) => {
  sendOk(res, aaravSeed);
});

discoveryRouter.post(
  "/discovery",
  asyncHandler(async (req, res) => {
    const parsedBody = parseWithZod(DiscoveryRequestSchema, req.body);
    const student: StudentProfile = parsedBody.student ?? aaravSeed;

    const fitResults = scoreAllCareers(student, careersSeed.careers);
    const explanations = await generateDiscoveryExplanations(
      student,
      careersSeed.careers,
      fitResults
    );

    const careerById = new Map(careersSeed.careers.map((c) => [c.id, c]));
    const recommendations = fitResults.map((fit) => {
      const career = careerById.get(fit.careerId)!;
      const explanation = explanations.get(fit.careerId)!;

      return {
        ...career,
        fitScore: fit.fitScore,
        factors: fit.factors,
        whyThisFits: explanation.whyThisFits,
        explanationSource: explanation.explanationSource,
        explanationLabel: explanation.explanationLabel,
      };
    });

    sendOk(res, {
      demoNotice: careersSeed._demoNotice,
      student,
      recommendations,
    });
  })
);
