import { useEffect, useState } from "react";
import type { ApiEnvelope } from "../types/roadmap.ts";
import type {
  ActivityFeedEvent,
  ActivityFeedPayload,
  WeeklyActionStatus,
  WeeklyPlan,
} from "../types/step6.ts";
import { readJsonSafely } from "../utils/safeFetchJson.ts";

interface WeeklyPlanAndFeedProps {
  refreshKey: number;
  onPlanChanged: () => void;
}

function getActionStatusBadge(status: WeeklyActionStatus): {
  label: string;
  className: string;
} {
  if (status === "completed") {
    return {
      label: "✓ Completed",
      className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (status === "dismissed") {
    return {
      label: "— Dismissed",
      className: "border-slate-700 bg-slate-800 text-slate-400",
    };
  }
  if (status === "deferred") {
    return {
      label: "⏸ Deferred",
      className: "border-amber-500/40 bg-amber-500/15 text-amber-200",
    };
  }
  return {
    label: "○ Pending",
    className: "border-indigo-500/40 bg-indigo-500/15 text-indigo-200",
  };
}

export function WeeklyPlanAndFeed({
  refreshKey,
  onPlanChanged,
}: WeeklyPlanAndFeedProps) {
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [events, setEvents] = useState<ActivityFeedEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingActionId, setUpdatingActionId] = useState<string | null>(null);

  async function fetchPlanAndFeed() {
    setIsLoading(true);
    setError(null);
    try {
      const [planRes, feedRes] = await Promise.all([
        fetch("/api/weekly-plan"),
        fetch("/api/activity-feed"),
      ]);
      const planJson = await readJsonSafely<ApiEnvelope<WeeklyPlan>>(planRes);
      const feedJson =
        await readJsonSafely<ApiEnvelope<ActivityFeedPayload>>(feedRes);

      if (!planRes.ok || !planJson.ok || !planJson.data) {
        throw new Error(planJson.error || "Failed to load weekly plan.");
      }
      if (!feedRes.ok || !feedJson.ok || !feedJson.data) {
        throw new Error(feedJson.error || "Failed to load activity feed.");
      }

      setPlan(planJson.data);
      setEvents(feedJson.data.events);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load plan and feed."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchPlanAndFeed();
  }, [refreshKey]);

  async function updateActionStatus(
    actionId: string,
    nextStatus: WeeklyActionStatus
  ) {
    setUpdatingActionId(actionId);
    setError(null);
    try {
      const res = await fetch(
        `/api/weekly-plan/actions/${encodeURIComponent(actionId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );
      const payload = await readJsonSafely<ApiEnvelope<WeeklyPlan>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Failed to update action.");
      }
      setPlan(payload.data);
      onPlanChanged();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to update weekly action."
      );
    } finally {
      setUpdatingActionId(null);
    }
  }

  if (isLoading && !plan) {
    return (
      <div
        role="status"
        aria-busy="true"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 h-56 animate-pulse"
      />
    );
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      {/* Weekly Plan Checklist (2 columns) */}
      <section
        aria-labelledby="weekly-plan-heading"
        className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <span className="inline-block rounded-full border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
              PRIORITIZED WEEKLY PLAN
            </span>
            <h2
              id="weekly-plan-heading"
              className="mt-2 text-2xl font-bold text-white"
            >
              This Week&apos;s Top Actions
            </h2>
            {plan && (
              <p className="mt-1 text-xs text-slate-300">
                Biggest readiness gap:{" "}
                <strong>
                  {plan.topReadinessGap.label} ({plan.topReadinessGap.value}%)
                </strong>
              </p>
            )}
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={() => void fetchPlanAndFeed()}
              className="rounded bg-rose-500 px-3 py-1 font-semibold text-white cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {plan && (
          <ol className="space-y-4">
            {plan.actions.map((action) => {
              const badge = getActionStatusBadge(action.status);
              const busy = updatingActionId === action.id;

              return (
                <li
                  key={action.id}
                  className={`rounded-xl border p-4 space-y-3 transition ${
                    action.status === "completed"
                      ? "border-emerald-500/30 bg-emerald-500/5"
                      : action.status === "dismissed"
                        ? "border-slate-800 bg-slate-950/40 opacity-75"
                        : "border-slate-800 bg-slate-950/70"
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
                        <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
                          Priority #{action.priority}
                        </span>
                        <span
                          className={`rounded border px-2 py-0.5 ${badge.className}`}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <h3
                        className={`text-sm font-bold ${
                          action.status === "completed"
                            ? "line-through text-slate-400"
                            : "text-white"
                        }`}
                      >
                        {action.title}
                      </h3>
                    </div>

                    <span className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-200">
                      {action.expectedImpact}
                    </span>
                  </div>

                  <p className="text-xs text-slate-300">{action.reason}</p>

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {action.status !== "completed" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void updateActionStatus(action.id, "completed")
                        }
                        className="rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition cursor-pointer"
                      >
                        Complete
                      </button>
                    )}
                    {action.status !== "deferred" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void updateActionStatus(action.id, "deferred")
                        }
                        className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 transition cursor-pointer"
                      >
                        Defer
                      </button>
                    )}
                    {action.status !== "dismissed" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void updateActionStatus(action.id, "dismissed")
                        }
                        className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400 transition cursor-pointer"
                      >
                        Dismiss
                      </button>
                    )}
                    {action.status !== "pending" && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          void updateActionStatus(action.id, "pending")
                        }
                        className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-800 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 transition cursor-pointer"
                      >
                        Reopen
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        )}
      </section>

      {/* Activity Feed (latest 10 server-logged events) */}
      <section
        aria-labelledby="activity-feed-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
      >
        <div className="border-b border-slate-800 pb-4">
          <h2
            id="activity-feed-heading"
            className="text-lg font-bold text-white"
          >
            Activity Feed (Latest 10)
          </h2>
          <p className="text-xs text-slate-400">
            Logged automatically on evaluations, skill proof updates, gap
            shifts, re-matching, and plan updates.
          </p>
        </div>

        {events.length === 0 ? (
          <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
            No events logged yet. Complete a roadmap task, submit a Proof
            Challenge, or update a weekly action to see live activity.
          </p>
        ) : (
          <ul className="space-y-3">
            {events.map((ev) => (
              <li
                key={ev.id}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-medium text-indigo-200">
                    {ev.eventType.replace(/_/g, " ")}
                  </span>
                  <time
                    dateTime={ev.timestamp}
                    className="text-slate-400"
                  >
                    {new Date(ev.timestamp).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                      second: "2-digit",
                    })}
                  </time>
                </div>
                <p className="text-xs text-slate-200">{ev.message}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

