import type {
  ReadinessReport,
  RiyaRoadmapWeek,
} from "../../../shared/types.ts";
import { ReadinessComponentList } from "./ReadinessComponentList.tsx";
import { ReadinessRadarChart } from "./ReadinessRadarChart.tsx";

interface RiyaRoadmapAndReadinessProps {
  roadmap: RiyaRoadmapWeek[];
  readiness: ReadinessReport;
  busyTaskId: string | null;
  onToggleTask: (taskId: string, nextStatus: "todo" | "done") => void;
}

/** Displays Riya's 4-week exploration roadmap and 5-axis Exploration Readiness Radar. */
export function RiyaRoadmapAndReadiness({
  roadmap,
  readiness,
  busyTaskId,
  onToggleTask,
}: RiyaRoadmapAndReadinessProps) {
  return (
    <div className="space-y-8">
      {/* 4-Week Exploration Roadmap */}
      <section
        aria-labelledby="riya-roadmap-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-5"
      >
        <div className="border-b border-slate-800 pb-4">
          <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
            4-WEEK EXPLORATION ROADMAP • REVERSIBLE
          </span>
          <h2
            id="riya-roadmap-heading"
            className="mt-2 text-2xl font-bold text-white"
          >
            4-Week Try-Out Plan (MPC &amp; BiPC Kept Open)
          </h2>
          <p className="mt-1 text-xs text-slate-300">
            Tick tasks as you try them to update your Exploration Readiness and
            Weekly Plan immediately.
          </p>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          {roadmap.map((week) => (
            <article
              key={week.weekNumber}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-300">
                    Week {week.weekNumber} • {week.skillDeveloped} (~
                    {week.estimatedHours}h)
                  </p>
                  <h3 className="text-base font-bold text-white">
                    {week.title}
                  </h3>
                </div>
                <span className="rounded-full border border-slate-700 bg-slate-800 px-2.5 py-0.5 text-[11px] font-medium text-slate-200">
                  {week.completedTasks}/{week.totalTasks} done
                </span>
              </div>

              <p className="text-xs text-slate-300">{week.objective}</p>

              <ul className="space-y-2">
                {week.tasks.map((task) => {
                  const checked = task.status === "done";
                  const busy = busyTaskId === task.id;
                  return (
                    <li
                      key={task.id}
                      className="rounded-lg border border-slate-800 bg-slate-900/60 p-3"
                    >
                      <label className="flex items-start gap-2.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={checked}
                          disabled={busy}
                          onChange={() =>
                            onToggleTask(task.id, checked ? "todo" : "done")
                          }
                          className="mt-0.5 h-4 w-4 rounded border-slate-600 bg-slate-950 text-emerald-500"
                        />
                        <span className="space-y-0.5 text-xs">
                          <span
                            className={`block font-medium ${
                              checked
                                ? "line-through text-slate-400"
                                : "text-slate-100"
                            }`}
                          >
                            {task.title}
                          </span>
                          <span className="block text-[11px] text-slate-400">
                            {task.whyThisMatters}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
              </ul>

              <p className="text-[11px] text-indigo-300">
                <strong>Milestone:</strong> {week.milestone}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Exploration Readiness Radar + 5 Explanations */}
      <section
        aria-labelledby="riya-readiness-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-6"
      >
        <div className="border-b border-slate-800 pb-4 space-y-2">
          <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
            EXPLORATION READINESS • REVERSIBLE PREVIEW
          </span>
          <h2
            id="riya-readiness-heading"
            className="text-2xl font-bold text-white"
          >
            Exploration Readiness: {readiness.totalScore}%
          </h2>
          <p className="text-xs text-slate-300">{readiness.explanation}</p>
        </div>

        <div className="grid gap-8 lg:grid-cols-2 items-center">
          <ReadinessRadarChart
            totalScore={readiness.totalScore}
            components={readiness.components}
          />
          <ul className="space-y-2.5">
            {readiness.components.map((comp) => (
              <li
                key={comp.key}
                className="rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 space-y-1"
              >
                <div className="flex items-center justify-between gap-2 text-sm font-semibold">
                  <span className="text-white">
                    {comp.label}{" "}
                    <span className="text-xs font-normal text-slate-400">
                      ({Math.round(comp.weight * 100)}%)
                    </span>
                  </span>
                  <span className="text-emerald-300">{comp.value}%</span>
                </div>
                <p className="text-xs text-slate-300">{comp.why}</p>
              </li>
            ))}
          </ul>
        </div>

        <ReadinessComponentList components={readiness.components} />
      </section>
    </div>
  );
}
