import { useEffect, useState } from "react";
import { CareerCard } from "./components/CareerCard.tsx";
import { CareerCardSkeleton } from "./components/CareerCardSkeleton.tsx";
import { StudentProfileCard } from "./components/StudentProfileCard.tsx";
import type {
  CareerRecommendation,
  DiscoveryResponse,
  StudentProfile,
} from "./types/discovery.ts";

interface HealthStatus {
  status: string;
  service: string;
  geminiKeyConfigured: boolean;
}

export default function App() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  // Demo discovery state
  const [inDemo, setInDemo] = useState(false);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [recommendations, setRecommendations] = useState<
    CareerRecommendation[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [selectedCareer, setSelectedCareer] =
    useState<CareerRecommendation | null>(null);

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

  // Fetches Aarav's seed profile and scores + explains the 3 careers via POST /api/discovery
  async function loadDemoDiscovery() {
    setInDemo(true);
    setIsLoading(true);
    setDiscoveryError(null);

    try {
      // Load Aarav's profile immediately if we don't have it yet
      if (!student) {
        const studentRes = await fetch("/api/demo/student");
        if (!studentRes.ok) {
          throw new Error("Could not load Aarav's demo profile.");
        }
        const studentData = (await studentRes.json()) as StudentProfile;
        setStudent(studentData);
      }

      // Score the 3 paths and generate personalized explanations
      const discoveryRes = await fetch("/api/discovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: "aarav" }),
      });

      if (!discoveryRes.ok) {
        const errBody = (await discoveryRes.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(
          errBody?.error || "Failed to generate career discovery results."
        );
      }

      const data = (await discoveryRes.json()) as DiscoveryResponse;
      setStudent(data.student);
      setRecommendations(data.recommendations);
    } catch (error) {
      setDiscoveryError(
        error instanceof Error
          ? error.message
          : "Something went wrong while loading career discovery."
      );
    } finally {
      setIsLoading(false);
    }
  }

  // Landing screen before clicking "Try the demo"
  if (!inDemo) {
    return (
      <main className="min-h-screen flex items-center justify-center px-6">
        <div className="max-w-xl w-full text-center space-y-6">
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
              Your personal AI career companion to build proof of skills and
              track your readiness and next actions.
            </p>
          </div>

          <div className="pt-2">
            <button
              type="button"
              onClick={() => void loadDemoDiscovery()}
              className="inline-flex items-center justify-center rounded-lg bg-indigo-500 px-6 py-3 text-sm font-semibold text-white shadow-sm hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
            >
              Try the demo
            </button>
          </div>
        </div>
      </main>
    );
  }

  // Demo discovery view: Aarav's profile + 3 scored career cards
  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              CareerOS <span className="text-indigo-400">Discovery</span>
            </h1>
            <p className="text-sm text-slate-400">
              Compare 3 realistic college career paths based on skills,
              interests, and weekly time.
            </p>
          </div>

          <button
            type="button"
            onClick={() => {
              setInDemo(false);
              setSelectedCareer(null);
            }}
            className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
          >
            Back to home
          </button>
        </header>

        <main className="space-y-8">
          {/* Student profile section */}
          {student && <StudentProfileCard student={student} />}

          {/* Career recommendations section */}
          <section aria-labelledby="career-paths-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="career-paths-heading"
                className="text-xl font-bold text-white"
              >
                Recommended Career Paths
              </h2>
              {selectedCareer && (
                <p
                  role="status"
                  className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300"
                >
                  Path chosen: <strong>{selectedCareer.title}</strong> (roadmap
                  coming in Step 3)
                </p>
              )}
            </div>

            {isLoading && <CareerCardSkeleton />}

            {!isLoading && discoveryError && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-4"
              >
                <div className="space-y-1">
                  <h3 className="text-base font-semibold text-rose-200">
                    Unable to load career recommendations
                  </h3>
                  <p className="text-sm text-rose-300">{discoveryError}</p>
                </div>
                <button
                  type="button"
                  onClick={() => void loadDemoDiscovery()}
                  className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
                >
                  Retry
                </button>
              </div>
            )}

            {!isLoading && !discoveryError && recommendations.length > 0 && (
              <div className="grid gap-6 lg:grid-cols-3">
                {recommendations.map((career) => (
                  <CareerCard
                    key={career.id}
                    career={career}
                    isSelected={selectedCareer?.id === career.id}
                    onSelect={(chosen) => setSelectedCareer(chosen)}
                  />
                ))}
              </div>
            )}
          </section>
        </main>
      </div>
    </div>
  );
}
