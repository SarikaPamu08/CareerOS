import { z } from "zod";
import { isValidHttpUrl, stripControlChars } from "../services/skillStatus.js";
import { createRateLimiter } from "./rateLimit.js";

const httpUrlSchema = z
  .string()
  .transform((val) => stripControlChars(val).trim())
  .refine((val) => val.length <= 500, {
    message: "URL must be 500 characters or fewer.",
  })
  .refine((val) => isValidHttpUrl(val), {
    message: "URL must start with http:// or https:// and be valid.",
  });

const optionalHttpUrlSchema = z
  .string()
  .optional()
  .transform((val) => {
    if (!val) return undefined;
    const cleaned = stripControlChars(val).trim();
    return cleaned.length > 0 ? cleaned : undefined;
  })
  .refine((val) => val === undefined || val.length <= 500, {
    message: "Live demo URL must be 500 characters or fewer.",
  })
  .refine((val) => val === undefined || isValidHttpUrl(val), {
    message: "Live demo URL must start with http:// or https:// and be valid.",
  });

// Shared submission payload validator used by both Aarav and Riya challenge studios
export const CreateSubmissionSchema = z.object({
  challengeId: z
    .string()
    .transform((val) => stripControlChars(val).trim())
    .refine((val) => val.length >= 1 && val.length <= 100, {
      message: "challengeId is required (max 100 characters).",
    }),
  githubRepoUrl: httpUrlSchema,
  liveDemoUrl: optionalHttpUrlSchema,
  explanation: z
    .string()
    .transform((val) => stripControlChars(val).trim())
    .refine((val) => val.length >= 100, {
      message: "Explanation must be at least 100 characters.",
    })
    .refine((val) => val.length <= 5000, {
      message: "Explanation must be 5000 characters or fewer.",
    }),
  screenshotsDescription: z
    .string()
    .optional()
    .transform((val) => {
      if (!val) return undefined;
      const cleaned = stripControlChars(val).trim();
      return cleaned.length > 0 ? cleaned : undefined;
    })
    .refine((val) => val === undefined || val.length <= 2000, {
      message: "Screenshots description must be 2000 characters or fewer.",
    }),
});

export const submissionRateLimiter = createRateLimiter({
  maxRequests: 5,
  windowMs: 60_000,
  buildMessage: (secs) =>
    `Rate limit exceeded: maximum 5 submissions per minute per session. Please wait ${secs}s before retrying.`,
});

