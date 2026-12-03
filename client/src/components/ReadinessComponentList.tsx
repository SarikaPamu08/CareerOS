import type { ReadinessComponent } from "../types/readiness.ts";

interface ReadinessBreakdownProps {
  components: ReadinessComponent[];
  beforeComponents?: ReadinessComponent[];
}

/** Shows the weighted formula summary next to the SVG radar chart. */
export function ReadinessFormulaBreakdown({
  components,
  beforeComponents,
}: ReadinessBreakdownProps) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-bold uppercase tracking-wide text-slate-300">
        Weighted Formula Breakdown
      </h3>
      <p className="text-xs text-slate-400">
        Readiness = 0.35 × Evidence Coverage + 0.25 × Evidence Quality + 0.20 ×
        Role Relevance + 0.10 × Interest Alignment + 0.10 × Practical
        Constraints
      </p>
      <ul className="space-y-2.5">
        {components.map((comp) => {
          const beforeComp = beforeComponents?.find((c) => c.key === comp.key);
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
  );
}

/** Shows each readiness component's evidence, gaps, and highest-impact action. */
export function ReadinessComponentList({
  components,
}: {
  components: ReadinessComponent[];
}) {
  return (
    <section
      aria-labelledby="readiness-components-heading"
      className="space-y-4"
    >
      <h3
        id="readiness-components-heading"
        className="text-lg font-bold text-white"
      >
        Component Details &amp; Highest-Impact Next Actions
      </h3>
      <div className="grid gap-4 md:grid-cols-2">
        {components.map((comp) => (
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
                <p className="font-semibold text-amber-300">What is missing</p>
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
  );
}
