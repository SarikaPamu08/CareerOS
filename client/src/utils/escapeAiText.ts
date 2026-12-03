/**
 * Sanitizes and neutralizes any HTML-like characters or control characters in
 * AI-generated text before rendering in React JSX text nodes (never use dangerouslySetInnerHTML).
 */
export function escapeAiText(value: string): string {
  return value
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    .replace(/</g, "‹")
    .replace(/>/g, "›");
}

