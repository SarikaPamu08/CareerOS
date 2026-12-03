import { useChallengeStudio } from "../hooks/useChallengeStudio.ts";
import type { ReadinessReport } from "../types/readiness.ts";
import { ChallengeBrief } from "./ChallengeBrief.tsx";
import { ChallengeSubmissionForm } from "./ChallengeSubmissionForm.tsx";
import { EvaluationResultView } from "./EvaluationResultView.tsx";

interface ProofChallengeStudioProps {
  onSubmissionEvaluated?: (
    before: ReadinessReport | null,
    after: ReadinessReport | null
  ) => void;
  onOpenReadiness?: () => void;
  onOpenPassport?: (slug: string) => void;
}

/** Proof Challenge Studio page for reviewing rubrics and submitting evidence. */
export function ProofChallengeStudio({
  onSubmissionEvaluated,
  onOpenReadiness,
  onOpenPassport,
}: ProofChallengeStudioProps = {}) {
  const studio = useChallengeStudio(onSubmissionEvaluated);

  if (studio.isLoadingChallenges) {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading Proof Challenge Studio"
        className="space-y-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 animate-pulse"
      >
        <div className="h-7 w-64 rounded bg-slate-800" />
        <div className="h-4 w-full rounded bg-slate-800" />
        <div className="h-40 w-full rounded-xl bg-slate-800" />
      </div>
    );
  }

  if (studio.challengesError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-4"
      >
        <h2 className="text-lg font-bold text-rose-200">
          Could not load Proof Challenges
        </h2>
        <p className="text-sm text-rose-300">{studio.challengesError}</p>
        <button
          type="button"
          onClick={() => void studio.fetchChallenges()}
          className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!studio.activeChallenge) return null;

  return (
    <div className="space-y-8">
      <section
        aria-labelledby="studio-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
      >
        <div>
          <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-300">
            DEMO DATA • PROOF CHALLENGE STUDIO
          </span>
          <h2
            id="studio-heading"
            className="mt-2 text-2xl font-bold text-white"
          >
            Choose a Data Analyst Proof Challenge
          </h2>
          {studio.demoNotice && (
            <p className="mt-1 text-xs text-slate-400">{studio.demoNotice}</p>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Data Analyst Proof Challenges"
          className="flex flex-wrap gap-2"
        >
          {studio.challenges.map((challenge) => {
            const isSelected = challenge.id === studio.activeChallenge!.id;
            return (
              <button
                key={challenge.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => studio.selectChallenge(challenge.id)}
                className={`rounded-lg border px-4 py-2 text-sm font-semibold transition cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 ${
                  isSelected
                    ? "border-indigo-400 bg-indigo-500 text-white"
                    : "border-slate-700 bg-slate-950 text-slate-200 hover:bg-slate-800"
                }`}
              >
                {challenge.title}
              </button>
            );
          })}
        </div>
      </section>

      <ChallengeBrief challenge={studio.activeChallenge} />

      <ChallengeSubmissionForm
        githubRepoUrl={studio.githubRepoUrl}
        liveDemoUrl={studio.liveDemoUrl}
        explanation={studio.explanation}
        screenshotsDescription={studio.screenshotsDescription}
        fieldErrors={studio.fieldErrors}
        isSubmitting={studio.isSubmitting}
        onChangeGithubRepoUrl={studio.setGithubRepoUrl}
        onChangeLiveDemoUrl={studio.setLiveDemoUrl}
        onChangeExplanation={studio.setExplanation}
        onChangeScreenshotsDescription={studio.setScreenshotsDescription}
        onSubmit={studio.handleSubmit}
      />

      {studio.isSubmitting && (
        <section
          role="status"
          aria-busy="true"
          aria-label="Evaluating submission"
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4 animate-pulse"
        >
          <span className="sr-only">
            Running rubric evaluation on your submission...
          </span>
          <div className="flex items-center justify-between">
            <div className="h-7 w-48 rounded bg-slate-800" />
            <div className="h-8 w-24 rounded-full bg-slate-800" />
          </div>
          <div className="h-20 w-full rounded-xl bg-slate-800" />
          <div className="h-36 w-full rounded-xl bg-slate-800" />
        </section>
      )}

      {!studio.isSubmitting && studio.submitError && (
        <section
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-3"
        >
          <h3 className="text-base font-bold text-rose-200">
            Assessment could not be completed
          </h3>
          <p className="text-sm text-rose-300">{studio.submitError}</p>
          <button
            type="button"
            onClick={() => void studio.submitEvaluation()}
            className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
          >
            Retry
          </button>
        </section>
      )}

      {!studio.isSubmitting && !studio.submitError && studio.result && (
        <EvaluationResultView
          result={studio.result}
          onOpenReadiness={onOpenReadiness}
          onOpenPassport={onOpenPassport}
        />
      )}
    </div>
  );
}
