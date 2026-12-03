import type { PublicCareerPassport } from "../types/readiness.ts";
import { escapeAiText } from "../utils/escapeAiText.ts";

interface PassportCompletedChallengesProps {
  completedChallenges: PublicCareerPassport["completedChallenges"];
}

/** Displays completed Proof Challenges with scores, AI summaries, and project links. */
export function PassportCompletedChallenges({
  completedChallenges,
}: PassportCompletedChallengesProps) {
  return (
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

      {completedChallenges.length === 0 ? (
        <p className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 text-sm text-slate-300">
          No accepted Proof Challenges yet. Submit a challenge in the Proof
          Challenge Studio to publish verified project proof here.
        </p>
      ) : (
        <ul className="space-y-4">
          {completedChallenges.map((item, idx) => (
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
                  <h3 className="text-lg font-bold text-white">{item.title}</h3>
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
  );
}
