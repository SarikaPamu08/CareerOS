import { useCallback, useEffect, useState } from "react";
import type {
  OpportunitiesPayload,
  OpportunityMatchResult,
  OpportunityType,
} from "../types/step6.ts";
import { fetchApiEnvelope } from "../utils/safeFetchJson.ts";
import { getSessionId } from "../utils/sessionId.ts";
import { OpportunityCard } from "./OpportunityCard.tsx";

const TYPE_FILTERS: { value: "all" | OpportunityType; label: string }[] = [
  { value: "all", label: "All Types" },
  { value: "internship", label: "Internships" },
  { value: "micro-internship", label: "Micro-internships" },
  { value: "hackathon", label: "Hackathons" },
  { value: "workshop", label: "Workshops" },
];

/** Displays ranked opportunity matches with type filtering. */
export function OpportunitiesPanel({ refreshKey }: { refreshKey: number }) {
  const [typeFilter, setTypeFilter] = useState<"all" | OpportunityType>("all");
  const [opportunities, setOpportunities] = useState<OpportunityMatchResult[]>(
    []
  );
  const [demoNotice, setDemoNotice] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  const loadOpportunities = useCallback(() => {
    const query =
      typeFilter === "all" ? "" : `?type=${encodeURIComponent(typeFilter)}`;
    return fetchApiEnvelope<OpportunitiesPayload>(
      `/api/opportunities${query}`,
      { headers: { "x-session-id": getSessionId() } },
      "Failed to load opportunities."
    );
  }, [typeFilter]);

  useEffect(() => {
    let cancelled = false;
    loadOpportunities()
      .then((data) => {
        if (cancelled) return;
        setOpportunities(data.opportunities);
        setDemoNotice(data.demoNotice);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load opportunities."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadOpportunities, refreshKey, reloadTick]);

  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }

  return (
    <section aria-labelledby="opportunities-heading" className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
              DEMO DATA • OPPORTUNITY MATCHER
            </span>
            <h2
              id="opportunities-heading"
              className="mt-2 text-2xl font-bold text-white"
            >
              Matched Opportunities
            </h2>
            <p className="mt-1 text-sm text-slate-300">
              Ranked using only artifact-backed or evidence-verified skills
              (claimed skills do not count until proven).
            </p>
            {demoNotice && (
              <p className="mt-1 text-xs text-slate-400">{demoNotice}</p>
            )}
          </div>
        </div>

        {/* Filter buttons by opportunity type */}
        <div
          role="group"
          aria-label="Filter opportunities by type"
          className="flex flex-wrap gap-2"
        >
          {TYPE_FILTERS.map((filter) => {
            const active = typeFilter === filter.value;
            return (
              <button
                key={filter.value}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setIsLoading(true);
                  setTypeFilter(filter.value);
                }}
                className={`rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${
                  active
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {filter.label}
              </button>
            );
          })}
        </div>
      </div>

      {isLoading && (
        <div
          role="status"
          aria-busy="true"
          className="grid gap-4 md:grid-cols-2 animate-pulse"
        >
          {[0, 1, 2, 3].map((idx) => (
            <div
              key={idx}
              className="h-56 rounded-2xl border border-slate-800 bg-slate-900/60"
            />
          ))}
        </div>
      )}

      {!isLoading && error && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-3"
        >
          <p className="text-sm text-rose-200">{error}</p>
          <button
            type="button"
            onClick={handleRetry}
            className="rounded-lg bg-rose-500 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 cursor-pointer"
          >
            Retry
          </button>
        </div>
      )}

      {!isLoading && !error && (
        <div className="grid gap-6 md:grid-cols-2">
          {opportunities.map((opp) => (
            <OpportunityCard key={opp.id} opp={opp} />
          ))}
        </div>
      )}
    </section>
  );
}
