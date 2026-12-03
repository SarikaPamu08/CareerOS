import { useCallback, useEffect, useState } from "react";
import type { PublicCareerPassport } from "../types/readiness.ts";
import { escapeAiText } from "../utils/escapeAiText.ts";
import { fetchApiEnvelope } from "../utils/safeFetchJson.ts";
import { getSessionId } from "../utils/sessionId.ts";
import { PassportCompletedChallenges } from "./PassportCompletedChallenges.tsx";
import { PassportSkillGroups } from "./PassportSkillGroups.tsx";

interface CareerPassportPageProps {
  slug: string;
  onBackToApp: () => void;
}

/** Public Career Passport view at /career-passport/:slug (no login required). */
export function CareerPassportPage({
  slug,
  onBackToApp,
}: CareerPassportPageProps) {
  const [passport, setPassport] = useState<PublicCareerPassport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reloadTick, setReloadTick] = useState(0);

  const loadPassport = useCallback(() => {
    return fetchApiEnvelope<PublicCareerPassport>(
      `/api/passport/${encodeURIComponent(slug)}`,
      { headers: { "x-session-id": getSessionId() } },
      "Failed to load Career Passport."
    );
  }, [slug]);

  useEffect(() => {
    let cancelled = false;
    loadPassport()
      .then((data) => {
        if (cancelled) return;
        setPassport(data);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(
          err instanceof Error ? err.message : "Failed to load Career Passport."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadPassport, reloadTick]);

  function handleRetry() {
    setIsLoading(true);
    setError(null);
    setReloadTick((t) => t + 1);
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              PUBLIC CAREER PASSPORT
            </span>
            <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
              CareerOS Passport
            </h1>
          </div>

          <button
            type="button"
            onClick={onBackToApp}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
          >
            ← Back to CareerOS Workspace
          </button>
        </header>

        <main>
          {isLoading && (
            <div
              role="status"
              aria-busy="true"
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4 animate-pulse"
            >
              <div className="h-8 w-64 rounded bg-slate-800" />
              <div className="h-24 w-full rounded-xl bg-slate-800" />
              <div className="h-44 w-full rounded-xl bg-slate-800" />
            </div>
          )}

          {!isLoading && error && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-4"
            >
              <h2 className="text-lg font-bold text-rose-200">
                Could not load Career Passport
              </h2>
              <p className="text-sm text-rose-300">{error}</p>
              <button
                type="button"
                onClick={handleRetry}
                className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 transition cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {!isLoading && !error && passport && (
            <div className="space-y-8">
              <section
                aria-labelledby="passport-identity-heading"
                className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1">
                    <h2
                      id="passport-identity-heading"
                      className="text-3xl font-bold text-white"
                    >
                      {passport.name}
                    </h2>
                    <p className="text-sm text-slate-300">{passport.stage}</p>
                    <p className="text-sm font-medium text-indigo-300">
                      Chosen path: {passport.chosenPath}
                    </p>
                  </div>

                  <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/15 px-5 py-3 text-center">
                    <p className="text-xs font-semibold uppercase tracking-wide text-indigo-200">
                      Readiness Score
                    </p>
                    <p className="text-3xl font-extrabold text-white">
                      {passport.readinessScore}%
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-300 border-t border-slate-800 pt-3">
                  {passport.readinessExplanation}
                </p>

                <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
                      What I can do
                    </h3>
                    <span className="rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-medium text-indigo-200">
                      {passport.whatICanDo.label}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed text-slate-100">
                    {escapeAiText(passport.whatICanDo.text)}
                  </p>
                </div>
              </section>

              {passport.mismatches.length > 0 && (
                <section
                  aria-labelledby="passport-mismatches-heading"
                  className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-5 space-y-2"
                >
                  <h2
                    id="passport-mismatches-heading"
                    className="text-sm font-bold text-amber-200"
                  >
                    ⚠ Evidence Mismatches &amp; Unverified Claims
                  </h2>
                  <ul className="list-disc space-y-1 pl-4 text-xs text-amber-100">
                    {passport.mismatches.map((flag) => (
                      <li key={flag}>{flag}</li>
                    ))}
                  </ul>
                </section>
              )}

              <PassportSkillGroups skillGroups={passport.skillGroups} />
              <PassportCompletedChallenges
                completedChallenges={passport.completedChallenges}
              />
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
