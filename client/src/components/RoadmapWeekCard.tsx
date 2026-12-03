import type { RoadmapWeek, TaskStatus } from "../types/roadmap.ts";

interface RoadmapWeekCardProps {
  week: RoadmapWeek;
  currentWeek: number;
  week5ChallengeStarted: boolean;
  claimedSkills: string[];
  pendingTaskId: string | null;
  isStartingWeek5: boolean;
  onToggleTask: (
    weekNumber: number,
    taskId: string,
    nextStatus: TaskStatus
  ) => void;
  onStartWeek5Challenge: () => void;
  onOpenChallengeStudio: () => void;
}

export function RoadmapWeekCard({
  week,
  currentWeek,
  week5ChallengeStarted,
  claimedSkills,
  pendingTaskId,
  isStartingWeek5,
  onToggleTask,
  onStartWeek5Challenge,
  onOpenChallengeStudio,
}: RoadmapWeekCardProps) {
  const isUpcoming = week.weekNumber > currentWeek;

  let weekStatusLabel = "In progress";
  let weekBadgeStyle = "border-slate-700 bg-slate-800 text-slate-300";

  if (week.isCompleted) {
    weekStatusLabel = "✓ Completed";
    weekBadgeStyle = "border-emerald-500/40 bg-emerald-500/15 text-emerald-200";
  } else if (week.isCurrentWeek) {
    weekStatusLabel = "● Current week";
    weekBadgeStyle = "border-indigo-400/60 bg-indigo-500/20 text-indigo-200";
  } else if (week.hasOverdueTasks) {
    weekStatusLabel = "⚠ Overdue tasks";
    weekBadgeStyle = "border-rose-500/40 bg-rose-500/15 text-rose-200";
  } else if (isUpcoming) {
    weekStatusLabel = "○ Upcoming";
    weekBadgeStyle = "border-slate-700 bg-slate-800/80 text-slate-300";
  }

  return (
    <li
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

      {week.skippedAheadNote && (
        <p
          role="note"
          className="mt-3 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs font-medium text-amber-200"
        >
          ⚠ {week.skippedAheadNote}
        </p>
      )}

      {week.weekNumber === 5 && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3">
          <div className="text-xs text-slate-200">
            <p className="font-semibold text-indigo-200">
              End-to-End Proof Challenge Gate
            </p>
            <p className="text-slate-300">
              {week5ChallengeStarted
                ? claimedSkills.length > 0
                  ? `Started (claimed skills awaiting evidence: ${claimedSkills.join(", ")})`
                  : "✓ Ready — Week 5 challenge started."
                : "Checks Weeks 1–4 prerequisite tasks before you begin."}
            </p>
          </div>

          {week5ChallengeStarted ? (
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

      <div className="mt-4 rounded-xl border border-slate-800 bg-slate-900/60 px-4 py-3 text-xs text-slate-200">
        <span className="font-semibold text-indigo-300">
          {week.isCompleted
            ? "✓ Milestone reached:"
            : week.weekNumber >= currentWeek
              ? "Upcoming milestone:"
              : "⚠ Milestone overdue:"}
        </span>{" "}
        {week.milestone}
      </div>
    </li>
  );
}
