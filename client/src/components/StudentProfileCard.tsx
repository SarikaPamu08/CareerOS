import type { StudentProfile } from "../types/discovery.ts";

interface StudentProfileCardProps {
  student: StudentProfile;
}

// Displays the student's starting context using semantic definition lists and labels
export function StudentProfileCard({ student }: StudentProfileCardProps) {
  return (
    <section
      aria-labelledby="student-profile-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
            DEMO DATA
          </span>
          <h2
            id="student-profile-heading"
            className="mt-2 text-xl font-bold text-white"
          >
            {student.name}&apos;s Profile
          </h2>
          <p className="text-sm text-slate-300">
            {[
              student.age ? `Age ${student.age}` : null,
              student.yearOfStudy,
              student.location,
            ]
              .filter(Boolean)
              .join(" • ")}
          </p>
        </div>

        {student.goal && (
          <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-2.5 text-left">
            <p className="text-xs font-medium uppercase tracking-wide text-indigo-300">
              Target Goal
            </p>
            <p className="text-sm font-semibold text-white">{student.goal}</p>
          </div>
        )}
      </div>

      <dl className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Current Skills
          </dt>
          <dd className="mt-1.5 flex flex-wrap gap-1.5">
            {student.skills.map((skill) => (
              <span
                key={skill.name}
                className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-xs font-medium text-slate-200"
              >
                {skill.name}
                {skill.level ? ` (${skill.level})` : ""}
              </span>
            ))}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Interests
          </dt>
          <dd className="mt-1.5 flex flex-wrap gap-1.5">
            {student.interests.map((interest) => (
              <span
                key={interest}
                className="rounded-md border border-slate-700 bg-slate-800/70 px-2.5 py-1 text-xs text-slate-200 capitalize"
              >
                {interest}
              </span>
            ))}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Weekly Time
          </dt>
          <dd className="mt-1.5 text-sm font-medium text-slate-100">
            {student.hoursPerWeek}
          </dd>
        </div>

        <div>
          <dt className="text-xs font-medium uppercase tracking-wide text-slate-400">
            Budget
          </dt>
          <dd className="mt-1.5 text-sm font-medium capitalize text-slate-100">
            {student.budget ?? "Not specified"}
          </dd>
        </div>
      </dl>
    </section>
  );
}

