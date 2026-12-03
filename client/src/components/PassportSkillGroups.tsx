import type { PassportSkillGroup } from "../types/readiness.ts";

interface SkillGroupCardProps {
  title: string;
  badgeText: string;
  badgeClass: string;
  group: PassportSkillGroup;
}

function SkillGroupCard({
  title,
  badgeText,
  badgeClass,
  group,
}: SkillGroupCardProps) {
  return (
    <article className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 space-y-3">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-base font-bold text-white">{title}</h3>
        <span
          className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${badgeClass}`}
        >
          {badgeText} ({group.skills.length})
        </span>
      </div>

      <p className="text-xs text-slate-300">{group.explanation}</p>

      {group.skills.length === 0 ? (
        <p className="rounded-lg border border-slate-800 bg-slate-950/60 p-3 text-xs text-slate-400">
          None in this category yet.
        </p>
      ) : (
        <ul className="space-y-2">
          {group.skills.map((entry) => (
            <li
              key={entry.skill}
              className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 space-y-1"
            >
              <p className="text-sm font-semibold text-white">{entry.skill}</p>
              <p className="text-xs text-slate-300">{entry.evidenceNote}</p>
            </li>
          ))}
        </ul>
      )}
    </article>
  );
}

interface PassportSkillGroupsProps {
  skillGroups: {
    claimed: PassportSkillGroup;
    artifactBacked: PassportSkillGroup;
    evidenceVerified: PassportSkillGroup;
  };
}

/** Renders the three separate skill proof tiers on the public Career Passport. */
export function PassportSkillGroups({ skillGroups }: PassportSkillGroupsProps) {
  return (
    <section aria-labelledby="passport-skills-heading" className="space-y-4">
      <h2 id="passport-skills-heading" className="text-xl font-bold text-white">
        Skill Proof Tiers
      </h2>
      <div className="grid gap-6 lg:grid-cols-3">
        <SkillGroupCard
          title="Evidence-verified"
          badgeText="★ Verified"
          badgeClass="border-emerald-500/40 bg-emerald-500/15 text-emerald-200"
          group={skillGroups.evidenceVerified}
        />
        <SkillGroupCard
          title="Artifact-backed"
          badgeText="✓ Artifact"
          badgeClass="border-indigo-500/40 bg-indigo-500/15 text-indigo-200"
          group={skillGroups.artifactBacked}
        />
        <SkillGroupCard
          title="Claimed"
          badgeText="⚑ Claimed"
          badgeClass="border-amber-500/40 bg-amber-500/15 text-amber-200"
          group={skillGroups.claimed}
        />
      </div>
    </section>
  );
}
