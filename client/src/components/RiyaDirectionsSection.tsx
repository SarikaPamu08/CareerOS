import type { ExplorationRecommendation } from "../../../shared/types.ts";
import { escapeAiText } from "../utils/escapeAiText.ts";

/** Displays Riya's 3 exploratory bio + coding directions (never a final stream recommendation). */
export function RiyaDirectionsSection({
  recommendations,
}: {
  recommendations: ExplorationRecommendation[];
}) {
  return (
    <section aria-labelledby="riya-directions-heading" className="space-y-4">
      <div>
        <h2
          id="riya-directions-heading"
          className="text-xl font-bold text-white"
        >
          3 Exploratory Directions (Reversible Previews)
        </h2>
        <p className="text-xs text-slate-300">
          Ranked from your current interests and weekly time — use these to test
          topics before ever choosing a final stream.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {recommendations.map((dir, index) => (
          <article
            key={dir.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
          >
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-200">
                    EXPLORATORY #{index + 1} • REVERSIBLE
                  </span>
                  <h3 className="mt-1.5 text-lg font-bold text-white">
                    {dir.title}
                  </h3>
                </div>
                <span className="shrink-0 rounded-full border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 text-sm font-bold text-indigo-200">
                  {dir.fitScore}% fit
                </span>
              </div>

              {/* Gemini or deterministic fallback exploratory explanation */}
              <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 space-y-1.5">
                <span className="inline-block rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-medium text-slate-300">
                  {dir.explanationLabel}
                </span>
                <p className="text-xs leading-relaxed text-slate-200">
                  {escapeAiText(dir.whyThisFits)}
                </p>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Subjects &amp; Streams (Non-Binding)
                </h4>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                  {dir.relevantSubjectsAndStreams.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                  Foundational Skills
                </h4>
                <ul className="mt-1.5 flex flex-wrap gap-1.5">
                  {dir.foundationalSkills.map((skill) => (
                    <li
                      key={skill}
                      className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-xs text-slate-200"
                    >
                      {skill}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-100">
                <strong className="text-emerald-200">
                  Low-cost beginner activity:
                </strong>{" "}
                {dir.lowCostBeginnerActivity}
              </div>

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                  Uncertainties &amp; Reversible Alternatives
                </h4>
                <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-slate-300">
                  {dir.uncertainties.map((u) => (
                    <li key={u}>{u}</li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-slate-400">
                  <strong className="text-slate-300">Alternatives:</strong>{" "}
                  {dir.alternatives.join(" • ")}
                </p>
              </div>
            </div>

            <p className="border-t border-slate-800 pt-3 text-[11px] text-slate-400">
              {dir.exploratoryNote}
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}

