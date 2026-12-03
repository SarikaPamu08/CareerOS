import { useState, type FormEvent } from "react";
import type { PersonalizedRoadmap } from "../types/roadmap.ts";

interface RoadmapControlsProps {
  roadmap: PersonalizedRoadmap;
  isUpdatingAvailability: boolean;
  errorMessage: string | null;
  selectedJumpWeek: string;
  onSelectJumpWeek: (weekStr: string) => void;
  onJumpToWeek: (weekNumber: number) => void;
  onChangeAvailability: (weeklyHours: number, currentWeek?: number) => void;
}

export function RoadmapControls({
  roadmap,
  isUpdatingAvailability,
  errorMessage,
  selectedJumpWeek,
  onSelectJumpWeek,
  onJumpToWeek,
  onChangeAvailability,
}: RoadmapControlsProps) {
  const [draftHours, setDraftHours] = useState<string | null>(null);
  const hoursInput = draftHours ?? String(roadmap.weeklyHours);
  const { progress } = roadmap;

  function handleHoursSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(hoursInput);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 60) return;
    setDraftHours(null);
    onChangeAvailability(parsed, roadmap.currentWeek);
  }

  return (
    <div className="space-y-4 border-b border-slate-800 pb-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
            DEMO DATA • 8-WEEK ROADMAP
          </span>
          <h2
            id="roadmap-heading"
            className="mt-2 text-2xl font-bold text-white"
          >
            {roadmap.title} Personalized Roadmap
          </h2>
          <p className="mt-1 text-sm text-slate-300">
            Scaled to <strong>{roadmap.weeklyHours} hrs/week</strong> •
            Currently on <strong>Week {roadmap.currentWeek}</strong> • All 8
            weeks open to view
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
          <span className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200">
            {progress.completedHours} / {progress.totalHours} hrs done
          </span>
          <span
            className={`rounded-lg border px-3 py-1.5 ${
              progress.overdueCount > 0
                ? "border-rose-500/40 bg-rose-500/15 text-rose-200"
                : "border-emerald-500/40 bg-emerald-500/10 text-emerald-200"
            }`}
          >
            {progress.overdueCount > 0
              ? `⚠ ${progress.overdueCount} overdue`
              : "✓ 0 overdue"}
          </span>
          <span className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-slate-200">
            Artifact-backed skills: {progress.artifactBackedSkillsCount}
          </span>
          {progress.claimedSkillsCount > 0 && (
            <span className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-amber-200">
              Claimed (no evidence): {progress.claimedSkillsCount}
            </span>
          )}
        </div>
      </div>

      {/* Accessible progress bar */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-slate-200">
            Overall progress: {progress.completedTasks} of {progress.totalTasks}{" "}
            tasks completed
          </span>
          <span className="font-bold text-indigo-300">
            {progress.progressPercent}%
          </span>
        </div>
        <div
          role="progressbar"
          aria-valuenow={progress.progressPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Roadmap completion progress"
          className="h-3 w-full overflow-hidden rounded-full bg-slate-800"
        >
          <div
            className="h-full rounded-full bg-indigo-500 transition-all duration-300"
            style={{ width: `${progress.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Skill verification status strip */}
      {roadmap.skillVerifications.length > 0 && (
        <div
          aria-label="Prerequisite skill verification status"
          className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2"
        >
          <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
            Weeks 1–4 Skill Status (Artifact-backed requires proof evidence)
          </p>
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {roadmap.skillVerifications.map((item) => {
              let badgeLabel = "○ Not started";
              let badgeClass = "border-slate-700 bg-slate-800 text-slate-300";
              if (item.status === "claimed") {
                badgeLabel = "⚑ Claimed (no evidence)";
                badgeClass =
                  "border-amber-500/40 bg-amber-500/15 text-amber-200";
              } else if (item.status === "practiced") {
                badgeLabel = "✓ Tasks done (needs proof)";
                badgeClass =
                  "border-indigo-500/40 bg-indigo-500/15 text-indigo-200";
              } else if (item.status === "artifact-backed") {
                badgeLabel = "★ Artifact-backed";
                badgeClass =
                  "border-emerald-500/40 bg-emerald-500/15 text-emerald-200";
              }
              return (
                <li
                  key={item.skill}
                  className="rounded-lg border border-slate-800 bg-slate-900/70 p-2.5 space-y-1"
                >
                  <p className="text-xs font-semibold text-white">
                    W{item.weekNumber}: {item.skill}
                  </p>
                  <span
                    className={`inline-block rounded border px-2 py-0.5 text-[11px] font-medium ${badgeClass}`}
                  >
                    {badgeLabel}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {/* Labeled controls: Jump to week, Weekly hours, Current week */}
      <div className="flex flex-wrap items-end gap-4 pt-2">
        <div>
          <label
            htmlFor="jump-to-week-select"
            className="block text-xs font-medium text-slate-300"
          >
            Jump to week
          </label>
          <select
            id="jump-to-week-select"
            value={selectedJumpWeek}
            onChange={(e) => {
              const wk = Number(e.target.value);
              onSelectJumpWeek(e.target.value);
              onJumpToWeek(wk);
            }}
            className="mt-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
          >
            {roadmap.weeks.map((week) => (
              <option key={week.weekNumber} value={week.weekNumber}>
                Week {week.weekNumber}: {week.title}
              </option>
            ))}
          </select>
        </div>

        <form
          onSubmit={handleHoursSubmit}
          className="flex flex-wrap items-end gap-2"
        >
          <div>
            <label
              htmlFor="weekly-hours-input"
              className="block text-xs font-medium text-slate-300"
            >
              Weekly availability (hrs/week)
            </label>
            <input
              id="weekly-hours-input"
              type="number"
              min={1}
              max={60}
              step={0.5}
              value={hoursInput}
              onChange={(e) => setDraftHours(e.target.value)}
              className="mt-1 w-32 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            />
          </div>
          <button
            type="submit"
            disabled={isUpdatingAvailability}
            className="rounded-lg bg-indigo-500 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
          >
            {isUpdatingAvailability ? "Updating..." : "Update hours"}
          </button>
        </form>

        <div>
          <label
            htmlFor="current-week-select"
            className="block text-xs font-medium text-slate-300"
          >
            Current week (test overdue items)
          </label>
          <select
            id="current-week-select"
            value={roadmap.currentWeek}
            disabled={isUpdatingAvailability}
            onChange={(e) =>
              onChangeAvailability(roadmap.weeklyHours, Number(e.target.value))
            }
            className="mt-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
          >
            {roadmap.weeks.map((week) => (
              <option key={week.weekNumber} value={week.weekNumber}>
                Week {week.weekNumber}: {week.skillDeveloped}
              </option>
            ))}
          </select>
        </div>
      </div>

      {errorMessage && (
        <p
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-sm text-rose-200"
        >
          {errorMessage}
        </p>
      )}
    </div>
  );
}
