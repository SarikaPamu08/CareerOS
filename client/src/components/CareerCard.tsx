import type { CareerRecommendation } from "../types/discovery.ts";

interface CareerCardProps {
  career: CareerRecommendation;
  isSelected: boolean;
  onSelect: (career: CareerRecommendation) => void;
}

// Accessible, semantic career card showing fit %, explanation, skills, roles, proof challenge, uncertainties, and alternatives
export function CareerCard({
  career,
  isSelected,
  onSelect,
}: CareerCardProps) {
  const headingId = `career-title-${career.id}`;
  const matchedSet = new Set(
    career.factors.skillOverlap.matchedSkills.map((s) => s.toLowerCase())
  );

  return (
    <article
      aria-labelledby={headingId}
      className={`flex flex-col justify-between rounded-2xl border p-6 transition ${
        isSelected
          ? "border-indigo-400 bg-slate-900 ring-2 ring-indigo-400/30"
          : "border-slate-800 bg-slate-900/70"
      }`}
    >
      <div className="space-y-5">
        {/* Career header & deterministic fit score */}
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 id={headingId} className="text-xl font-bold text-white">
              {career.title}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Skills {career.factors.skillOverlap.score}/
              {career.factors.skillOverlap.maxScore} • Interests{" "}
              {career.factors.interestOverlap.score}/
              {career.factors.interestOverlap.maxScore} • Time{" "}
              {career.factors.timeAvailability.score}/
              {career.factors.timeAvailability.maxScore}
            </p>
          </div>
          <span
            aria-label={`Fit score ${career.fitScore} percent`}
            className="shrink-0 rounded-full border border-emerald-500/40 bg-emerald-500/15 px-3 py-1 text-sm font-bold text-emerald-300"
          >
            {career.fitScore}% fit
          </span>
        </div>

        {/* Personalized explanation + clear source label */}
        <section
          aria-label="Why this fits"
          className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-300">
              Why this fits
            </h4>
            <span
              className={`rounded-full px-2.5 py-0.5 text-[11px] font-medium ${
                career.explanationSource === "gemini"
                  ? "border border-indigo-500/40 bg-indigo-500/15 text-indigo-300"
                  : "border border-amber-500/40 bg-amber-500/15 text-amber-300"
              }`}
            >
              {career.explanationLabel}
            </span>
          </div>
          <p className="text-sm leading-relaxed text-slate-200">
            {career.whyThisFits}
          </p>
        </section>

        {/* Core skills */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Core Skills
          </h4>
          <ul className="mt-2 flex flex-wrap gap-1.5">
            {career.coreSkills.map((skill) => {
              const hasSkill = matchedSet.has(skill.toLowerCase());
              return (
                <li
                  key={skill}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium ${
                    hasSkill
                      ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
                      : "border-slate-700 bg-slate-800 text-slate-300"
                  }`}
                >
                  {skill}
                  {hasSkill ? " ✓" : ""}
                </li>
              );
            })}
          </ul>
        </div>

        {/* Entry roles */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Entry Roles
          </h4>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-sm text-slate-300">
            {career.entryRoles.map((role) => (
              <li key={role}>{role}</li>
            ))}
          </ul>
        </div>

        {/* First Proof Challenge */}
        <div className="rounded-xl border border-indigo-500/25 bg-indigo-500/10 p-4">
          <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
            First Proof Challenge
          </h4>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-100">
            {career.firstProofChallenge}
          </p>
        </div>

        {/* Uncertainties */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Uncertainties to Keep in Mind
          </h4>
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-slate-300">
            {career.uncertainties.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        {/* Alternatives */}
        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Alternative Paths
          </h4>
          <ul className="mt-1.5 flex flex-wrap gap-1.5">
            {career.alternatives.map((alt) => (
              <li
                key={alt}
                className="rounded-md border border-slate-800 bg-slate-950/60 px-2.5 py-1 text-xs text-slate-300"
              >
                {alt}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* Choose this path action button */}
      <div className="mt-6 pt-4 border-t border-slate-800">
        <button
          type="button"
          aria-pressed={isSelected}
          onClick={() => onSelect(career)}
          className={`w-full rounded-lg px-4 py-2.5 text-sm font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${
            isSelected
              ? "bg-emerald-500 text-slate-950 hover:bg-emerald-400"
              : "bg-indigo-500 text-white hover:bg-indigo-400"
          }`}
        >
          {isSelected ? `Selected: ${career.title}` : "Choose this path"}
        </button>
      </div>
    </article>
  );
}

