import { useEffect, useState } from "react";
import { AgentChatBox } from "./components/AgentChatBox.tsx";
import { CareerCard } from "./components/CareerCard.tsx";
import { CareerCardSkeleton } from "./components/CareerCardSkeleton.tsx";
import { CareerPassportPage } from "./components/CareerPassportPage.tsx";
import { OpportunitiesPanel } from "./components/OpportunitiesPanel.tsx";
import { PrerequisiteDialog } from "./components/PrerequisiteDialog.tsx";
import { ProofChallengeStudio } from "./components/ProofChallengeStudio.tsx";
import { ReadinessRadar } from "./components/ReadinessRadar.tsx";
import { RoadmapTimeline } from "./components/RoadmapTimeline.tsx";
import { StudentProfileCard } from "./components/StudentProfileCard.tsx";
import { WeeklyPlanAndFeed } from "./components/WeeklyPlanAndFeed.tsx";
import type {
  CareerRecommendation,
  DiscoveryResponse,
  StudentProfile,
} from "./types/discovery.ts";
import type {
  ApiEnvelope,
  MissingPrerequisitesResult,
  PersonalizedRoadmap,
  StartWeek5Response,
  TaskStatus,
} from "./types/roadmap.ts";
import type { ReadinessReport } from "./types/readiness.ts";
import { readJsonSafely } from "./utils/safeFetchJson.ts";

interface HealthStatus {
  status: string;
  service: string;
  geminiKeyConfigured: boolean;
}

