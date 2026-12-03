import { useEffect, useState } from "react";

// Shape of the JSON returned by GET /api/health
interface HealthStatus {
  status: string;
  service: string;
  geminiKeyConfigured: boolean;
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);
  const [demoClicked, setDemoClicked] = useState(false);

  // Check if the Express backend is reachable when the page loads
  useEffect(() => {
    fetch("/api/health")
      .then((res) => {
        if (!res.ok) throw new Error("Health check failed");
        return res.json() as Promise<HealthStatus>;
      })
      .then((data) => setHealth(data))
      .catch(() => setHealthError(true));
  }, []);

  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-xl w-full text-center space-y-6">
        {/* Small status badge showing whether the backend health route responded */}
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

        {/* App title and short description */}
        <div className="space-y-3">
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-white">
            CareerOS
          </h1>
          <p className="text-base sm:text-lg text-slate-300">
            Your personal AI career companion to build proof of skills and
            track your readiness and next actions.
          </p>
        </div>

        {/* Primary call-to-action button */}
        <div className="pt-2">
          <button
            type="button"
            onClick={() => setDemoClicked(true)}
            className="inline-flex items-center justify-center rounded-lg bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2 focus:ring-offset-slate-950 transition cursor-pointer"
          >
            Try the demo
          </button>
        </div>

        {/* Simple placeholder feedback until Step 2 features are built */}
        {demoClicked && (
          <p className="text-sm text-indigo-300">
            Step 1 setup is ready! Interactive demo features will be added in
            the next step.
          </p>
        )}
      </div>
    </main>
  );
}

