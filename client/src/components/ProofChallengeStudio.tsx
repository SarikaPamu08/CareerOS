import { useEffect, useState, type FormEvent } from "react";
import type {
  ChallengeDefinition,
  ChallengesPayload,
  ProofSkillStatus,
  SubmissionResponseData,
} from "../types/challenge.ts";
import type { ApiEnvelope } from "../types/roadmap.ts";
import type { ReadinessReport } from "../types/readiness.ts";
import { escapeAiText } from "../utils/escapeAiText.ts";
import { readJsonSafely } from "../utils/safeFetchJson.ts";

// Get or create a stable per-tab session ID for rate limiting POST /api/submissions
function getSessionId(): string {
  const key = "careeros_demo_session_id";
  const existing = window.sessionStorage.getItem(key);
  if (existing) return existing;
  const created =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `sess-${Date.now()}`;
  window.sessionStorage.setItem(key, created);
  return created;
}

function isClientHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function getSkillStatusBadge(status: ProofSkillStatus): {
  label: string;
  className: string;
} {
  if (status === "evidence-verified") {
    return {
      label: "★ Evidence-verified",
      className: "border-emerald-500/40 bg-emerald-500/15 text-emerald-200",
    };
  }
  if (status === "artifact-backed") {
    return {
      label: "✓ Artifact-backed",
      className: "border-indigo-500/40 bg-indigo-500/15 text-indigo-200",
    };
  }
  return {
    label: "⚑ Claimed",
    className: "border-amber-500/40 bg-amber-500/15 text-amber-200",
  };
}

interface ProofChallengeStudioProps {
  onSubmissionEvaluated?: (
    before: ReadinessReport | null,
    after: ReadinessReport | null
  ) => void;
  onOpenReadiness?: () => void;
  onOpenPassport?: (slug: string) => void;
}

