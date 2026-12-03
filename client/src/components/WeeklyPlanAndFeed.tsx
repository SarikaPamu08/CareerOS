import { useCallback, useEffect, useState } from "react";
import type {
  ActivityFeedEvent,
  ActivityFeedPayload,
  WeeklyActionStatus,
  WeeklyPlan,
} from "../types/step6.ts";
import { fetchApiEnvelope } from "../utils/safeFetchJson.ts";
import { getSessionId } from "../utils/sessionId.ts";
import { ActivityFeedPanel } from "./ActivityFeedPanel.tsx";
import { WeeklyActionCard } from "./WeeklyActionCard.tsx";

interface WeeklyPlanAndFeedProps {
  refreshKey: number;
  onPlanChanged: () => void;
}

/** Shows the prioritized weekly checklist alongside the live activity feed. */
export function WeeklyPlanAndFeed({
  refreshKey,
  onPlanChanged,
}: WeeklyPlanAndFeedProps) {
  const [plan, setPlan] = useState<WeeklyPlan | null>(null);
  const [events, setEvents] = useState<ActivityFeedEvent[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [updatingActionId, setUpdatingActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  const loadPlanAndFeed = useCallback(() => {
    const headers = { "x-session-id": getSessionId() };
    return Promise.all([
      fetchApiEnvelope<WeeklyPlan>(
        "/api/weekly-plan",
        { headers },
        "Failed to load weekly plan."
      ),
      fetchApiEnvelope<ActivityFeedPayload>(
        "/api/activity-feed",
        { headers },
        "Failed to load activity feed."
      ),
    ]);
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadPlanAndFeed()
      .then(([planData, feedData]) => {
        if (cancelled) return;
        setPlan(planData);
        setEvents(feedData.events);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error
            ? err.message
            : "Failed to load weekly plan & feed."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadPlanAndFeed, refreshKey, reloadTick]);

  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }

  async function updateActionStatus(
    actionId: string,
    status: WeeklyActionStatus
  ) {
    setUpdatingActionId(actionId);
    setError(null);
    try {
      const updatedPlan = await fetchApiEnvelope<WeeklyPlan>(
        `/api/weekly-plan/actions/${encodeURIComponent(actionId)}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            "x-session-id": getSessionId(),
          },
          body: JSON.stringify({ status }),
        },
        "Failed to update action."
      );
      setPlan(updatedPlan);
      onPlanChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update action.");
    } finally {
      setUpdatingActionId(null);
    }
  }

  if (isLoading) {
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
      <section
        aria-labelledby="weekly-plan-heading"
        className="lg:col-span-2 rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
      >
        <div className="border-b border-slate-800 pb-4">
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

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200 flex items-center justify-between gap-3"
          >
            <span>{error}</span>
            <button
              type="button"
              onClick={handleRetry}
              className="rounded bg-rose-500 px-3 py-1 font-semibold text-white cursor-pointer"
            >
              Retry
            </button>
          </div>
        )}

        {plan && (
          <ol className="space-y-4">
            {plan.actions.map((action) => (
              <WeeklyActionCard
                key={action.id}
                action={action}
                busy={updatingActionId === action.id}
                onUpdateStatus={(id, st) => void updateActionStatus(id, st)}
              />
            ))}
          </ol>
        )}
      </section>

      <ActivityFeedPanel events={events} />
    </div>
  );
}
