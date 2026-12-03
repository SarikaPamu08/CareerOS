import type { ChallengeDefinition } from "../types/challenge.ts";

interface ChallengeBriefProps {
  challenge: ChallengeDefinition;
}

export function ChallengeBrief({ challenge }: ChallengeBriefProps) {
  return (
    <article
      aria-labelledby="active-challenge-title"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
            <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200">
              Difficulty: {challenge.difficulty}
            </span>
            <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200">
              Est. duration: {challenge.estimatedDuration}
            </span>
          </div>
          <h3
            id="active-challenge-title"
            className="text-2xl font-bold text-white"
          >
            {challenge.title}
          </h3>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Required Skills
          </p>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {challenge.requiredSkills.map((skill) => (
              <li
                key={skill}
                className="rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-200"
              >
                {skill}
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Problem Statement
          </h4>
          <p className="text-sm leading-relaxed text-slate-200">
            {challenge.problemStatement}
          </p>
        </section>

        <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
            Dataset Suggestion (Type Only — No External Links)
          </h4>
          <p className="text-sm leading-relaxed text-slate-200">
            {challenge.datasetSuggestion}
          </p>
        </section>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Deliverables
          </h4>
          <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
            {challenge.deliverables.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Submission Checklist
          </h4>
          <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
            {challenge.submissionChecklist.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section className="space-y-2">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Evidence Types Accepted
          </h4>
          <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
            {challenge.evidenceTypesAccepted.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-1.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
            ✓ Strong Evidence Example
          </h4>
          <p className="text-xs leading-relaxed text-slate-200">
            {challenge.strongEvidenceExample}
          </p>
        </div>
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-1.5">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-rose-300">
            ⚠ Weak Evidence Example
          </h4>
          <p className="text-xs leading-relaxed text-slate-200">
            {challenge.weakEvidenceExample}
          </p>
        </div>
      </div>

      <section aria-labelledby="visible-rubric-heading" className="space-y-3">
        <h4
          id="visible-rubric-heading"
          className="text-sm font-bold uppercase tracking-wide text-white"
        >
          Grading Rubric (Total: 100 Marks)
        </h4>
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="min-w-full divide-y divide-slate-800 text-left text-xs">
            <thead className="bg-slate-950 text-slate-300">
              <tr>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Criterion
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Weight
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  0 Marks
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Half Marks
                </th>
                <th scope="col" className="px-4 py-3 font-semibold">
                  Full Marks
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 bg-slate-900/50 text-slate-200">
              {challenge.rubric.map((row) => (
                <tr key={row.name}>
                  <th
                    scope="row"
                    className="px-4 py-3 font-semibold text-white align-top"
                  >
                    {row.name}
                  </th>
                  <td className="px-4 py-3 font-bold text-indigo-300 align-top">
                    {row.weight}
                  </td>
                  <td className="px-4 py-3 text-slate-300 align-top">
                    {row.zeroMarks}
                  </td>
                  <td className="px-4 py-3 text-slate-300 align-top">
                    {row.halfMarks}
                  </td>
                  <td className="px-4 py-3 text-slate-200 align-top">
                    {row.fullMarks}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </article>
  );
}
