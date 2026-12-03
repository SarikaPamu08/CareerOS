import { useCallback, useEffect, useState, type FormEvent } from "react";
import type {
  ChallengeDefinition,
  ChallengesPayload,
  SubmissionResponseData,
} from "../types/challenge.ts";
import type { ReadinessReport } from "../types/readiness.ts";
import { fetchApiEnvelope } from "../utils/safeFetchJson.ts";
import { getSessionId } from "../utils/sessionId.ts";
import { validateChallengeSubmission } from "../utils/validateSubmission.ts";
import type { SubmissionFieldErrors } from "../components/ChallengeSubmissionForm.tsx";

/** Manages loading challenges, form validation, and submitting AI evaluations. */
export function useChallengeStudio(
  onSubmissionEvaluated?: (
    before: ReadinessReport | null,
    after: ReadinessReport | null
  ) => void
) {
  const [challenges, setChallenges] = useState<ChallengeDefinition[]>([]);
  const [demoNotice, setDemoNotice] = useState("");
  const [selectedId, setSelectedId] = useState("");
  const [isLoadingChallenges, setIsLoadingChallenges] = useState(true);
  const [challengesError, setChallengesError] = useState<string | null>(null);

  const [githubRepoUrl, setGithubRepoUrl] = useState("");
  const [liveDemoUrl, setLiveDemoUrl] = useState("");
  const [explanation, setExplanation] = useState("");
  const [screenshotsDescription, setScreenshotsDescription] = useState("");
  const [fieldErrors, setFieldErrors] = useState<SubmissionFieldErrors>({});

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [result, setResult] = useState<SubmissionResponseData | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const loadChallenges = useCallback(() => {
    return fetchApiEnvelope<ChallengesPayload>(
      "/api/challenges",
      undefined,
      "Failed to load proof challenges"
    );
  }, []);

  useEffect(() => {
    let cancelled = false;
    loadChallenges()
      .then((data) => {
        if (cancelled) return;
        setDemoNotice(data.demoNotice);
        setChallenges(data.challenges);
        setSelectedId((prev) => prev || data.challenges[0]?.id || "");
        setChallengesError(null);
      })
      .catch((error) => {
        if (cancelled) return;
        setChallengesError(
          error instanceof Error
            ? error.message
            : "Unable to load proof challenges."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingChallenges(false);
      });
    return () => {
      cancelled = true;
    };
  }, [loadChallenges, reloadTick]);

  function fetchChallenges() {
    setIsLoadingChallenges(true);
    setChallengesError(null);
    setReloadTick((t) => t + 1);
  }

  const activeChallenge =
    challenges.find((c) => c.id === selectedId) ?? challenges[0] ?? null;

  function validateForm(): boolean {
    const errors = validateChallengeSubmission({
      githubRepoUrl,
      liveDemoUrl,
      explanation,
      screenshotsDescription,
    });
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  }

  async function submitEvaluation() {
    if (!activeChallenge || !validateForm()) return;

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const data = await fetchApiEnvelope<SubmissionResponseData>(
        "/api/submissions",
        {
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
        },
        "Failed to evaluate submission"
      );

      setResult(data);
      onSubmissionEvaluated?.(
        data.readinessBefore ?? null,
        data.readinessAfter ?? null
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

  function selectChallenge(id: string) {
    setSelectedId(id);
    setResult(null);
    setSubmitError(null);
    setFieldErrors({});
  }

  return {
    challenges,
    demoNotice,
    activeChallenge,
    isLoadingChallenges,
    challengesError,
    githubRepoUrl,
    setGithubRepoUrl,
    liveDemoUrl,
    setLiveDemoUrl,
    explanation,
    setExplanation,
    screenshotsDescription,
    setScreenshotsDescription,
    fieldErrors,
    isSubmitting,
    submitError,
    result,
    fetchChallenges,
    submitEvaluation,
    handleSubmit,
    selectChallenge,
  };
}
