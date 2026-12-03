import type { HealthStatus } from "../types/discovery.ts";

interface HomeScreenProps {
  health: HealthStatus | null;
  healthError: boolean;
  onStartDemo: () => void;
  onStartRiyaDemo: () => void;
}

export function HomeScreen({
  health,
  healthError,
  onStartDemo,
  onStartRiyaDemo,
}: HomeScreenProps) {
  return (
    <main className="min-h-screen flex items-center justify-center px-6 py-12">
      <div className="max-w-3xl w-full text-center space-y-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-slate-800 bg-slate-900/80 px-3.5 py-1 text-xs text-slate-300">
          <span
            className={`h-2 w-2 rounded-full ${
              health
                ? "bg-emerald-400"
                : healthError
                  ? "bg-rose-400"
                  : "bg-amber-400"
            }`}
          />
          {health
            ? "Backend connected"
            : healthError
              ? "Backend unreachable"
              : "Checking backend..."}
        </div>

        <div className="space-y-3">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
            CareerOS
          </h1>
          <p className="text-base sm:text-lg text-slate-300">
            Your personal AI career companion to build proof of skills and track
            your readiness and next actions.
          </p>
        </div>

        {/* Two Demo Personas: Aarav (College Proof Loop) & Riya (Class 10 Exploration) */}
        <div className="grid gap-4 sm:grid-cols-2 text-left pt-2">
          <div className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="inline-block rounded-full border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-300">
                COLLEGE DEMO • PROOF LOOP
              </span>
              <h2 className="text-lg font-bold text-white">
                Aarav (2nd-Year Engineering)
              </h2>
              <p className="text-xs leading-relaxed text-slate-300">
                Target a Data Analyst internship with an 8-week adaptive
                roadmap, AI-evaluated Proof Challenges, Readiness Radar, and
                Career Passport.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartDemo}
              className="w-full rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
            >
              Try the demo (Aarav)
            </button>
          </div>

          <div className="rounded-2xl border border-emerald-500/30 bg-slate-900/70 p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-2">
              <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300">
                CLASS 10 EXPLORER • REVERSIBLE
              </span>
              <h2 className="text-lg font-bold text-white">
                Riya (Just Completed Class 10)
              </h2>
              <p className="text-xs leading-relaxed text-slate-300">
                Unsure between MPC and BiPC? Explore low-cost biology + coding
                pathways, a 4-week try-out roadmap, and Exploration Readiness —
                with zero final stream lock-in.
              </p>
            </div>
            <button
              type="button"
              onClick={onStartRiyaDemo}
              className="w-full rounded-lg bg-emerald-500 px-5 py-2.5 text-sm font-semibold text-slate-950 shadow-sm hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
            >
              Try Riya&apos;s Class 10 demo
            </button>
          </div>
        </div>
      </div>
    </main>
  );
}
