import { useEffect, useState } from "react";
import { AgentChatBox } from "./components/AgentChatBox.tsx";
import { CareerCard } from "./components/CareerCard.tsx";
import { CareerCardSkeleton } from "./components/CareerCardSkeleton.tsx";
import { CareerPassportPage } from "./components/CareerPassportPage.tsx";
import { HomeScreen } from "./components/HomeScreen.tsx";
import { OpportunitiesPanel } from "./components/OpportunitiesPanel.tsx";
import { PrerequisiteDialog } from "./components/PrerequisiteDialog.tsx";
import { ProofChallengeStudio } from "./components/ProofChallengeStudio.tsx";
import { ReadinessRadar } from "./components/ReadinessRadar.tsx";
import { RiyaWorkspace } from "./components/RiyaWorkspace.tsx";
import { RoadmapTimeline } from "./components/RoadmapTimeline.tsx";
import { StudentProfileCard } from "./components/StudentProfileCard.tsx";
import { WeeklyPlanAndFeed } from "./components/WeeklyPlanAndFeed.tsx";
import { WorkspaceHeader } from "./components/WorkspaceHeader.tsx";
import { useCareerOSWorkspace } from "./hooks/useCareerOSWorkspace.ts";

export default function App() {
  const [currentPath, setCurrentPath] = useState(
    () => window.location.pathname
  );
  const [inRiyaDemo, setInRiyaDemo] = useState(false);
  const ws = useCareerOSWorkspace();

  useEffect(() => {
    const onPopState = () => setCurrentPath(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  function navigateTo(nextPath: string) {
    window.history.pushState({}, "", nextPath);
    setCurrentPath(nextPath);
  }

  // Public Career Passport route (/career-passport/:slug) — no login required
  if (currentPath.startsWith("/career-passport/")) {
    const slug =
      currentPath.replace("/career-passport/", "").split("/")[0] || "aarav";
    return (
      <CareerPassportPage slug={slug} onBackToApp={() => navigateTo("/")} />
    );
  }

  if (inRiyaDemo) {
    return <RiyaWorkspace onExitDemo={() => setInRiyaDemo(false)} />;
  }

  if (!ws.inDemo) {
    return (
      <HomeScreen
        health={ws.health}
        healthError={ws.healthError}
        onStartDemo={() => void ws.loadDemoDiscovery()}
        onStartRiyaDemo={() => setInRiyaDemo(true)}
      />
    );
  }

  const dataAnalystRec = ws.recommendations.find(
    (r) => r.id === "data-analyst"
  );

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <WorkspaceHeader
          activeTab={ws.activeTab}
          onSelectTab={ws.setActiveTab}
          onOpenPassport={() => navigateTo("/career-passport/aarav")}
          onExitDemo={ws.exitDemo}
        />

        {ws.activeTab === "studio" ? (
          <main>
            <ProofChallengeStudio
              onSubmissionEvaluated={ws.setReadinessDelta}
              onOpenReadiness={() => ws.setActiveTab("readiness")}
              onOpenPassport={(slug) => navigateTo(`/career-passport/${slug}`)}
            />
          </main>
        ) : ws.activeTab === "readiness" ? (
          <main>
            <ReadinessRadar
              readinessBefore={ws.readinessBefore}
              readinessAfter={ws.readinessAfter}
              refreshKey={ws.refreshKey}
              onNavigateToPassport={(slug) =>
                navigateTo(`/career-passport/${slug}`)
              }
            />
          </main>
        ) : ws.activeTab === "opportunities" ? (
          <main>
            <OpportunitiesPanel refreshKey={ws.refreshKey} />
          </main>
        ) : ws.activeTab === "plan" ? (
          <main className="space-y-8">
            <WeeklyPlanAndFeed
              refreshKey={ws.refreshKey}
              onPlanChanged={ws.bumpRefresh}
            />
            <AgentChatBox />
          </main>
        ) : (
          <main className="space-y-8">
            {ws.student && <StudentProfileCard student={ws.student} />}

            <section
              aria-labelledby="career-paths-heading"
              className="space-y-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2
                  id="career-paths-heading"
                  className="text-xl font-bold text-white"
                >
                  Recommended Career Paths
                </h2>
                {ws.selectedCareer && (
                  <p
                    role="status"
                    className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-300"
                  >
                    Path chosen: <strong>{ws.selectedCareer.title}</strong>
                  </p>
                )}
              </div>

              {ws.isLoadingDiscovery && <CareerCardSkeleton />}

              {!ws.isLoadingDiscovery && ws.discoveryError && (
                <div
                  role="alert"
                  className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-4"
                >
                  <div className="space-y-1">
                    <h3 className="text-base font-semibold text-rose-200">
                      Unable to load career recommendations
                    </h3>
                    <p className="text-sm text-rose-300">{ws.discoveryError}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void ws.loadDemoDiscovery()}
                    className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              )}

              {!ws.isLoadingDiscovery &&
                !ws.discoveryError &&
                ws.recommendations.length > 0 && (
                  <div className="grid gap-6 lg:grid-cols-3">
                    {ws.recommendations.map((career) => (
                      <CareerCard
                        key={career.id}
                        career={career}
                        isSelected={ws.selectedCareer?.id === career.id}
                        onSelect={(chosen) => void ws.handleChoosePath(chosen)}
                      />
                    ))}
                  </div>
                )}
            </section>

            {ws.isLoadingRoadmap && (
              <div
                role="status"
                aria-busy="true"
                className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-300"
              >
                Building your personalized 8-week roadmap...
              </div>
            )}

            {!ws.isLoadingRoadmap &&
              ws.selectedCareer &&
              ws.selectedCareer.id !== "data-analyst" && (
                <section
                  aria-label="Roadmap availability notice"
                  className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-6 space-y-3"
                >
                  <h2 className="text-base font-semibold text-amber-200">
                    Demo roadmap available for Data Analyst
                  </h2>
                  <p className="text-sm text-amber-100/90">
                    In this demo step, the interactive 8-week roadmap template
                    is built for <strong>Data Analyst</strong>. Click below to
                    view Aarav&apos;s Data Analyst roadmap.
                  </p>
                  {dataAnalystRec && (
                    <button
                      type="button"
                      onClick={() => void ws.handleChoosePath(dataAnalystRec)}
                      className="rounded-lg bg-amber-400 px-4 py-2 text-sm font-semibold text-slate-950 hover:bg-amber-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
                    >
                      Open Data Analyst roadmap
                    </button>
                  )}
                </section>
              )}

            {!ws.isLoadingRoadmap && ws.roadmapError && !ws.roadmap && (
              <div
                role="alert"
                className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-sm text-rose-200"
              >
                {ws.roadmapError}
              </div>
            )}

            {!ws.isLoadingRoadmap && ws.roadmap && (
              <RoadmapTimeline
                roadmap={ws.roadmap}
                pendingTaskId={ws.pendingTaskId}
                isUpdatingAvailability={ws.isUpdatingAvailability}
                isStartingWeek5={ws.isStartingWeek5}
                errorMessage={ws.roadmapError}
                jumpTargetWeek={ws.jumpTargetWeek}
                onJumpToWeek={ws.handleJumpToWeek}
                onToggleTask={(wk, id, st) =>
                  void ws.handleToggleTask(wk, id, st)
                }
                onChangeAvailability={(hrs, wk) =>
                  void ws.handleChangeAvailability(hrs, wk)
                }
                onStartWeek5Challenge={() => void ws.checkOrStartWeek5(false)}
                onOpenChallengeStudio={() => ws.setActiveTab("studio")}
              />
            )}
          </main>
        )}
      </div>

      <PrerequisiteDialog
        isOpen={ws.prereqDialogOpen}
        missing={ws.missingPrereqs}
        isSubmitting={ws.isStartingWeek5}
        onGoToTasks={(firstMissingWeek) => {
          ws.setPrereqDialogOpen(false);
          ws.handleJumpToWeek(firstMissingWeek);
        }}
        onContinueAnyway={() => void ws.checkOrStartWeek5(true)}
        onClose={() => ws.setPrereqDialogOpen(false)}
      />
    </div>
  );
}
