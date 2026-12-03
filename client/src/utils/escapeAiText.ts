/**
 * Sanitizes and neutralizes any HTML-like characters or control characters in
 * AI-generated text before rendering in React JSX text nodes (never use dangerouslySetInnerHTML).
 */
export function escapeAiText(value: string): string {
  let cleaned = "";
  for (let i = 0; i < value.length; i += 1) {
    const code = value.charCodeAt(i);
    // Keep tab (9), newline (10), carriage return (13); drop other C0/DEL control chars.
    const isDisallowedControl =
      (code >= 0 && code <= 8) ||
      code === 11 ||
      code === 12 ||
      (code >= 14 && code <= 31) ||
      code === 127;
    if (!isDisallowedControl) {
      cleaned += value[i];
    }
  }
  return cleaned.replace(/</g, "‹").replace(/>/g, "›");
}
