import { useEffect, useState } from "react";
import type { ApiEnvelope } from "../types/roadmap.ts";
import type { ReadinessComponent, ReadinessReport } from "../types/readiness.ts";
import { readJsonSafely } from "../utils/safeFetchJson.ts";

interface ReadinessRadarProps {
  readinessBefore: ReadinessReport | null;
  readinessAfter: ReadinessReport | null;
  refreshKey: number;
  onNavigateToPassport: (slug: string) => void;
}

// Compute SVG polygon coordinates for a 5-axis radar chart
function getRadarPoint(
  index: number,
  total: number,
  percent: number,
  cx: number,
  cy: number,
  radius: number
): { x: number; y: number } {
  const angle = -Math.PI / 2 + (index * 2 * Math.PI) / total;
  const r = (Math.max(0, Math.min(100, percent)) / 100) * radius;
  return {
    x: cx + r * Math.cos(angle),
    y: cy + r * Math.sin(angle),
  };
}

function buildPolygonPoints(
  components: ReadinessComponent[],
  cx: number,
  cy: number,
  radius: number
): string {
  return components
    .map((comp, idx) => {
      const pt = getRadarPoint(idx, components.length, comp.value, cx, cy, radius);
      return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
    })
    .join(" ");
}

export function ReadinessRadar({
  readinessBefore,
  readinessAfter,
  refreshKey,
  onNavigateToPassport,
}: ReadinessRadarProps) {
  const [report, setReport] = useState<ReadinessReport | null>(readinessAfter);
  const [isLoading, setIsLoading] = useState(!readinessAfter);
  const [error, setError] = useState<string | null>(null);

  async function fetchReadiness() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/readiness");
      const payload = await readJsonSafely<ApiEnvelope<ReadinessReport>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Failed to load readiness report.");
      }
      setReport(payload.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load readiness report."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchReadiness();
  }, [readinessAfter, refreshKey]);

  if (isLoading) {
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
          onClick={() => void fetchReadiness()}
          className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  const cx = 170;
  const cy = 155;
  const maxRadius = 100;
  const gridLevels = [25, 50, 75, 100];
  const delta =
    readinessBefore && readinessAfter
      ? readinessAfter.totalScore - readinessBefore.totalScore
      : null;

  return (
    <section
      aria-labelledby="readiness-radar-heading"
      className="space-y-6"
    >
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

          <div className="flex flex-wrap items-center gap-3">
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
        </div>

        {/* Before / After submission change banner */}
        {readinessBefore && readinessAfter && delta !== null && (
          <div
            role="status"
            className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div>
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
          </div>
        )}

        {/* SVG Pentagon Radar + Legend */}
        <div className="grid gap-8 lg:grid-cols-2 items-center">
          <div className="flex flex-col items-center rounded-xl border border-slate-800 bg-slate-950/60 p-4">
            <svg
              viewBox="0 0 340 315"
              className="w-full max-w-sm"
              role="img"
              aria-label={`Readiness radar chart showing ${report.totalScore}% overall readiness across 5 dimensions`}
            >
              {/* Concentric pentagon grid rings */}
              {gridLevels.map((level) => {
                const pts = report.components
                  .map((_, idx) => {
                    const p = getRadarPoint(
                      idx,
                      report.components.length,
                      level,
                      cx,
                      cy,
                      maxRadius
                    );
                    return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
                  })
                  .join(" ");
                return (
                  <polygon
                    key={level}
                    points={pts}
                    fill="none"
                    stroke="#334155"
                    strokeWidth="1"
                  />
                );
              })}

              {/* Radial axis lines and labels */}
              {report.components.map((comp, idx) => {
                const outer = getRadarPoint(
                  idx,
                  report.components.length,
                  100,
                  cx,
                  cy,
                  maxRadius
                );
                const labelPt = getRadarPoint(
                  idx,
                  report.components.length,
                  125,
                  cx,
                  cy,
                  maxRadius
                );
                return (
                  <g key={comp.key}>
                    <line
                      x1={cx}
                      y1={cy}
                      x2={outer.x}
                      y2={outer.y}
                      stroke="#334155"
                      strokeWidth="1"
                    />
                    <text
                      x={labelPt.x}
                      y={labelPt.y}
                      textAnchor="middle"
                      dominantBaseline="middle"
                      fill="#cbd5e1"
                      fontSize="10"
                      fontWeight="600"
                    >
                      {comp.label} ({comp.value}%)
                    </text>
                  </g>
                );
              })}

              {/* Optional Before polygon (dashed) */}
              {readinessBefore && (
                <polygon
                  points={buildPolygonPoints(
                    readinessBefore.components,
                    cx,
                    cy,
                    maxRadius
                  )}
                  fill="rgba(148, 163, 184, 0.12)"
                  stroke="#94a3b8"
                  strokeWidth="1.5"
                  strokeDasharray="4 3"
                />
              )}

              {/* Current / After polygon */}
              <polygon
                points={buildPolygonPoints(
                  report.components,
                  cx,
                  cy,
                  maxRadius
                )}
                fill="rgba(99, 102, 241, 0.30)"
                stroke="#818cf8"
                strokeWidth="2.5"
              />

              {/* Dots on current vertices */}
              {report.components.map((comp, idx) => {
                const pt = getRadarPoint(
                  idx,
                  report.components.length,
                  comp.value,
                  cx,
                  cy,
                  maxRadius
                );
                return (
                  <circle
                    key={comp.key}
                    cx={pt.x}
                    cy={pt.y}
                    r="4"
                    fill="#a5b4fc"
                  />
                );
              })}
            </svg>

            <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-400" />
                Current readiness
              </span>
              {readinessBefore && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border border-dashed border-slate-400" />
                  Before last submission
                </span>
              )}
            </div>
          </div>

          {/* Formula breakdown summary */}
          <div className="space-y-3">
            <h3 className="text-sm font-bold uppercase tracking-wide text-slate-300">
              Weighted Formula Breakdown
            </h3>
            <p className="text-xs text-slate-400">
              Readiness = 0.35 × Evidence Coverage + 0.25 × Evidence Quality +
              0.20 × Role Relevance + 0.10 × Interest Alignment + 0.10 ×
              Practical Constraints
            </p>
            <ul className="space-y-2.5">
              {report.components.map((comp) => {
                const beforeComp = readinessBefore?.components.find(
                  (c) => c.key === comp.key
                );
                const compDelta = beforeComp ? comp.value - beforeComp.value : 0;

                return (
                  <li
                    key={comp.key}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-white">
                        {comp.label}{" "}
                        <span className="text-xs font-normal text-slate-400">
                          (weight {Math.round(comp.weight * 100)}%)
                        </span>
                      </span>
                      <span className="text-sm font-bold text-indigo-300">
                        {comp.value}%
                        {beforeComp && compDelta !== 0 && (
                          <span className="ml-1.5 text-xs text-emerald-300">
                            ({compDelta > 0 ? `+${compDelta}` : compDelta}%)
                          </span>
                        )}
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{comp.why}</p>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      </div>

      {/* Detailed 5-component explanations (every percentage has its full explanation, evidence, gaps, and top action) */}
      <section aria-labelledby="readiness-components-heading" className="space-y-4">
        <h3
          id="readiness-components-heading"
          className="text-lg font-bold text-white"
        >
          Component Details &amp; Highest-Impact Next Actions
        </h3>
        <div className="grid gap-4 md:grid-cols-2">
          {report.components.map((comp) => (
            <article
              key={comp.key}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <h4 className="text-base font-bold text-white">{comp.label}</h4>
                <span className="rounded-full border border-indigo-500/40 bg-indigo-500/15 px-3 py-0.5 text-xs font-bold text-indigo-200">
                  {comp.value}% • weight {Math.round(comp.weight * 100)}%
                </span>
              </div>

              <p className="text-sm text-slate-200">{comp.why}</p>

              <div className="grid gap-3 sm:grid-cols-2 text-xs">
                <div>
                  <p className="font-semibold text-emerald-300">
                    Supporting evidence
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                    {comp.supportingEvidence.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-amber-300">
                    What is missing
                  </p>
                  <ul className="mt-1 list-disc space-y-1 pl-4 text-slate-300">
                    {comp.whatIsMissing.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-3 text-xs text-slate-100">
                <span className="font-semibold text-indigo-300">
                  Single best action:
                </span>{" "}
                {comp.topAction}
              </div>
            </article>
          ))}
        </div>
      </section>
    </section>
  );
}

