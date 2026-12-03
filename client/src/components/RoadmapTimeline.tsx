import { useEffect, useState, type FormEvent } from "react";
import type { PersonalizedRoadmap, TaskStatus } from "../types/roadmap.ts";

interface RoadmapTimelineProps {
  roadmap: PersonalizedRoadmap;
  pendingTaskId: string | null;
  isUpdatingAvailability: boolean;
  isStartingWeek5: boolean;
  errorMessage: string | null;
  jumpTargetWeek: number | null;
  onJumpToWeek: (weekNumber: number) => void;
  onToggleTask: (
    weekNumber: number,
    taskId: string,
    nextStatus: TaskStatus
  ) => void;
  onChangeAvailability: (weeklyHours: number, currentWeek?: number) => void;
  onStartWeek5Challenge: () => void;
  onOpenChallengeStudio: () => void;
}

// Accessible 8-week timeline: never hides/locks weeks, includes Jump to week, skip notes, and Week 5 check
export function RoadmapTimeline({
  roadmap,
  pendingTaskId,
  isUpdatingAvailability,
  isStartingWeek5,
  errorMessage,
  jumpTargetWeek,
  onJumpToWeek,
  onToggleTask,
  onChangeAvailability,
  onStartWeek5Challenge,
  onOpenChallengeStudio,
}: RoadmapTimelineProps) {
  const [hoursInput, setHoursInput] = useState(String(roadmap.weeklyHours));
  const [selectedJumpWeek, setSelectedJumpWeek] = useState(
    String(roadmap.currentWeek)
  );

  useEffect(() => {
    setHoursInput(String(roadmap.weeklyHours));
  }, [roadmap.weeklyHours]);

  // Scroll smoothly and move keyboard focus when a jump target is triggered (e.g., "Go to those tasks")
  useEffect(() => {
    if (!jumpTargetWeek) return;
    setSelectedJumpWeek(String(jumpTargetWeek));
    const el = document.getElementById(`roadmap-week-heading-${jumpTargetWeek}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.focus({ preventScroll: true });
    }
  }, [jumpTargetWeek]);

  function handleHoursSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = Number(hoursInput);
    if (!Number.isFinite(parsed) || parsed < 1 || parsed > 60) return;
    onChangeAvailability(parsed, roadmap.currentWeek);
  }

  const { progress } = roadmap;

  return (
    <section
      id="personalized-roadmap-section"
      aria-labelledby="roadmap-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-6"
    >
      {/* Header + Progress & skill verification summary */}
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
              Overall progress: {progress.completedTasks} of{" "}
              {progress.totalTasks} tasks completed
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

        {/* Skill verification status strip (claimed skills never count as artifact-backed) */}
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
                let badgeClass =
                  "border-slate-700 bg-slate-800 text-slate-300";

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
                setSelectedJumpWeek(e.target.value);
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
                onChange={(e) => setHoursInput(e.target.value)}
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

      {/* 8-week vertical timeline (all weeks always visible and unlocked) */}
      <ol aria-label="8-week roadmap timeline" className="space-y-6">
        {roadmap.weeks.map((week) => {
          const isUpcoming = week.weekNumber > roadmap.currentWeek;

          let weekStatusLabel = "In progress";
          let weekBadgeStyle = "border-slate-700 bg-slate-800 text-slate-300";

          if (week.isCompleted) {
            weekStatusLabel = "✓ Completed";
            weekBadgeStyle =
              "border-emerald-500/40 bg-emerald-500/15 text-emerald-200";
          } else if (week.isCurrentWeek) {
            weekStatusLabel = "● Current week";
            weekBadgeStyle =
              "border-indigo-400/60 bg-indigo-500/20 text-indigo-200";
          } else if (week.hasOverdueTasks) {
            weekStatusLabel = "⚠ Overdue tasks";
            weekBadgeStyle =
              "border-rose-500/40 bg-rose-500/15 text-rose-200";
          } else if (isUpcoming) {
            weekStatusLabel = "○ Upcoming";
            weekBadgeStyle =
              "border-slate-700 bg-slate-800/80 text-slate-300";
          }

          return (
            <li
              key={week.weekNumber}
              id={`roadmap-week-${week.weekNumber}`}
              aria-current={week.isCurrentWeek ? "step" : undefined}
              className={`relative rounded-2xl border p-5 sm:p-6 transition ${
                week.isCurrentWeek
                  ? "border-indigo-400 bg-slate-950/90 ring-2 ring-indigo-400/25"
                  : week.hasOverdueTasks
                    ? "border-rose-500/40 bg-slate-950/70"
                    : week.isCompleted
                      ? "border-emerald-500/30 bg-slate-950/60"
                      : "border-slate-800 bg-slate-950/50"
              }`}
            >
              {/* Week header */}
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-slate-800 px-2 py-0.5 text-xs font-bold text-slate-200">
                      Week {week.weekNumber}
                    </span>
                    <span
                      className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${weekBadgeStyle}`}
                    >
                      {weekStatusLabel}
                    </span>
                    <span className="rounded-md border border-slate-800 bg-slate-900 px-2 py-0.5 text-xs text-slate-300">
                      Skill: {week.skillDeveloped}
                    </span>
                  </div>
                  <h3
                    id={`roadmap-week-heading-${week.weekNumber}`}
                    tabIndex={-1}
                    className="text-lg font-bold text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
                  >
                    {week.title}
                  </h3>
                  <p className="text-sm text-slate-300">{week.objective}</p>
                </div>

                <div className="text-right text-xs text-slate-300 space-y-1">
                  <p className="font-semibold text-white">
                    {week.estimatedHours} hrs est.
                  </p>
                  <p>
                    {week.completedTasks}/{week.totalTasks} tasks done
                  </p>
                </div>
              </div>

              {/* Skipped-ahead advisory note when later tasks are done while this W1-4 week is open */}
              {week.skippedAheadNote && (
                <p
                  role="note"
                  className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200"
                >
                  ⚠ {week.skippedAheadNote}
                </p>
              )}

              {/* Week 5 Proof Challenge prerequisite gate trigger */}
              {week.weekNumber === 5 && (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3">
                  <div className="text-xs text-slate-200">
                    <p className="font-semibold text-indigo-200">
                      End-to-End Proof Challenge Gate
                    </p>
                    <p className="text-slate-300">
                      {roadmap.week5ChallengeStarted
                        ? roadmap.claimedSkills.length > 0
                          ? `Started (claimed skills awaiting evidence: ${roadmap.claimedSkills.join(", ")})`
                          : "✓ Ready — Week 5 challenge started."
                        : "Checks Weeks 1–4 prerequisite tasks before you begin."}
                    </p>
                  </div>

                  {roadmap.week5ChallengeStarted ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200">
                        ✓ Week 5 started
                      </span>
                      <button
                        type="button"
                        onClick={onOpenChallengeStudio}
                        className="rounded-lg bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
                      >
                        Open Proof Challenge Studio →
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={isStartingWeek5}
                      onClick={onStartWeek5Challenge}
                      className="rounded-lg bg-indigo-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
                    >
                      {isStartingWeek5
                        ? "Checking prerequisites..."
                        : "Start Week 5 challenge"}
                    </button>
                  )}
                </div>
              )}

              {/* Tasks list with labeled checkboxes */}
              <ul className="mt-4 space-y-3">
                {week.tasks.map((task) => {
                  const checkboxId = `roadmap-task-${task.id}`;
                  const isDone = task.status === "done";

                  return (
                    <li
                      key={task.id}
                      className={`rounded-xl border p-3.5 transition ${
                        isDone
                          ? "border-emerald-500/30 bg-emerald-500/5"
                          : task.isOverdue
                            ? "border-rose-500/40 bg-rose-500/10"
                            : "border-slate-800 bg-slate-900/70"
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <input
                          id={checkboxId}
                          type="checkbox"
                          checked={isDone}
                          disabled={pendingTaskId === task.id}
                          onChange={() =>
                            onToggleTask(
                              week.weekNumber,
                              task.id,
                              isDone ? "todo" : "done"
                            )
                          }
                          className="mt-1 h-4 w-4 shrink-0 rounded border-slate-600 bg-slate-950 text-indigo-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 cursor-pointer"
                        />

                        <div className="flex-1 space-y-1.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label
                              htmlFor={checkboxId}
                              className={`text-sm font-medium cursor-pointer ${
                                isDone
                                  ? "line-through text-slate-400"
                                  : "text-slate-100"
                              }`}
                            >
                              {task.title}
                            </label>

                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-semibold">
                              <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-slate-300">
                                {task.isPractical ? "Practical" : "Concept"}
                              </span>
                              <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-slate-300">
                                {task.estimatedHours} hrs
                              </span>
                              {isDone ? (
                                <span className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2 py-0.5 text-emerald-200">
                                  ✓ Done
                                </span>
                              ) : task.isOverdue ? (
                                <span className="rounded border border-rose-500/40 bg-rose-500/20 px-2 py-0.5 text-rose-200">
                                  ⚠ Overdue
                                </span>
                              ) : (
                                <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-slate-300">
                                  ○ To do
                                </span>
                              )}
                            </div>
                          </div>

                          <p className="text-xs text-slate-400">
                            <span className="font-medium text-slate-300">
                              Why this matters:
                            </span>{" "}
                            {task.whyThisMatters}
                          </p>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>

              {/* Milestone callout */}
              <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs text-slate-200">
                <span className="font-semibold text-indigo-300">
                  {week.isCompleted
                    ? "✓ Milestone reached:"
                    : week.weekNumber >= roadmap.currentWeek
                      ? "Upcoming milestone:"
                      : "⚠ Milestone overdue:"}
                </span>{" "}
                {week.milestone}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
