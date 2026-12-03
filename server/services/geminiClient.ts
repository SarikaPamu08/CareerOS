import { GoogleGenAI, type Schema } from "@google/genai";
import type { ZodType } from "zod";

const DEFAULT_GEMINI_MODEL = "gemini-2.5-flash";

export function getGeminiApiKey(): string | null {
  const key = process.env.GEMINI_API_KEY;
  if (!key || key === "your_key_here") return null;
  return key;
}

export function hasValidGeminiKey(): boolean {
  return getGeminiApiKey() !== null;
}

function stripCodeFences(raw: string): string {
  return raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
}

export interface CallGeminiJsonOptions<T> {
  label: string;
  systemInstruction: string;
  contents: string;
  responseSchema: Schema;
  zodSchema: ZodType<T>;
  temperature?: number;
  timeoutMs?: number;
  retries?: number;
}

/**
 * Shared server-side helper to invoke Gemini with structured JSON output,
 * hard timeout + AbortController, retry support, timing logs, and Zod validation.
 */
export async function callGeminiJson<T>(
  options: CallGeminiJsonOptions<T>
): Promise<T> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured");
  }

  const ai = new GoogleGenAI({ apiKey });
  const model = process.env.GEMINI_MODEL || DEFAULT_GEMINI_MODEL;
  const timeoutMs = options.timeoutMs ?? 10000;
  const maxAttempts = Math.max(1, 1 + (options.retries ?? 0));

  let lastError: unknown;

  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const startMs = Date.now();
    const controller = new AbortController();
    let timeoutId: ReturnType<typeof setTimeout> | undefined;

    try {
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          controller.abort();
          reject(new Error(`${options.label} timed out after ${timeoutMs}ms`));
        }, timeoutMs);
      });

      const response = await Promise.race([
        ai.models.generateContent({
          model,
          contents: options.contents,
          config: {
            systemInstruction: options.systemInstruction,
            responseMimeType: "application/json",
            responseSchema: options.responseSchema,
            temperature: options.temperature ?? 0.2,
            abortSignal: controller.signal,
          },
        }),
        timeoutPromise,
      ]);

      const rawText = response.text;
      if (!rawText) {
        throw new Error(`${options.label} returned empty response`);
      }

      const parsedJson: unknown = JSON.parse(stripCodeFences(rawText));
      const validated = options.zodSchema.parse(parsedJson);

      console.info(
        `[gemini] ${options.label} attempt ${attempt}/${maxAttempts} succeeded in ${Date.now() - startMs}ms`
      );
      return validated;
    } catch (error) {
      lastError = error;
      console.warn(
        `[gemini] ${options.label} attempt ${attempt}/${maxAttempts} failed in ${Date.now() - startMs}ms:`,
        error instanceof Error ? error.message : "Unknown error"
      );
    } finally {
      if (timeoutId) clearTimeout(timeoutId);
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error(`${options.label} failed`);
}
