import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import express from "express";
import cors from "cors";
import { z } from "zod";
import {
  scoreAllCareers,
  type CareerPath,
  type StudentProfile,
} from "../services/recommendation.js";
import { generateDiscoveryExplanations } from "../services/geminiDiscovery.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// Load root .env file regardless of whether running via tsx (src/) or compiled JS (dist/src/)
for (const candidate of [
  path.resolve(__dirname, "../../.env"),
  path.resolve(__dirname, "../../../.env"),
]) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
    break;
  }
}

// Resolve server/data directory reliably in both dev and compiled build
function resolveDataDir(): string {
  for (const candidate of [
    path.resolve(__dirname, "../data"),
    path.resolve(__dirname, "../../data"),
    path.resolve(process.cwd(), "data"),
  ]) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  throw new Error("Could not locate server/data directory");
}

const DATA_DIR = resolveDataDir();

function loadJsonFile<T>(filename: string): T {
  const filePath = path.join(DATA_DIR, filename);
  return JSON.parse(fs.readFileSync(filePath, "utf-8")) as T;
}

interface CareersSeedFile {
  _demoNotice: string;
  careers: CareerPath[];
}

interface DemoStudentSeedFile extends StudentProfile {
  _demoNotice: string;
}

// Request validation schemas using Zod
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

const app = express();
const PORT = Number(process.env.PORT) || 3001;

app.use(cors());
app.use(express.json());

// Health-check route to verify the backend is running and .env is loaded
app.get("/api/health", (_req, res) => {
  const hasGeminiKey = Boolean(
    process.env.GEMINI_API_KEY &&
      process.env.GEMINI_API_KEY !== "your_key_here"
  );

  res.json({
    status: "ok",
    service: "CareerOS API",
    geminiKeyConfigured: hasGeminiKey,
    timestamp: new Date().toISOString(),
  });
});

// Returns Aarav's DEMO DATA seed profile so the UI can display it right away
app.get("/api/demo/student", (_req, res) => {
  const aarav = loadJsonFile<DemoStudentSeedFile>("student-aarav.json");
  res.json(aarav);
});

// Scores the 3 seeded careers deterministically, then enriches each with a Gemini explanation
app.post("/api/discovery", async (req, res) => {
  const parsedBody = DiscoveryRequestSchema.safeParse(req.body);
  if (!parsedBody.success) {
    res.status(400).json({
      error: "Invalid discovery request body",
      details: parsedBody.error.flatten(),
    });
    return;
  }

  try {
    const careersSeed = loadJsonFile<CareersSeedFile>("careers.json");
    const student: StudentProfile =
      parsedBody.data.student ??
      loadJsonFile<DemoStudentSeedFile>("student-aarav.json");

    // Step 1: Pure deterministic fit scoring (no LLM)
    const fitResults = scoreAllCareers(student, careersSeed.careers);

    // Step 2: Server-side Gemini explanations (with Zod validation + timeout + fallback)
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

    res.json({
      demoNotice: careersSeed._demoNotice,
      student,
      recommendations,
    });
  } catch (error) {
    console.error("[discovery] Failed to generate discovery results:", error);
    res.status(500).json({
      error: "Failed to run career discovery. Please try again.",
    });
  }
});

app.listen(PORT, () => {
  console.log(`CareerOS server running at http://localhost:${PORT}`);
});
