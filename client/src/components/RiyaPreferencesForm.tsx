import { useState, type FormEvent } from "react";
import type { ExplorationStudentProfile } from "../../../shared/types.ts";

const INTEREST_OPTIONS = [
  "biology",
  "coding",
  "healthcare",
  "problem-solving",
  "ai",
  "research",
  "data",
  "maths",
  "genetics",
];

const HOURS_OPTIONS = ["2-3 hrs/week", "4-5 hrs/week", "6-8 hrs/week"];
const BUDGET_OPTIONS = [
  "Free / zero-cost only",
  "Affordable / free resources only",
  "Low-cost (< INR 500/month)",
];
const STREAM_OPTIONS = [
  "Unsure between MPC and BiPC — wants to keep options open",
  "Exploring MPC + self-paced Biology (reversible)",
  "Exploring BiPC + self-paced Python (reversible)",
];

interface RiyaPreferencesFormProps {
  student: ExplorationStudentProfile;
  isUpdating: boolean;
  onUpdate: (payload: {
    interests: string[];
    hoursPerWeek: string;
    budget: string;
    streamComfort: string;
  }) => void;
}

/** Interactive exploratory controls: changing Riya's interests/constraints updates rankings live. */
export function RiyaPreferencesForm({
  student,
  isUpdating,
  onUpdate,
}: RiyaPreferencesFormProps) {
  const [interests, setInterests] = useState<string[]>(student.interests);
  const [hoursPerWeek, setHoursPerWeek] = useState(student.hoursPerWeek);
  const [budget, setBudget] = useState(student.budget ?? BUDGET_OPTIONS[1]);
  const [streamComfort, setStreamComfort] = useState(
    student.streamComfort ?? STREAM_OPTIONS[0]
  );

  function toggleInterest(tag: string) {
    setInterests((prev) => {
      if (prev.includes(tag)) {
        return prev.length > 1 ? prev.filter((item) => item !== tag) : prev;
      }
      return prev.length < 8 ? [...prev, tag] : prev;
    });
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onUpdate({ interests, hoursPerWeek, budget, streamComfort });
  }

  return (
    <section
      aria-labelledby="riya-profile-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
            DEMO DATA • AGE {student.age} • EXPLORATORY ONLY (REVERSIBLE)
          </span>
          <h2
            id="riya-profile-heading"
            className="mt-2 text-2xl font-bold text-white"
          >
            {student.name} — {student.yearOfStudy}
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Strengths:{" "}
            {student.skills
              .map((s) => `${s.name} (${s.level ?? "basic"})`)
              .join(" • ")}{" "}
            | Question open: {student.unsureBetween.join(" vs ")}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-300">
            Adjust Curiosity &amp; Interests (updates pathway fit live)
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            {INTEREST_OPTIONS.map((tag) => {
              const selected = interests.includes(tag);
              return (
                <button
                  key={tag}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => toggleInterest(tag)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                    selected
                      ? "border-emerald-400 bg-emerald-500/20 text-emerald-200"
                      : "border-slate-700 bg-slate-950 text-slate-300 hover:bg-slate-800"
                  }`}
                >
                  {selected ? `✓ ${tag}` : `+ ${tag}`}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="riya-hours-select"
              className="block text-xs font-medium text-slate-300"
            >
              Weekly Time Constraint
            </label>
            <select
              id="riya-hours-select"
              value={hoursPerWeek}
              onChange={(e) => setHoursPerWeek(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {HOURS_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="riya-budget-select"
              className="block text-xs font-medium text-slate-300"
            >
              Affordability Constraint
            </label>
            <select
              id="riya-budget-select"
              value={budget}
              onChange={(e) => setBudget(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {BUDGET_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="riya-stream-select"
              className="block text-xs font-medium text-slate-300"
            >
              Reversible Stream Posture
            </label>
            <select
              id="riya-stream-select"
              value={streamComfort}
              onChange={(e) => setStreamComfort(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
            >
              {STREAM_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-amber-200">
            Note: CareerOS never recommends a final stream here — MPC vs BiPC
            stays open and reversible.
          </p>
          <button
            type="submit"
            disabled={isUpdating}
            className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition cursor-pointer"
          >
            {isUpdating
              ? "Updating directions..."
              : "Update Recommendations & Readiness"}
          </button>
        </div>
      </form>
    </section>
  );
}

