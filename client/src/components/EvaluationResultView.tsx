import type {
  ProofSkillStatus,
  SubmissionResponseData,
} from "../types/challenge.ts";
import { escapeAiText } from "../utils/escapeAiText.ts";

interface EvaluationResultViewProps {
  result: SubmissionResponseData;
  onOpenReadiness?: () => void;
  onOpenPassport?: (slug: string) => void;
}

function getSkillStatusBadge(status: ProofSkillStatus): {
  label: string;
  className: string;
} {
  if (status === "evidence-verified") {
    return {
      label: "★ Evidence-verified",
      className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (status === "artifact-backed") {
    return {
      label: "✓ Artifact-backed",
      className: "border-indigo-500/40 bg-indigo-500/15 text-indigo-200",
    };
  }
  return {
    label: "⚑ Claimed",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  };
}

export function EvaluationResultView({
  result,
  onOpenReadiness,
  onOpenPassport,
}: EvaluationResultViewProps) {
  return (
    <section
      aria-labelledby="evaluation-result-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                result.evaluation.assessmentSource === "gemini"
                  ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200"
                  : "border-amber-500/40 bg-amber-500/15 text-amber-200"
              }`}
            >
              {result.evaluation.assessmentLabel}
            </span>
            <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-0.5 text-xs font-medium text-slate-200 capitalize">
              Confidence: {result.evaluation.confidence}
            </span>
            {result.evaluation.cached && (
              <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-0.5 text-xs text-slate-300">
                Cached result
              </span>
            )}
          </div>

          <h3
            id="evaluation-result-heading"
            className="text-2xl font-bold text-white"
          >
            Assessment Result: {result.challengeTitle}
          </h3>
          <p className="text-sm leading-relaxed text-slate-200">
            {escapeAiText(result.evaluation.summary)}
          </p>
        </div>

        <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/15 px-5 py-3 text-center">
          <p className="text-xs font-medium uppercase tracking-wide text-indigo-200">
            Overall Score
          </p>
          <p className="text-3xl font-extrabold text-white">
            {result.evaluation.overallScore}
            <span className="text-base font-normal text-slate-300">/100</span>
          </p>
        </div>
      </div>

      {result.readinessBefore && result.readinessAfter && (
        <div
          role="status"
          className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-1 max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
              Readiness Updated (Before → After)
            </p>
            <p className="text-sm text-slate-100">
              <strong>{result.readinessBefore.totalScore}%</strong> →{" "}
              <strong>{result.readinessAfter.totalScore}%</strong> (
              {result.readinessAfter.totalScore -
                result.readinessBefore.totalScore >=
              0
                ? `+${result.readinessAfter.totalScore - result.readinessBefore.totalScore}`
                : result.readinessAfter.totalScore -
                  result.readinessBefore.totalScore}
              % change) — {result.readinessAfter.explanation}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {onOpenReadiness && (
              <button
                type="button"
                onClick={onOpenReadiness}
                className="rounded-lg border border-emerald-400/50 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition cursor-pointer"
              >
                View Readiness Radar
              </button>
            )}
            <a
              href={result.passportPath ?? "/career-passport/aarav"}
              onClick={(e) => {
                if (onOpenPassport) {
                  e.preventDefault();
                  onOpenPassport("aarav");
                }
              }}
              className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition"
            >
              Open Career Passport →
            </a>
          </div>
        </div>
      )}

      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Updated Skill Statuses
        </h4>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {result.skillStatuses.map((item) => {
            const badge = getSkillStatusBadge(item.status);
            return (
              <li
                key={item.skill}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1.5"
              >
                <p className="text-sm font-semibold text-white">{item.skill}</p>
                <span
                  className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${badge.className}`}
                >
                  {badge.label}
                </span>
                <p className="text-xs text-slate-400">{item.reason}</p>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="space-y-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
          Rubric Breakdown
        </h4>
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
            <thead className="bg-slate-950 text-xs text-slate-300">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Criterion
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Score
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Assessment Note
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-900/40">
              {result.evaluation.rubricScores.map((row) => (
                <tr key={row.criterion}>
                  <th
                    scope="row"
                    className="px-4 py-3 font-medium text-white align-top"
                  >
                    {row.criterion}
                  </th>
                  <td className="px-4 py-3 font-bold text-indigo-300 align-top whitespace-nowrap">
                    {row.score} / {row.maxScore}
                  </td>
                  <td className="px-4 py-3 text-slate-300 align-top">
                    {escapeAiText(row.reason)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <section className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
            ✓ Strengths
          </h4>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
            {result.evaluation.strengths.map((item, idx) => (
              <li key={idx}>{escapeAiText(item)}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-300">
            ⚠ Gaps
          </h4>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
            {result.evaluation.gaps.map((item, idx) => (
              <li key={idx}>{escapeAiText(item)}</li>
            ))}
          </ul>
        </section>

        <section className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
            → Next Actions
          </h4>
          <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
            {result.evaluation.improvementActions.map((item, idx) => (
              <li key={idx}>{escapeAiText(item)}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
        <div className="space-y-0.5">
          <p className="text-xs font-semibold text-slate-300">
            Want human verification?
          </p>
          <p className="text-xs text-slate-400">
            Mentor review is a future workflow where an industry mentor inspects
            your repository and signs off on verified proof.
          </p>
        </div>
        <button
          type="button"
          disabled
          aria-disabled="true"
          title="Future workflow: mentor review will be added in a later milestone"
          className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-400 cursor-not-allowed opacity-75"
        >
          Mentor review (coming later)
        </button>
      </div>
    </section>
  );
}
