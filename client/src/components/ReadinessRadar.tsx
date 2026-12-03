import { useCallback, useEffect, useState } from "react";
import type { ReadinessReport } from "../types/readiness.ts";
import { fetchApiEnvelope } from "../utils/safeFetchJson.ts";
import { getSessionId } from "../utils/sessionId.ts";
import {
  ReadinessComponentList,
  ReadinessFormulaBreakdown,
} from "./ReadinessComponentList.tsx";
import { ReadinessRadarChart } from "./ReadinessRadarChart.tsx";

interface ReadinessRadarProps {
  readinessBefore: ReadinessReport | null;
  readinessAfter: ReadinessReport | null;
  refreshKey: number;
  onNavigateToPassport: (slug: string) => void;
}

/** Displays the deterministic 5-component Readiness Radar and Passport link. */
export function ReadinessRadar({
  readinessBefore,
  readinessAfter,
  refreshKey,
  onNavigateToPassport,
}: ReadinessRadarProps) {
  const [fetchedReport, setFetchedReport] = useState<ReadinessReport | null>(
    null
  );
  const [isLoading, setIsLoading] = useState(!readinessAfter);
  const [error, setError] = useState<string | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const loadReadiness = useCallback(() => {
    return fetchApiEnvelope<ReadinessReport>(
      "/api/readiness",
      { headers: { "x-session-id": getSessionId() } },
      "Failed to load Readiness Radar."
    );
  }, []);

  useEffect(() => {
    if (readinessAfter) return;
    let cancelled = false;
    loadReadiness()
      .then((data) => {
        if (cancelled) return;
        setFetchedReport(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load Readiness Radar."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadReadiness, readinessAfter, refreshKey, reloadTick]);

  const report = readinessAfter ?? fetchedReport;
  const effectiveLoading = !readinessAfter && isLoading;

  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }

  if (effectiveLoading) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading Readiness Radar"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4 animate-pulse"
      >
        <div className="h-7 w-56 rounded bg-slate-800" />
        <div className="h-64 w-full rounded-xl bg-slate-800" />
      </div>
    );
  }

  if (error || !report) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-3"
      >
        <h2 className="text-lg font-bold text-rose-200">
          Unable to load Readiness Radar
        </h2>
        <p className="text-sm text-rose-300">{error ?? "No data available."}</p>
        <button
          type="button"
          onClick={handleRetry}
          className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const delta =
    readinessBefore && readinessAfter
      ? readinessAfter.totalScore - readinessBefore.totalScore
      : null;

  return (
    <section aria-labelledby="readiness-radar-heading" className="space-y-6">
      {/* Overall Readiness Card */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-block rounded-full border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-0.5 text-xs font-medium text-indigo-300">
              READINESS RADAR • DETERMINISTIC SCORE
            </span>
            <h2
              id="readiness-radar-heading"
              className="text-2xl font-bold text-white"
            >
              {report.careerTitle} Readiness: {report.totalScore}%
            </h2>
            <p className="text-sm text-slate-300">{report.explanation}</p>
          </div>

          <a
            href="/career-passport/aarav"
            onClick={(e) => {
              e.preventDefault();
              onNavigateToPassport("aarav");
            }}
            className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition"
          >
            View Public Career Passport →
          </a>
        </div>

        {/* Before / After submission change banner */}
        {readinessBefore && readinessAfter && delta !== null && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4"
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
              Latest Submission Impact (Before → After)
            </p>
            <p className="mt-1 text-sm text-slate-100">
              Readiness changed from{" "}
              <strong>{readinessBefore.totalScore}%</strong> to{" "}
              <strong>{readinessAfter.totalScore}%</strong> (
              {delta >= 0 ? `+${delta}` : delta} percentage points) —{" "}
              {readinessAfter.explanation}
            </p>
          </div>
        )}

        <div className="grid gap-8 lg:grid-cols-2 items-center">
          <ReadinessRadarChart
            totalScore={report.totalScore}
            components={report.components}
            beforeComponents={readinessBefore?.components}
          />
          <ReadinessFormulaBreakdown
            components={report.components}
            beforeComponents={readinessBefore?.components}
          />
        </div>
      </div>

      <ReadinessComponentList components={report.components} />
    </section>
  );
}
