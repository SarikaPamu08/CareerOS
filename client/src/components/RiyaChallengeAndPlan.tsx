import { useState, type FormEvent } from "react";
import type {
  ChallengeDefinition,
  EvaluationResult,
  OpportunityMatchResult,
  SkillStatusOutcome,
  SubmissionPayload,
  WeeklyActionStatus,
  WeeklyPlan,
} from "../../../shared/types.ts";
import { validateChallengeSubmission } from "../utils/validateSubmission.ts";
import { ChallengeBrief } from "./ChallengeBrief.tsx";
import {
  ChallengeSubmissionForm,
  type SubmissionFieldErrors,
} from "./ChallengeSubmissionForm.tsx";
import { EvaluationResultView } from "./EvaluationResultView.tsx";
import { OpportunityCard } from "./OpportunityCard.tsx";
import { WeeklyActionCard } from "./WeeklyActionCard.tsx";

interface RiyaChallengeAndPlanProps {
  challenge: ChallengeDefinition;
  opportunity: OpportunityMatchResult;
  weeklyPlan: WeeklyPlan;
  lastEvaluation?: {
    evaluation: EvaluationResult;
    skillStatuses: SkillStatusOutcome[];
  } | null;
  isSubmittingChallenge: boolean;
  busyActionId: string | null;
  onSubmitChallenge: (payload: SubmissionPayload) => void;
  onUpdatePlanAction: (actionId: string, status: WeeklyActionStatus) => void;
}

/** Combines Riya's single beginner challenge, single beginner opportunity, and weekly exploration plan. */
export function RiyaChallengeAndPlan({
  challenge,
  opportunity,
  weeklyPlan,
  lastEvaluation,
  isSubmittingChallenge,
  busyActionId,
  onSubmitChallenge,
  onUpdatePlanAction,
}: RiyaChallengeAndPlanProps) {
  const [githubRepoUrl, setGithubRepoUrl] = useState("");
  const [liveDemoUrl, setLiveDemoUrl] = useState("");
  const [explanation, setExplanation] = useState("");
  const [screenshotsDescription, setScreenshotsDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SubmissionFieldErrors>({});

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const errors = validateChallengeSubmission({
      githubRepoUrl,
      liveDemoUrl,
      explanation,
      screenshotsDescription,
    });
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    onSubmitChallenge({
      challengeId: challenge.id,
      githubRepoUrl: githubRepoUrl.trim(),
      liveDemoUrl: liveDemoUrl.trim() || undefined,
      explanation: explanation.trim(),
      screenshotsDescription: screenshotsDescription.trim() || undefined,
    });
  }

  return (
    <div className="space-y-8">
      <ChallengeBrief challenge={challenge} />

      <ChallengeSubmissionForm
        githubRepoUrl={githubRepoUrl}
        liveDemoUrl={liveDemoUrl}
        explanation={explanation}
        screenshotsDescription={screenshotsDescription}
        fieldErrors={fieldErrors}
        isSubmitting={isSubmittingChallenge}
        onChangeGithubRepoUrl={setGithubRepoUrl}
        onChangeLiveDemoUrl={setLiveDemoUrl}
        onChangeExplanation={setExplanation}
        onChangeScreenshotsDescription={setScreenshotsDescription}
        onSubmit={handleSubmit}
      />

      {lastEvaluation && (
        <EvaluationResultView
          result={{
            submissionId: "riya-latest",
            submittedAt: new Date().toISOString(),
            challengeId: challenge.id,
            challengeTitle: challenge.title,
            submission: {
              challengeId: challenge.id,
              githubRepoUrl: githubRepoUrl || "https://example.com",
              explanation,
            },
            evaluation: lastEvaluation.evaluation,
            skillStatuses: lastEvaluation.skillStatuses,
          }}
        />
      )}

      {/* 1 Seeded Beginner Opportunity + Prioritized Weekly Plan */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-xl font-bold text-white">
            Beginner Exploration Opportunity (Demo)
          </h2>
          <OpportunityCard opp={opportunity} />
        </div>

        <section
          aria-labelledby="riya-plan-heading"
          className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
        >
          <div className="border-b border-slate-800 pb-3">
            <span className="inline-block rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-medium text-emerald-300">
              REVERSIBLE WEEKLY PLAN
            </span>
            <h2
              id="riya-plan-heading"
              className="mt-2 text-xl font-bold text-white"
            >
              This Week&apos;s Exploration Actions
            </h2>
            <p className="mt-1 text-xs text-slate-300">
              Biggest exploration gap:{" "}
              <strong>
                {weeklyPlan.topReadinessGap.label} (
                {weeklyPlan.topReadinessGap.value}%)
              </strong>
            </p>
          </div>

          <ol className="space-y-3">
            {weeklyPlan.actions.map((action) => (
              <WeeklyActionCard
                key={action.id}
                action={action}
                busy={busyActionId === action.id}
                onUpdateStatus={onUpdatePlanAction}
              />
            ))}
          </ol>
        </section>
      </div>
    </div>
  );
}

