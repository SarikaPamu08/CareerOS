import { useEffect, useState } from "react";
import type { ApiEnvelope } from "../types/roadmap.ts";
import type {
  PassportSkillGroup,
  PublicCareerPassport,
} from "../types/readiness.ts";
import { escapeAiText } from "../utils/escapeAiText.ts";
import { readJsonSafely } from "../utils/safeFetchJson.ts";

interface CareerPassportPageProps {
  slug: string;
  onBackToApp: () => void;
}

function SkillGroupCard({
  title,
  badgeText,
  badgeClass,
  group,
}: {
  title: string;
  badgeText: string;
  badgeClass: string;
  group: PassportSkillGroup;
}) {
  return (
    <section className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-white">{title}</h3>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
        >
          {badgeText} ({group.skills.length})
        </span>
      </div>
      <p className="text-xs text-slate-400">{group.explanation}</p>

      {group.skills.length === 0 ? (
        <p className="rounded-lg border border-slate-800 bg-slate-950/60 px-3 py-2 text-xs text-slate-400">
          No skills in this group yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {group.skills.map((entry) => (
            <li
              key={entry.skill}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1"
            >
              <p className="text-sm font-semibold text-white">{entry.skill}</p>
              <p className="text-xs text-slate-300">{entry.evidenceNote}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

// Public Career Passport page (/career-passport/:slug) showing only sanitized public fields
export function CareerPassportPage({
  slug,
  onBackToApp,
}: CareerPassportPageProps) {
  const [passport, setPassport] = useState<PublicCareerPassport | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function fetchPassport() {
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/passport/${encodeURIComponent(slug)}`);
      const payload =
        await readJsonSafely<ApiEnvelope<PublicCareerPassport>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Career Passport not found.");
      }
      setPassport(payload.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Unable to load Career Passport."
      );
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    void fetchPassport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug]);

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
                onClick={() => void fetchPassport()}
                className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 transition cursor-pointer"
              >
                Retry
              </button>
            </div>
          )}

          {!isLoading && !error && passport && (
            <div className="space-y-8">
              {/* Public Identity & Readiness Header */}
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

                {/* Explanation paired directly with the readiness percentage */}
                <p className="text-xs text-slate-300 border-t border-slate-800 pt-3">
                  {passport.readinessExplanation}
                </p>

                {/* "What I can do" capability summary */}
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

              {/* Mismatches / Claimed-without-proof flags */}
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

              {/* THREE Separate Skill Groups */}
              <section
                aria-labelledby="passport-skills-heading"
                className="space-y-4"
              >
                <h2
                  id="passport-skills-heading"
                  className="text-xl font-bold text-white"
                >
                  Skill Proof Tiers
                </h2>
                <div className="grid gap-6 lg:grid-cols-3">
                  <SkillGroupCard
                    title="Evidence-verified"
                    badgeText="★ Verified"
                    badgeClass="border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
                    group={passport.skillGroups.evidenceVerified}
                  />
                  <SkillGroupCard
                    title="Artifact-backed"
                    badgeText="✓ Artifact"
                    badgeClass="border-indigo-500/40 bg-indigo-500/15 text-indigo-200"
                    group={passport.skillGroups.artifactBacked}
                  />
                  <SkillGroupCard
                    title="Claimed"
                    badgeText="⚑ Claimed"
                    badgeClass="border-amber-500/40 bg-amber-500/15 text-amber-200"
                    group={passport.skillGroups.claimed}
                  />
                </div>
              </section>

              {/* Completed Proof Challenges */}
              <section
                aria-labelledby="passport-challenges-heading"
                className="space-y-4"
              >
                <h2
                  id="passport-challenges-heading"
                  className="text-xl font-bold text-white"
                >
                  Completed Proof Challenges
                </h2>

                {passport.completedChallenges.length === 0 ? (
                  <p className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">
                    No accepted Proof Challenges yet. Submit a challenge in the
                    Proof Challenge Studio to publish verified project proof
                    here.
                  </p>
                ) : (
                  <ul className="space-y-4">
                    {passport.completedChallenges.map((item, idx) => (
                      <li
                        key={`${item.title}-${idx}`}
                        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-full border border-indigo-500/40 bg-indigo-500/15 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-200">
                                {item.assessmentLabel}
                              </span>
                              <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] text-slate-300 capitalize">
                                Confidence: {item.confidence}
                              </span>
                            </div>
                            <h3 className="text-lg font-bold text-white">
                              {item.title}
                            </h3>
                          </div>

                          <span className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-3.5 py-1.5 text-sm font-bold text-emerald-200">
                            {item.score}/100
                          </span>
                        </div>

                        <p className="text-sm leading-relaxed text-slate-200">
                          {escapeAiText(item.summary)}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                          <a
                            href={item.projectLinks.githubRepoUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-semibold text-indigo-300 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
                          >
                            GitHub Repository ↗
                          </a>
                          {item.projectLinks.liveDemoUrl && (
                            <a
                              href={item.projectLinks.liveDemoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-1.5 font-semibold text-emerald-300 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
                            >
                              Live Demo ↗
                            </a>
                          )}
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

