import type { SubmissionFieldErrors } from "../components/ChallengeSubmissionForm.tsx";

export function isClientHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/** Shared client-side form validator for both Aarav and Riya Proof Challenges. */
export function validateChallengeSubmission(input: {
  githubRepoUrl: string;
  liveDemoUrl: string;
  explanation: string;
  screenshotsDescription: string;
}): SubmissionFieldErrors {
  const errors: SubmissionFieldErrors = {};

  if (!input.githubRepoUrl.trim()) {
    errors.githubRepoUrl = "GitHub repository URL is required.";
  } else if (!isClientHttpUrl(input.githubRepoUrl)) {
    errors.githubRepoUrl =
      "Enter a valid URL starting with http:// or https://.";
  }

  if (input.liveDemoUrl.trim() && !isClientHttpUrl(input.liveDemoUrl)) {
    errors.liveDemoUrl = "Live demo URL must start with http:// or https://.";
  }

  const trimmedExplanation = input.explanation.trim();
  if (trimmedExplanation.length < 100) {
    errors.explanation = `Please write at least 100 characters (currently ${trimmedExplanation.length}).`;
  } else if (trimmedExplanation.length > 5000) {
    errors.explanation = "Explanation must be 5000 characters or fewer.";
  }

  if (input.screenshotsDescription.trim().length > 2000) {
    errors.screenshotsDescription =
      "Screenshots description must be 2000 characters or fewer.";
  }

  return errors;
}

