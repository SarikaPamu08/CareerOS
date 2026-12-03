import type { ActivityFeedEvent } from "../types/step6.ts";

/** Displays the latest 10 server-logged CareerOS events. */
export function ActivityFeedPanel({ events }: { events: ActivityFeedEvent[] }) {
  return (
    <section
      aria-labelledby="activity-feed-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
    >
      <div className="border-b border-slate-800 pb-4">
        <h2 id="activity-feed-heading" className="text-lg font-bold text-white">
          Activity Feed (Latest 10)
        </h2>
        <p className="text-xs text-slate-400">
          Logged automatically on evaluations, skill proof updates, gap shifts,
          re-matching, and plan updates.
        </p>
      </div>

      {events.length === 0 ? (
        <p className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-400">
          No events logged yet. Complete a roadmap task, submit a Proof
          Challenge, or update a weekly action to see live activity.
        </p>
      ) : (
        <ul className="space-y-3">
          {events.map((ev) => (
            <li
              key={ev.id}
              className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1"
            >
              <div className="flex items-center justify-between gap-2 text-[11px]">
                <span className="rounded border border-slate-700 bg-slate-800 px-2 py-0.5 font-medium text-indigo-200">
                  {ev.eventType.replace(/_/g, " ")}
                </span>
                <time dateTime={ev.timestamp} className="text-slate-400">
                  {new Date(ev.timestamp).toLocaleTimeString([], {
                    hour: "2-digit",
                    minute: "2-digit",
                    second: "2-digit",
                  })}
                </time>
              </div>
              <p className="text-xs text-slate-200">{ev.message}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