export function ProofChallengeStudio({
  onSubmissionEvaluated,
  onOpenReadiness,
  onOpenPassport,
}: ProofChallengeStudioProps = {}) {
  const [challenges, setChallenges] = useState<ChallengeDefinition[]>([]);
  const [demoNotice, setDemoNotice] = useState<string>("");
  const [selectedId, setSelectedId] = useState<string>("");
  const [isLoadingChallenges, setIsLoadingChallenges] = useState(true);
  const [challengesError, setChallengesError] = useState<string | null>(null);

  // Submission form fields and inline validation errors
  const [githubRepoUrl, setGithubRepoUrl] = useState("");
  const [liveDemoUrl, setLiveDemoUrl] = useState("");
  const [explanation, setExplanation] = useState("");
  const [screenshotsDescription, setScreenshotsDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<{
    githubRepoUrl?: string;
    liveDemoUrl?: string;
    explanation?: string;
    screenshotsDescription?: string;
  }>({});

  // Evaluation loading, error, and result state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmissionResponseData | null>(null);

  async function fetchChallenges() {
    setIsLoadingChallenges(true);
    setChallengesError(null);
    try {
      const res = await fetch("/api/challenges");
      const payload = await readJsonSafely<ApiEnvelope<ChallengesPayload>>(res);
      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(payload.error || "Failed to load proof challenges.");
      }
      setDemoNotice(payload.data.demoNotice);
      setChallenges(payload.data.challenges);
      if (payload.data.challenges.length > 0 && !selectedId) {
        setSelectedId(payload.data.challenges[0].id);
      }
    } catch (error) {
      setChallengesError(
        error instanceof Error
          ? error.message
          : "Unable to load proof challenges."
      );
    } finally {
      setIsLoadingChallenges(false);
    }
  }

  useEffect(() => {
    void fetchChallenges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const activeChallenge =
    challenges.find((c) => c.id === selectedId) ?? challenges[0] ?? null;

  function validateForm(): boolean {
    const errors: typeof fieldErrors = {};

    if (!githubRepoUrl.trim()) {
      errors.githubRepoUrl = "GitHub repository URL is required.";
    } else if (!isClientHttpUrl(githubRepoUrl)) {
      errors.githubRepoUrl =
        "Enter a valid URL starting with http:// or https://.";
    }

    if (liveDemoUrl.trim() && !isClientHttpUrl(liveDemoUrl)) {
      errors.liveDemoUrl =
        "Live demo URL must start with http:// or https://.";
    }

    const trimmedExplanation = explanation.trim();
    if (trimmedExplanation.length < 100) {
      errors.explanation = `Please write at least 100 characters (currently ${trimmedExplanation.length}).`;
    } else if (trimmedExplanation.length > 5000) {
      errors.explanation = "Explanation must be 5000 characters or fewer.";
    }

    if (screenshotsDescription.trim().length > 2000) {
      errors.screenshotsDescription =
        "Screenshots description must be 2000 characters or fewer.";
    }

    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function submitEvaluation() {
    if (!activeChallenge) return;
    if (!validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);

    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-session-id": getSessionId(),
        },
        body: JSON.stringify({
          challengeId: activeChallenge.id,
          githubRepoUrl: githubRepoUrl.trim(),
          liveDemoUrl: liveDemoUrl.trim() || undefined,
          explanation: explanation.trim(),
          screenshotsDescription: screenshotsDescription.trim() || undefined,
        }),
      });

      const payload =
        await readJsonSafely<ApiEnvelope<SubmissionResponseData>>(res);

      if (!res.ok || !payload.ok || !payload.data) {
        throw new Error(
          payload.error || "Failed to evaluate submission. Please retry."
        );
      }

      setResult(payload.data);
      onSubmissionEvaluated?.(
        payload.data.readinessBefore ?? null,
        payload.data.readinessAfter ?? null
      );
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : "Something went wrong while assessing your submission."
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void submitEvaluation();
  }

  if (isLoadingChallenges) {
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

  if (challengesError) {
    return (
      <div
        role="alert"
        className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-4"
      >
        <h2 className="text-lg font-bold text-rose-200">
          Could not load Proof Challenges
        </h2>
        <p className="text-sm text-rose-300">{challengesError}</p>
        <button
          type="button"
          onClick={() => void fetchChallenges()}
          className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!activeChallenge) {
    return null;
  }

  return (
    <div className="space-y-8">
      {/* Challenge picker */}
      <section
        aria-labelledby="studio-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 space-y-4"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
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
            {demoNotice && (
              <p className="mt-1 text-xs text-slate-400">{demoNotice}</p>
            )}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Data Analyst Proof Challenges"
          className="flex flex-wrap gap-2"
        >
          {challenges.map((challenge) => {
            const isSelected = challenge.id === activeChallenge.id;
            return (
              <button
                key={challenge.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => {
                  setSelectedId(challenge.id);
                  setResult(null);
                  setSubmitError(null);
                  setFieldErrors({});
                }}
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

      {/* Challenge Brief + Visible Rubric */}
      <article
        aria-labelledby="active-challenge-title"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-6"
      >
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2 text-xs font-medium">
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200">
                Difficulty: {activeChallenge.difficulty}
              </span>
              <span className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-slate-200">
                Est. duration: {activeChallenge.estimatedDuration}
              </span>
            </div>
            <h3
              id="active-challenge-title"
              className="text-2xl font-bold text-white"
            >
              {activeChallenge.title}
            </h3>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Required Skills
            </p>
            <ul className="mt-1.5 flex flex-wrap gap-1.5">
              {activeChallenge.requiredSkills.map((skill) => (
                <li
                  key={skill}
                  className="rounded-md border border-indigo-500/40 bg-indigo-500/10 px-2.5 py-1 text-xs font-medium text-indigo-200"
                >
                  {skill}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Problem statement & dataset suggestion */}
        <div className="grid gap-6 md:grid-cols-2">
          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Problem Statement
            </h4>
            <p className="text-sm leading-relaxed text-slate-200">
              {activeChallenge.problemStatement}
            </p>
          </section>

          <section className="rounded-xl border border-slate-800 bg-slate-950/60 p-4 space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
              Dataset Suggestion (Type Only — No External Links)
            </h4>
            <p className="text-sm leading-relaxed text-slate-200">
              {activeChallenge.datasetSuggestion}
            </p>
          </section>
        </div>

        {/* Deliverables, Checklist, Evidence Types */}
        <div className="grid gap-6 md:grid-cols-3">
          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Deliverables
            </h4>
            <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
              {activeChallenge.deliverables.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Submission Checklist
            </h4>
            <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
              {activeChallenge.submissionChecklist.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>

          <section className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Evidence Types Accepted
            </h4>
            <ul className="list-disc space-y-1.5 pl-4 text-sm text-slate-300">
              {activeChallenge.evidenceTypesAccepted.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </section>
        </div>

        {/* Strong vs Weak Evidence Examples */}
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
              ✓ Strong Evidence Example
            </h4>
            <p className="text-xs leading-relaxed text-slate-200">
              {activeChallenge.strongEvidenceExample}
            </p>
          </div>
          <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-4 space-y-1.5">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-rose-300">
              ⚠ Weak Evidence Example
            </h4>
            <p className="text-xs leading-relaxed text-slate-200">
              {activeChallenge.weakEvidenceExample}
            </p>
          </div>
        </div>

        {/* Visible Scoring Rubric Table */}
        <section aria-labelledby="visible-rubric-heading" className="space-y-3">
          <div className="flex items-center justify-between">
            <h4
              id="visible-rubric-heading"
              className="text-sm font-bold uppercase tracking-wide text-white"
            >
              Grading Rubric (Total: 100 Marks)
            </h4>
          </div>
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="min-w-full divide-y divide-slate-800 text-left text-xs">
              <thead className="bg-slate-950 text-slate-300">
                <tr>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Criterion
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Weight
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    0 Marks
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Half Marks
                  </th>
                  <th scope="col" className="px-4 py-3 font-semibold">
                    Full Marks
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800 bg-slate-900/50 text-slate-200">
                {activeChallenge.rubric.map((row) => (
                  <tr key={row.name}>
                    <th
                      scope="row"
                      className="px-4 py-3 font-semibold text-white align-top"
                    >
                      {row.name}
                    </th>
                    <td className="px-4 py-3 font-bold text-indigo-300 align-top">
                      {row.weight}
                    </td>
                    <td className="px-4 py-3 text-slate-300 align-top">
                      {row.zeroMarks}
                    </td>
                    <td className="px-4 py-3 text-slate-300 align-top">
                      {row.halfMarks}
                    </td>
                    <td className="px-4 py-3 text-slate-200 align-top">
                      {row.fullMarks}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </article>

      {/* Evidence Submission Form */}
      <section
        aria-labelledby="submission-form-heading"
        className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-5"
      >
        <div>
          <h3
            id="submission-form-heading"
            className="text-xl font-bold text-white"
          >
            Submit Your Evidence
          </h3>
          <p className="mt-1 text-sm text-slate-300">
            The AI reviewer evaluates only what you write and link here (it does
            not open external URLs). Rate limit: 5 submissions per minute.
          </p>
        </div>

        <form onSubmit={handleSubmit} noValidate className="space-y-5">
          <div>
            <label
              htmlFor="github-repo-url"
              className="block text-sm font-medium text-slate-200"
            >
              GitHub repository URL <span className="text-rose-400">*</span>
            </label>
            <input
              id="github-repo-url"
              type="url"
              required
              placeholder="https://github.com/username/data-cleaning-project"
              value={githubRepoUrl}
              onChange={(e) => setGithubRepoUrl(e.target.value)}
              aria-invalid={Boolean(fieldErrors.githubRepoUrl)}
              aria-describedby={
                fieldErrors.githubRepoUrl ? "github-repo-url-error" : undefined
              }
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            />
            {fieldErrors.githubRepoUrl && (
              <p
                id="github-repo-url-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-300"
              >
                {fieldErrors.githubRepoUrl}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="live-demo-url"
              className="block text-sm font-medium text-slate-200"
            >
              Live demo URL (optional)
            </label>
            <input
              id="live-demo-url"
              type="url"
              placeholder="https://lookerstudio.google.com/..."
              value={liveDemoUrl}
              onChange={(e) => setLiveDemoUrl(e.target.value)}
              aria-invalid={Boolean(fieldErrors.liveDemoUrl)}
              aria-describedby={
                fieldErrors.liveDemoUrl ? "live-demo-url-error" : undefined
              }
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            />
            {fieldErrors.liveDemoUrl && (
              <p
                id="live-demo-url-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-300"
              >
                {fieldErrors.liveDemoUrl}
              </p>
            )}
          </div>

          <div>
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="submission-explanation"
                className="block text-sm font-medium text-slate-200"
              >
                Text explanation <span className="text-rose-400">*</span>
              </label>
              <span className="text-xs text-slate-400">
                {explanation.trim().length} / 100 min characters
              </span>
            </div>
            <textarea
              id="submission-explanation"
              rows={5}
              required
              placeholder="Explain the dataset you chose, cleaning steps or SQL queries used, before/after checks, and your main findings..."
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              aria-invalid={Boolean(fieldErrors.explanation)}
              aria-describedby={
                fieldErrors.explanation ? "explanation-error" : undefined
              }
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            />
            {fieldErrors.explanation && (
              <p
                id="explanation-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-300"
              >
                {fieldErrors.explanation}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="screenshots-description"
              className="block text-sm font-medium text-slate-200"
            >
              Screenshots description (optional)
            </label>
            <textarea
              id="screenshots-description"
              rows={3}
              placeholder="Describe what your charts, pivot tables, or query output tables show..."
              value={screenshotsDescription}
              onChange={(e) => setScreenshotsDescription(e.target.value)}
              aria-invalid={Boolean(fieldErrors.screenshotsDescription)}
              aria-describedby={
                fieldErrors.screenshotsDescription
                  ? "screenshots-error"
                  : undefined
              }
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900"
            />
            {fieldErrors.screenshotsDescription && (
              <p
                id="screenshots-error"
                role="alert"
                className="mt-1.5 text-xs font-medium text-rose-300"
              >
                {fieldErrors.screenshotsDescription}
              </p>
            )}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-lg bg-indigo-500 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
          >
            {isSubmitting
              ? "Assessing evidence..."
              : "Submit evidence for AI assessment"}
          </button>
        </form>
      </section>

      {/* Evaluation Loading Skeleton */}
      {isSubmitting && (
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

      {/* Evaluation Error State with Retry */}
      {!isSubmitting && submitError && (
        <section
          role="alert"
          className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 space-y-3"
        >
          <h3 className="text-base font-bold text-rose-200">
            Assessment could not be completed
          </h3>
          <p className="text-sm text-rose-300">{submitError}</p>
          <button
            type="button"
            onClick={() => void submitEvaluation()}
            className="rounded-lg bg-rose-500 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950 transition cursor-pointer"
          >
            Retry
          </button>
        </section>
      )}

      {/* Evaluation Result View */}
      {!isSubmitting && !submitError && result && (
        <section
          aria-labelledby="evaluation-result-heading"
          className="rounded-2xl border border-slate-800 bg-slate-900/80 p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-full border px-3 py-0.5 text-xs font-semibold ${
                    result.evaluation.assessmentSource === "gemini"
                      ? "border-indigo-500/40 bg-indigo-500/15 text-indigo-200"
                      : "border-amber-500/40 bg-amber-500/15 text-amber-200"
                  }`}
                >
                  {result.evaluation.assessmentLabel}
                </span>
                <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-0.5 text-xs font-medium text-slate-200 capitalize">
                  Confidence: {result.evaluation.confidence}
                </span>
                {result.evaluation.cached && (
                  <span className="rounded-full border border-slate-700 bg-slate-800 px-3 py-0.5 text-xs text-slate-300">
                    Cached result
                  </span>
                )}
              </div>

              <h3
                id="evaluation-result-heading"
                className="text-2xl font-bold text-white"
              >
                Assessment Result: {result.challengeTitle}
              </h3>
              <p className="text-sm leading-relaxed text-slate-200">
                {escapeAiText(result.evaluation.summary)}
              </p>
            </div>

            <div className="rounded-2xl border border-indigo-500/40 bg-indigo-500/15 px-5 py-3 text-center">
              <p className="text-xs font-medium uppercase tracking-wide text-indigo-200">
                Overall Score
              </p>
              <p className="text-3xl font-extrabold text-white">
                {result.evaluation.overallScore}
                <span className="text-base font-normal text-slate-300">
                  /100
                </span>
              </p>
            </div>
          </div>

          {/* Step 5: Readiness Before / After & Public Career Passport link */}
          {result.readinessBefore && result.readinessAfter && (
            <div
              role="status"
              className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1 max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
                  Readiness Updated (Before → After)
                </p>
                <p className="text-sm text-slate-100">
                  <strong>{result.readinessBefore.totalScore}%</strong> →{" "}
                  <strong>{result.readinessAfter.totalScore}%</strong> (
                  {result.readinessAfter.totalScore -
                    result.readinessBefore.totalScore >=
                  0
                    ? `+${result.readinessAfter.totalScore - result.readinessBefore.totalScore}`
                    : result.readinessAfter.totalScore -
                      result.readinessBefore.totalScore}
                  % change) — {result.readinessAfter.explanation}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {onOpenReadiness && (
                  <button
                    type="button"
                    onClick={onOpenReadiness}
                    className="rounded-lg border border-emerald-400/50 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition cursor-pointer"
                  >
                    View Readiness Radar
                  </button>
                )}
                <a
                  href={result.passportPath ?? "/career-passport/aarav"}
                  onClick={(e) => {
                    if (onOpenPassport) {
                      e.preventDefault();
                      onOpenPassport("aarav");
                    }
                  }}
                  className="rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-300 transition"
                >
                  Open Career Passport →
                </a>
              </div>
            </div>
          )}

          {/* Updated Skill Statuses */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Updated Skill Statuses
            </h4>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {result.skillStatuses.map((item) => {
                const badge = getSkillStatusBadge(item.status);
                return (
                  <li
                    key={item.skill}
                    className="rounded-xl border border-slate-800 bg-slate-950/60 p-3 space-y-1.5"
                  >
                    <p className="text-sm font-semibold text-white">
                      {item.skill}
                    </p>
                    <span
                      className={`inline-block rounded border px-2 py-0.5 text-xs font-semibold ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                    <p className="text-xs text-slate-400">{item.reason}</p>
                  </li>
                );
              })}
            </ul>
          </div>

          {/* Rubric Score Breakdown Table */}
          <div className="space-y-2">
            <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-400">
              Rubric Breakdown
            </h4>
            <div className="overflow-x-auto rounded-xl border border-slate-800">
              <table className="min-w-full divide-y divide-slate-800 text-left text-sm">
                <thead className="bg-slate-950 text-xs text-slate-300">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Criterion
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Score
                    </th>
                    <th scope="col" className="px-4 py-3 font-semibold">
                      Assessment Note
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800 bg-slate-900/40">
                  {result.evaluation.rubricScores.map((row) => (
                    <tr key={row.criterion}>
                      <th
                        scope="row"
                        className="px-4 py-3 font-medium text-white align-top"
                      >
                        {row.criterion}
                      </th>
                      <td className="px-4 py-3 font-bold text-indigo-300 align-top whitespace-nowrap">
                        {row.score} / {row.maxScore}
                      </td>
                      <td className="px-4 py-3 text-slate-300 align-top">
                        {escapeAiText(row.reason)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Strengths, Gaps, Next Actions */}
          <div className="grid gap-4 md:grid-cols-3">
            <section className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-emerald-300">
                ✓ Strengths
              </h4>
              <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                {result.evaluation.strengths.map((item, idx) => (
                  <li key={idx}>{escapeAiText(item)}</li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-amber-300">
                ⚠ Gaps
              </h4>
              <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                {result.evaluation.gaps.map((item, idx) => (
                  <li key={idx}>{escapeAiText(item)}</li>
                ))}
              </ul>
            </section>

            <section className="rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 space-y-2">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
                → Next Actions
              </h4>
              <ul className="list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-slate-200">
                {result.evaluation.improvementActions.map((item, idx) => (
                  <li key={idx}>{escapeAiText(item)}</li>
                ))}
              </ul>
            </section>
          </div>

          {/* Future Mentor Review Disabled Action */}
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-800 pt-5">
            <div className="space-y-0.5">
              <p className="text-xs font-semibold text-slate-300">
                Want human verification?
              </p>
              <p className="text-xs text-slate-400">
                Mentor review is a future workflow where an industry mentor
                inspects your repository and signs off on verified proof.
              </p>
            </div>
            <button
              type="button"
              disabled
              aria-disabled="true"
              title="Future workflow: mentor review will be added in a later milestone"
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-400 cursor-not-allowed opacity-75"
            >
              Mentor review (coming later)
            </button>
          </div>
        </section>
      )}
    </div>
  );
}

