import { useState, type FormEvent } from "react";
import type { ApiEnvelope } from "../types/roadmap.ts";
import type { AgentChatResponse } from "../types/step6.ts";
import { escapeAiText } from "../utils/escapeAiText.ts";
import { readJsonSafely } from "../utils/safeFetchJson.ts";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  label?: string;
}

function getSessionId(): string {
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

// Scoped AI chat box grounded strictly in profile summary, readiness, weekly plan, and top 3 matches
export function AgentChatBox() {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || isSending) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsSending(true);
    setError(null);

    try {
      const res = await fetch("/api/agent/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-session-id": getSessionId(),
        },
        body: JSON.stringify({ message: trimmed }),
      });

      const payload = await readJsonSafely<ApiEnvelope<AgentChatResponse>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Chat request failed.");
      }

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        text: escapeAiText(payload.data.reply),
        label: payload.data.label,
      };
      setMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to reach CareerOS chat."
      );
    } finally {
      setIsSending(false);
    }
  }

  return (
    <section
      aria-labelledby="agent-chat-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
    >
      <div className="border-b border-slate-800 pb-3">
        <h2 id="agent-chat-heading" className="text-lg font-bold text-white">
          Ask CareerOS Companion
        </h2>
        <p className="text-xs text-slate-400">
          Answers strictly from your profile summary, readiness explanations,
          weekly plan, and top 3 opportunities. Says &quot;I don&apos;t have
          that information&quot; for anything outside this scope.
        </p>
      </div>

      {/* Message thread */}
      <div
        aria-live="polite"
        className="max-h-72 overflow-y-auto space-y-3 rounded-xl border border-slate-800 bg-slate-950/60 p-4"
      >
        {messages.length === 0 ? (
          <p className="text-xs text-slate-400">
            Try asking: &quot;What is my biggest readiness gap?&quot; or
            &quot;Which opportunity should I focus on first?&quot;
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-3 text-xs space-y-1 ${
                msg.role === "user"
                  ? "ml-8 border border-indigo-500/30 bg-indigo-500/15 text-white"
                  : "mr-8 border border-slate-800 bg-slate-900 text-slate-200"
              }`}
            >
              <div className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
                <span>{msg.role === "user" ? "You" : "CareerOS"}</span>
                {msg.label && <span className="text-indigo-300">{msg.label}</span>}
              </div>
              <p className="leading-relaxed">{msg.text}</p>
            </div>
          ))
        )}
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-200"
        >
          {error}
        </p>
      )}

      <form onSubmit={handleSubmit} className="flex flex-wrap gap-2">
        <label htmlFor="agent-chat-input" className="sr-only">
          Ask a question about your readiness, weekly plan, or top opportunities
        </label>
        <input
          id="agent-chat-input"
          type="text"
          maxLength={500}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about your readiness, weekly plan, or top 3 opportunities..."
          className="flex-1 min-w-56 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
        >
          {isSending ? "Thinking..." : "Send"}
        </button>
      </form>
    </section>
  );
}

