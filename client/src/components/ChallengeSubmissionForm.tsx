import type { FormEvent } from "react";

export interface SubmissionFieldErrors {
  githubRepoUrl?: string;
  liveDemoUrl?: string;
  explanation?: string;
  screenshotsDescription?: string;
}

interface ChallengeSubmissionFormProps {
  githubRepoUrl: string;
  liveDemoUrl: string;
  explanation: string;
  screenshotsDescription: string;
  fieldErrors: SubmissionFieldErrors;
  isSubmitting: boolean;
  onChangeGithubRepoUrl: (value: string) => void;
  onChangeLiveDemoUrl: (value: string) => void;
  onChangeExplanation: (value: string) => void;
  onChangeScreenshotsDescription: (value: string) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

export function ChallengeSubmissionForm({
  githubRepoUrl,
  liveDemoUrl,
  explanation,
  screenshotsDescription,
  fieldErrors,
  isSubmitting,
  onChangeGithubRepoUrl,
  onChangeLiveDemoUrl,
  onChangeExplanation,
  onChangeScreenshotsDescription,
  onSubmit,
}: ChallengeSubmissionFormProps) {
  return (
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

      <form onSubmit={onSubmit} noValidate className="space-y-5">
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
            onChange={(e) => onChangeGithubRepoUrl(e.target.value)}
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
            onChange={(e) => onChangeLiveDemoUrl(e.target.value)}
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
            onChange={(e) => onChangeExplanation(e.target.value)}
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
            onChange={(e) => onChangeScreenshotsDescription(e.target.value)}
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
  );
}
