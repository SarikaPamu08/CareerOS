import type { WeeklyActionStatus, WeeklyPlanAction } from "../types/step6.ts";

const ACTION_STATUS_BADGE: Record<
  WeeklyActionStatus,
  { label: string; className: string }
> = {
  completed: {
    label: "Completed",
    className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
  },
  deferred: {
    label: "Deferred",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  },
  dismissed: {
    label: "Dismissed",
    className: "border-slate-700 bg-slate-800 text-slate-400",
  },
  pending: {
    label: "Pending",
    className: "border-indigo-500/40 bg-indigo-500/15 text-indigo-200",
  },
};

const ACTION_BUTTONS: {
  target: WeeklyActionStatus;
  label: string;
  cls: string;
}[] = [
  {
    target: "completed",
    label: "Complete",
    cls: "bg-emerald-500 text-slate-950 hover:bg-emerald-400 focus-visible:ring-emerald-300",
  },
  {
    target: "deferred",
    label: "Defer",
    cls: "border border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20 focus-visible:ring-amber-300",
  },
  {
    target: "dismissed",
    label: "Dismiss",
    cls: "border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 focus-visible:ring-slate-400",
  },
  {
    target: "pending",
    label: "Reopen",
    cls: "border border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800 focus-visible:ring-indigo-400",
  },
];

interface WeeklyActionCardProps {
  action: WeeklyPlanAction;
  busy: boolean;
  onUpdateStatus: (actionId: string, status: WeeklyActionStatus) => void;
}

/** Renders a single prioritized weekly action with Complete/Defer/Dismiss controls. */
export function WeeklyActionCard({
  action,
  busy,
  onUpdateStatus,
}: WeeklyActionCardProps) {
  const badge = ACTION_STATUS_BADGE[action.status];

  return (
    <li
      className={`rounded-xl border p-4 space-y-3 transition ${
        action.status === "completed"
          ? "border-emerald-500/30 bg-emerald-500/5"
          : action.status === "dismissed"
            ? "border-slate-800 bg-slate-950/40 opacity-75"
            : "border-slate-800 bg-slate-950/70"
      }`}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-semibold">
            <span className="rounded bg-slate-800 px-2 py-0.5 text-slate-200">
              Priority #{action.priority}
            </span>
            <span className={`rounded border px-2 py-0.5 ${badge.className}`}>
              {badge.label}
            </span>
          </div>
          <h3
            className={`text-sm font-bold ${
              action.status === "completed"
                ? "line-through text-slate-400"
                : "text-white"
            }`}
          >
            {action.title}
          </h3>
        </div>

        <span className="rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-2.5 py-1 text-[11px] font-medium text-indigo-200">
          {action.expectedImpact}
        </span>
      </div>

      <p className="text-xs text-slate-300">{action.reason}</p>

      <div className="flex flex-wrap items-center gap-2 pt-1">
        {ACTION_BUTTONS.filter((btn) => action.status !== btn.target).map(
          (btn) => (
            <button
              key={btn.target}
              type="button"
              disabled={busy}
              onClick={() => onUpdateStatus(action.id, btn.target)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 transition cursor-pointer ${btn.cls}`}
            >
              {btn.label}
            </button>
          )
        )}
      </div>
    </li>
  );
}
