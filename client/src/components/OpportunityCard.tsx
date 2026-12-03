import type { OpportunityMatchResult } from "../types/step6.ts";

/** Renders a single opportunity match card with deadline and missing proof info. */
export function OpportunityCard({ opp }: { opp: OpportunityMatchResult }) {
  return (
    <article className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4">
      <div className="space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
              <span className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-amber-200">
                DEMO DATA
              </span>
              <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 capitalize text-slate-200">
                {opp.type}
              </span>
              {opp.isDeadlineSoon && (
                <span className="rounded border border-rose-500/50 bg-rose-500/20 px-2 py-0.5 text-rose-200">
                  ⏰ Deadline within 7 days ({opp.daysUntilDeadline}d left)
                </span>
              )}
            </div>
            <h3 className="text-lg font-bold text-white">{opp.title}</h3>
            <p className="text-xs text-slate-400">
              {opp.organization} • {opp.locationRemote} • {opp.timeCommitment}
            </p>
          </div>

          <span className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-200">
            {opp.fitScore}% match
          </span>
        </div>

        {/* Plain-language match explanation */}
        <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 text-xs leading-relaxed text-slate-200">
          {opp.explanation}
        </p>

        <dl className="grid grid-cols-2 gap-3 text-xs">
          <div>
            <dt className="font-semibold text-slate-400">Deadline</dt>
            <dd className="mt-0.5 text-slate-100">
              {opp.deadline} {opp.isDeadlineSoon ? "(Due soon)" : ""}
            </dd>
          </div>
          <div>
            <dt className="font-semibold text-slate-400">Stage Eligibility</dt>
            <dd className="mt-0.5 text-slate-200">{opp.stageEligibility}</dd>
          </div>
        </dl>

        {/* Required skills */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Required Skills
          </h4>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {opp.requiredSkills.map((skill) => {
              const matched = opp.matchedSkills.includes(skill);
              return (
                <li
                  key={skill}
                  className={`rounded border px-2 py-0.5 text-xs ${
                    matched
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                      : "border-slate-700 bg-slate-800 text-slate-300"
                  }`}
                >
                  {skill}
                  {matched ? " ✓" : ""}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Missing requirements */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Missing Requirements
          </h4>
          {opp.missingRequirements.length === 0 ? (
            <p className="mt-1 text-xs text-emerald-300">
              ✓ All required skills are backed by proof!
            </p>
          ) : (
            <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-amber-200">
              {opp.missingRequirements.map((req) => (
                <li key={req}>{req}</li>
              ))}
            </ul>
          )}
        </div>

        <p className="text-xs text-slate-400">
          <strong className="text-slate-300">Career value:</strong>{" "}
          {opp.careerValue}
        </p>
      </div>

      <div className="pt-3 border-t border-slate-800 flex items-center justify-between text-xs">
        <span className="text-slate-400">{opp.eligibility}</span>
        <a
          href={opp.applicationLink}
          target="_blank"
          rel="noreferrer"
          className="shrink-0 ml-3 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1.5 font-semibold text-indigo-200 hover:bg-indigo-500/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
        >
          Demo link ↗
        </a>
      </div>
    </article>
  );
}