export default function App() {
  const [currentPath, setCurrentPath] = useState(
    () => window.location.pathname
  );
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  // Demo discovery state
  const [inDemo, setInDemo] = useState(false);
  const [activeTab, setActiveTab] = useState<
    "discovery" | "studio" | "readiness" | "opportunities" | "plan"
  >("discovery");
  const [refreshKey, setRefreshKey] = useState(0);
  const [readinessBefore, setReadinessBefore] =
    useState<ReadinessReport | null>(null);
  const [readinessAfter, setReadinessAfter] =
    useState<ReadinessReport | null>(null);
  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [recommendations, setRecommendations] = useState<
    CareerRecommendation[]
  >([]);
  const [isLoading, setIsLoading] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [selectedCareer, setSelectedCareer] =
    useState<CareerRecommendation | null>(null);

  // Roadmap state
  const [roadmap, setRoadmap] = useState<PersonalizedRoadmap | null>(null);
  const [isLoadingRoadmap, setIsLoadingRoadmap] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false);

  // Roadmap navigation & Week 5 prerequisite dialog state
  const [jumpTargetWeek, setJumpTargetWeek] = useState<number | null>(null);
  const [isStartingWeek5, setIsStartingWeek5] = useState(false);
  const [prereqDialogOpen, setPrereqDialogOpen] = useState(false);
  const [missingPrereqs, setMissingPrereqs] =
    useState<MissingPrerequisitesResult | null>(null);

  // Sync client routing with browser Back/Forward buttons
  useEffect(() => {
    const onPopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigateTo(nextPath: string) {
    window.history.pushState({}, "", nextPath);
    setCurrentPath(nextPath);
  }

  // Check if the Express backend is reachable when the page loads
  useEffect(() => {
    fetch("/api/health")
      .then(async (res) => {
        if (!res.ok) throw new Error(`Health check failed (HTTP ${res.status})`);
        return readJsonSafely<HealthStatus>(res);
      })
      .then((data) => setHealth(data))
      .catch(() => setHealthError(true));
  }, []);

  async function loadDemoDiscovery() {
    setInDemo(true);
    setIsLoading(true);
    setDiscoveryError(null);

    try {
      if (!student) {
        const studentRes = await fetch("/api/demo/student");
        if (!studentRes.ok) {
          throw new Error(
            `Could not load Aarav's demo profile (HTTP ${studentRes.status}).`
          );
        }
        const studentData = await readJsonSafely<StudentProfile>(studentRes);
        setStudent(studentData);
      }

      const discoveryRes = await fetch("/api/discovery", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentId: "aarav" }),
      });

      const discoveryData = await readJsonSafely<
        DiscoveryResponse & { error?: string }
      >(discoveryRes);
      if (!discoveryRes.ok) {
        throw new Error(
          discoveryData?.error ||
            `Failed to generate career discovery results (HTTP ${discoveryRes.status}).`
        );
      }

      setStudent(discoveryData.student);
      setRecommendations(discoveryData.recommendations);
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

  async function handleChoosePath(career: CareerRecommendation) {
    setSelectedCareer(career);
    setRoadmapError(null);

    if (career.id !== "data-analyst") {
      setRoadmap(null);
      return;
    }

    setIsLoadingRoadmap(true);
    try {
      const res = await fetch("/api/roadmap", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ careerId: career.id }),
      });

      const payload =
        await readJsonSafely<ApiEnvelope<PersonalizedRoadmap>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Failed to build personalized roadmap.");
      }

      setRoadmap(payload.data);
      setJumpTargetWeek(null);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setRoadmapError(
        error instanceof Error ? error.message : "Unable to load roadmap."
      );
    } finally {
      setIsLoadingRoadmap(false);
    }
  }

  // Trigger a Week 5 prerequisite check before starting Week 5 or checking a Week 5 task
  async function checkOrStartWeek5(bypassPrerequisites = false) {
    setIsStartingWeek5(true);
    setRoadmapError(null);

    try {
      const res = await fetch("/api/roadmap/week5/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ bypassPrerequisites }),
      });

      const payload =
        await readJsonSafely<ApiEnvelope<StartWeek5Response>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(
          payload.error || "Failed to check Week 5 prerequisites."
        );
      }

      setRoadmap(payload.data.roadmap);
      setRefreshKey((k) => k + 1);

      if (!payload.data.started && payload.data.missingPrerequisites.hasMissing) {
        setMissingPrereqs(payload.data.missingPrerequisites);
        setPrereqDialogOpen(true);
      } else {
        setPrereqDialogOpen(false);
        setMissingPrereqs(null);
      }
    } catch (error) {
      setRoadmapError(
        error instanceof Error
          ? error.message
          : "Unable to check Week 5 prerequisites."
      );
    } finally {
      setIsStartingWeek5(false);
    }
  }

  async function handleToggleTask(
    weekNumber: number,
    taskId: string,
    nextStatus: TaskStatus
  ) {
    // If student tries to start a Week 5 task before passing the prerequisite check, show dialog
    if (
      weekNumber === 5 &&
      nextStatus === "done" &&
      roadmap &&
      !roadmap.week5ChallengeStarted
    ) {
      await checkOrStartWeek5(false);
      return;
    }

    setPendingTaskId(taskId);
    setRoadmapError(null);

    try {
      const res = await fetch(`/api/roadmap/tasks/${encodeURIComponent(taskId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });

      const payload =
        await readJsonSafely<ApiEnvelope<PersonalizedRoadmap>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Failed to update task.");
      }

      setRoadmap(payload.data);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setRoadmapError(
        error instanceof Error ? error.message : "Unable to update task."
      );
    } finally {
      setPendingTaskId(null);
    }
  }

  async function handleChangeAvailability(
    weeklyHours: number,
    currentWeek?: number
  ) {
    setIsUpdatingAvailability(true);
    setRoadmapError(null);

    try {
      const res = await fetch("/api/roadmap/availability", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weeklyHours, currentWeek }),
      });

      const payload =
        await readJsonSafely<ApiEnvelope<PersonalizedRoadmap>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Failed to update weekly hours.");
      }

      setRoadmap(payload.data);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setRoadmapError(
        error instanceof Error
          ? error.message
          : "Unable to update weekly availability."
      );
    } finally {
      setIsUpdatingAvailability(false);
    }
  }

  function handleJumpToWeek(weekNumber: number) {
    // Re-trigger effect even if jumping to the same week twice
    setJumpTargetWeek(null);
    requestAnimationFrame(() => setJumpTargetWeek(weekNumber));
  }

  // Public Career Passport route (/career-passport/:slug) — no login required
  if (currentPath.startsWith("/career-passport/")) {
    const slug = currentPath.replace("/career-passport/", "").split("/")[0] || "aarav";
    return (
      <CareerPassportPage
        slug={slug}
        onBackToApp={() => navigateTo("/")}
      />
    );
  }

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

  const dataAnalystRec = recommendations.find((r) => r.id === "data-analyst");

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">
              CareerOS <span className="text-indigo-400">Workspace</span>
            </h1>
            <p className="text-sm text-slate-400">
              Explore career fit, adapt your 8-week roadmap, or submit a Proof
              Challenge for AI evaluation.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <nav aria-label="Workspace sections" className="flex items-center gap-2">
              <button
                type="button"
                aria-current={activeTab === "discovery" ? "page" : undefined}
                onClick={() => setActiveTab("discovery")}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  activeTab === "discovery"
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                Discovery &amp; Roadmap
              </button>
              <button
                type="button"
                aria-current={activeTab === "studio" ? "page" : undefined}
                onClick={() => setActiveTab("studio")}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  activeTab === "studio"
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                Proof Challenge Studio
              </button>
              <button
                type="button"
                aria-current={activeTab === "readiness" ? "page" : undefined}
                onClick={() => setActiveTab("readiness")}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  activeTab === "readiness"
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                Readiness Radar
              </button>
              <button
                type="button"
                aria-current={activeTab === "opportunities" ? "page" : undefined}
                onClick={() => setActiveTab("opportunities")}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  activeTab === "opportunities"
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                Opportunities
              </button>
              <button
                type="button"
                aria-current={activeTab === "plan" ? "page" : undefined}
                onClick={() => setActiveTab("plan")}
                className={`rounded-lg border px-3.5 py-2 text-xs font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 ${
                  activeTab === "plan"
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                Weekly Plan &amp; Chat
              </button>
              <a
                href="/career-passport/aarav"
                onClick={(e) => {
                  e.preventDefault();
                  navigateTo("/career-passport/aarav");
                }}
                className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition"
              >
                Career Passport ↗
              </a>
            </nav>

            <button
              type="button"
              onClick={() => {
                setInDemo(false);
                setActiveTab("discovery");
                setSelectedCareer(null);
                setRoadmap(null);
                setRoadmapError(null);
                setPrereqDialogOpen(false);
              }}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
            >
              Back to home
            </button>
          </div>
        </header>

        {activeTab === "studio" ? (
          <main>
            <ProofChallengeStudio
              onSubmissionEvaluated={(before, after) => {
                setReadinessBefore(before);
                setReadinessAfter(after);
                setRefreshKey((k) => k + 1);
              }}
              onOpenReadiness={() => setActiveTab("readiness")}
              onOpenPassport={(slug) => navigateTo(`/career-passport/${slug}`)}
            />
          </main>
        ) : activeTab === "readiness" ? (
          <main>
            <ReadinessRadar
              readinessBefore={readinessBefore}
              readinessAfter={readinessAfter}
              refreshKey={refreshKey}
              onNavigateToPassport={(slug) =>
                navigateTo(`/career-passport/${slug}`)
              }
            />
          </main>
        ) : activeTab === "opportunities" ? (
          <main>
            <OpportunitiesPanel refreshKey={refreshKey} />
          </main>
        ) : activeTab === "plan" ? (
          <main className="space-y-8">
            <WeeklyPlanAndFeed
              refreshKey={refreshKey}
              onPlanChanged={() => setRefreshKey((k) => k + 1)}
            />
            <AgentChatBox />
          </main>
        ) : (
        <main className="space-y-8">
          {student && <StudentProfileCard student={student} />}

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
                  Path chosen: <strong>{selectedCareer.title}</strong>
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
                    onSelect={(chosen) => void handleChoosePath(chosen)}
                  />
                ))}
              </div>
            )}
          </section>

          {isLoadingRoadmap && (
            <div
              role="status"
              aria-busy="true"
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300"
            >
              Building your personalized 8-week roadmap...
            </div>
          )}

          {!isLoadingRoadmap &&
            selectedCareer &&
            selectedCareer.id !== "data-analyst" && (
              <section
                aria-label="Roadmap availability notice"
                className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-3"
              >
                <h2 className="text-base font-semibold text-amber-200">
                  Demo roadmap available for Data Analyst
                </h2>
                <p className="text-sm text-amber-100/90">
                  In this demo step, the interactive 8-week roadmap template is
                  built for <strong>Data Analyst</strong>. Click below to view
                  Aarav&apos;s Data Analyst roadmap.
                </p>
                {dataAnalystRec && (
                  <button
                    type="button"
                    onClick={() => void handleChoosePath(dataAnalystRec)}
                    className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
                  >
                    Open Data Analyst roadmap
                  </button>
                )}
              </section>
            )}

          {!isLoadingRoadmap && roadmapError && !roadmap && (
            <div
              role="alert"
              className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200"
            >
              {roadmapError}
            </div>
          )}

          {!isLoadingRoadmap && roadmap && (
            <RoadmapTimeline
              roadmap={roadmap}
              pendingTaskId={pendingTaskId}
              isUpdatingAvailability={isUpdatingAvailability}
              isStartingWeek5={isStartingWeek5}
              errorMessage={roadmapError}
              jumpTargetWeek={jumpTargetWeek}
              onJumpToWeek={handleJumpToWeek}
              onToggleTask={(weekNumber, taskId, status) =>
                void handleToggleTask(weekNumber, taskId, status)
              }
              onChangeAvailability={(hours, week) =>
                void handleChangeAvailability(hours, week)
              }
              onStartWeek5Challenge={() => void checkOrStartWeek5(false)}
              onOpenChallengeStudio={() => setActiveTab("studio")}
            />
          )}
        </main>
        )}
      </div>

      {/* Focus-trapped prerequisite warning dialog before starting Week 5 */}
      <PrerequisiteDialog
        isOpen={prereqDialogOpen}
        missing={missingPrereqs}
        isSubmitting={isStartingWeek5}
        onGoToTasks={(firstMissingWeek) => {
          setPrereqDialogOpen(false);
          handleJumpToWeek(firstMissingWeek);
        }}
        onContinueAnyway={() => void checkOrStartWeek5(true)}
        onClose={() => setPrereqDialogOpen(false)}
      />
    </div>
  );
}
