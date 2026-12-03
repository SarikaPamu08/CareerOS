import { useEffect, useState } from "react";
import type {
  RiyaWorkspacePayload,
  SubmissionPayload,
  WeeklyActionStatus,
} from "../../../shared/types.ts";
import * as riyaApi from "../api/riyaApi.ts";
import { RiyaChallengeAndPlan } from "./RiyaChallengeAndPlan.tsx";
import { RiyaDirectionsSection } from "./RiyaDirectionsSection.tsx";
import { RiyaPreferencesForm } from "./RiyaPreferencesForm.tsx";
import { RiyaRoadmapAndReadiness } from "./RiyaRoadmapAndReadiness.tsx";

type RiyaTab = "directions" | "roadmap" | "challenge";

/** Self-contained workspace for Riya's lighter Class 10 exploration journey. */
export function RiyaWorkspace({ onExitDemo }: { onExitDemo: () => void }) {
  const [data, setData] = useState<RiyaWorkspacePayload | null>(null);
  const [tab, setTab] = useState<RiyaTab>("directions");
  const [isLoading, setIsLoading] = useState(true);
  const [isUpdatingPrefs, setIsUpdatingPrefs] = useState(false);
  const [busyTaskId, setBusyTaskId] = useState<string | null>(null);
  const [isSubmittingChallenge, setIsSubmittingChallenge] = useState(false);
  const [busyActionId, setBusyActionId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    riyaApi
      .fetchRiyaDemo()
      .then((payload) => {
        if (!cancelled) {
          setData(payload);
          setError(null);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : "Unable to load Riya demo."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleUpdatePreferences(payload: {
    interests: string[];
    hoursPerWeek: string;
    budget: string;
    streamComfort: string;
  }) {
    setIsUpdatingPrefs(true);
    setError(null);
    try {
      setData(await riyaApi.updateRiyaDiscovery(payload));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Unable to refresh exploration fit."
      );
    } finally {
      setIsUpdatingPrefs(false);
    }
  }

  async function handleToggleTask(taskId: string, status: "todo" | "done") {
    setBusyTaskId(taskId);
    setError(null);
    try {
      setData(await riyaApi.toggleRiyaTask(taskId, status));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update task.");
    } finally {
      setBusyTaskId(null);
    }
  }

  async function handleSubmitChallenge(payload: SubmissionPayload) {
    setIsSubmittingChallenge(true);
    setError(null);
    try {
      setData(await riyaApi.evaluateRiyaChallenge(payload));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to evaluate submission."
      );
    } finally {
      setIsSubmittingChallenge(false);
    }
  }

  async function handleUpdatePlanAction(
    actionId: string,
    status: WeeklyActionStatus
  ) {
    setBusyActionId(actionId);
    setError(null);
    try {
      setData(await riyaApi.updateRiyaPlanAction(actionId, status));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update plan.");
    } finally {
      setBusyActionId(null);
    }
  }

  if (isLoading) {
    return (
      <div className="min-h-screen px-4 py-8 mx-auto max-w-6xl space-y-6 animate-pulse">
        <div className="h-16 rounded-2xl bg-slate-900" />
        <div className="h-64 rounded-2xl bg-slate-900" />
      </div>
    );
  }

  if (!data) {
    return (
      <main className="min-h-screen px-6 py-12 mx-auto max-w-xl">
        <div
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-4"
        >
          <p className="text-sm text-rose-200">{error ?? "Unable to load."}</p>
          <button
            type="button"
            onClick={onExitDemo}
            className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-white cursor-pointer"
          >
            ← Back to Home
          </button>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen px-4 py-8 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="space-y-4 border-b border-slate-800 pb-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-300">
                {data.exploratoryBanner}
              </span>
              <h1 className="mt-2 text-2xl font-bold tracking-tight text-white">
                CareerOS — Riya&apos;s Class 10 Explorer
              </h1>
            </div>
            <button
              type="button"
              onClick={onExitDemo}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 cursor-pointer"
            >
              ← Back to Home
            </button>
          </div>

          <nav
            aria-label="Riya exploration views"
            className="flex flex-wrap gap-2"
          >
            {(
              [
                { id: "directions", label: "3 Exploratory Directions & Fit" },
                {
                  id: "roadmap",
                  label: "4-Week Roadmap & Exploration Readiness",
                },
                {
                  id: "challenge",
                  label: "Bio-Data Challenge, Opportunity & Weekly Plan",
                },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`rounded-lg border px-4 py-2 text-xs font-semibold transition cursor-pointer ${
                  tab === item.id
                    ? "border-emerald-400 bg-emerald-500 text-slate-950"
                    : "border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>
        </header>

        {error && (
          <div
            role="alert"
            className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-xs text-rose-200"
          >
            {error}
          </div>
        )}

        <main className="space-y-8">
          {tab === "directions" && (
            <>
              <RiyaPreferencesForm
                student={data.student}
                isUpdating={isUpdatingPrefs}
                onUpdate={(payload) => void handleUpdatePreferences(payload)}
              />
              <RiyaDirectionsSection recommendations={data.recommendations} />
            </>
          )}

          {tab === "roadmap" && (
            <RiyaRoadmapAndReadiness
              roadmap={data.roadmap}
              readiness={data.readiness}
              busyTaskId={busyTaskId}
              onToggleTask={(id, st) => void handleToggleTask(id, st)}
            />
          )}

          {tab === "challenge" && (
            <RiyaChallengeAndPlan
              challenge={data.challenge}
              opportunity={data.opportunity}
              weeklyPlan={data.weeklyPlan}
              lastEvaluation={data.lastEvaluation}
              isSubmittingChallenge={isSubmittingChallenge}
              busyActionId={busyActionId}
              onSubmitChallenge={(payload) =>
                void handleSubmitChallenge(payload)
              }
              onUpdatePlanAction={(id, st) =>
                void handleUpdatePlanAction(id, st)
              }
            />
          )}
        </main>
      </div>
    </div>
  );
}
