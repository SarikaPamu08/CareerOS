// Get or create a stable per-tab session ID for rate-limited demo endpoints
export function getSessionId(): string {
  const key = "careeros_demo_session_id";
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;

  const created =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `sess-${Date.now()}`;
  window.sessionStorage.setItem(key, created);
  return created;
}
