// Loading skeleton displayed while POST /api/discovery scores and explains the 3 career paths
export function CareerCardSkeleton() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading career recommendations"
      className="space-y-4"
    >
      <span className="sr-only">
        Calculating career fit scores and personalized explanations...
      </span>
      <div className="grid gap-6 lg:grid-cols-3">
        {[0, 1, 2].map((idx) => (
          <div
            key={idx}
            aria-hidden="true"
            className="animate-pulse rounded-2xl border border-slate-800 bg-slate-900/60 p-6 space-y-5"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="h-6 w-40 rounded bg-slate-800" />
              <div className="h-7 w-20 rounded-full bg-slate-800" />
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-950/50 p-4">
              <div className="h-3.5 w-36 rounded bg-slate-800" />
              <div className="h-3.5 w-full rounded bg-slate-800" />
              <div className="h-3.5 w-5/6 rounded bg-slate-800" />
            </div>

            <div className="space-y-2">
              <div className="h-3 w-24 rounded bg-slate-800" />
              <div className="flex flex-wrap gap-2">
                <div className="h-6 w-16 rounded bg-slate-800" />
                <div className="h-6 w-20 rounded bg-slate-800" />
                <div className="h-6 w-24 rounded bg-slate-800" />
              </div>
            </div>

            <div className="space-y-2">
              <div className="h-3 w-32 rounded bg-slate-800" />
              <div className="h-14 w-full rounded bg-slate-800" />
            </div>

            <div className="h-10 w-full rounded-lg bg-slate-800" />
          </div>
        ))}
      </div>
    </div>
  );
}

