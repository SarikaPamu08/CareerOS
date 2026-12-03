import type { ApiEnvelope } from "../types/roadmap.ts";

/**
 * Safely parses a Fetch Response as JSON. If a host/proxy returns plain text or HTML,
 * throws a clear Error message instead of crashing with a JSON.parse SyntaxError.
 */
export async function readJsonSafely<T>(res: Response): Promise<T> {
  const contentType = res.headers.get("content-type") ?? "";
  const rawText = await res.text();
  const trimmed = rawText.trim();

  if (!trimmed) {
    throw new Error(`Server returned an empty response (HTTP ${res.status}).`);
  }

  const looksLikeJson =
    contentType.includes("application/json") ||
    trimmed.startsWith("{") ||
    trimmed.startsWith("[");

  if (looksLikeJson) {
    try {
      return JSON.parse(trimmed) as T;
    } catch {
      throw new Error(
        `Server returned malformed JSON (HTTP ${res.status}). Please try again.`
      );
    }
  }

  const preview = trimmed
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);

  throw new Error(
    `Server error (HTTP ${res.status}): ${preview || "Received a non-JSON response."}`
  );
}

/**
 * Fetches an API endpoint returning the standard { ok, data, error } envelope
 * and unwraps data or throws a descriptive Error.
 */
export async function fetchApiEnvelope<T>(
  url: string,
  init?: RequestInit,
  fallbackError = "Request failed. Please try again."
): Promise<T> {
  const res = await fetch(url, init);
  const payload = await readJsonSafely<ApiEnvelope<T>>(res);
  if (!res.ok || !payload.ok || payload.data === null) {
    throw new Error(payload.error || `${fallbackError} (HTTP ${res.status})`);
  }
  return payload.data;
}
