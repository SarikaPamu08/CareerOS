/**
 * Safely parses a Fetch Response as JSON. If a host/proxy (such as Vercel) returns
 * plain text or HTML like "A server error has occurred", throws a clear Error message
 * instead of crashing with a JSON.parse SyntaxError from res.json().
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

  // Strip any HTML tags for a clean, readable plain-text error preview
  const preview = trimmed
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 140);

  throw new Error(
    `Server error (HTTP ${res.status}): ${preview || "Received a non-JSON response."}`
  );
}

