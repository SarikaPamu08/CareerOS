import { useEffect, useRef } from "react";
import type { MissingPrerequisitesResult } from "../types/roadmap.ts";

interface PrerequisiteDialogProps {
  isOpen: boolean;
  missing: MissingPrerequisitesResult | null;
  isSubmitting: boolean;
  onGoToTasks: (firstMissingWeekNumber: number) => void;
  onContinueAnyway: () => void;
  onClose: () => void;
}

// Accessible modal dialog that traps keyboard focus and closes on Escape
export function PrerequisiteDialog({
  isOpen,
  missing,
  isSubmitting,
  onGoToTasks,
  onContinueAnyway,
  onClose,
}: PrerequisiteDialogProps) {
  const dialogRef = useRef<HTMLDivElement>(null);
  const goToTasksBtnRef = useRef<HTMLButtonElement>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;

    // Remember which element opened the dialog so we can restore focus on close
    previouslyFocusedRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;

    // Move focus into the dialog
    goToTasksBtnRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }

      // Trap Tab and Shift+Tab within the dialog's focusable elements
      if (event.key === "Tab" && dialogRef.current) {
        const focusables = Array.from(
          dialogRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusables.length === 0) return;

        const first = focusables[0];
        const last = focusables[focusables.length - 1];

        if (event.shiftKey) {
          if (
            document.activeElement === first ||
            !dialogRef.current.contains(document.activeElement)
          ) {
            event.preventDefault();
            last.focus();
          }
        } else if (
          document.activeElement === last ||
          !dialogRef.current.contains(document.activeElement)
        ) {
          event.preventDefault();
          first.focus();
        }
      }
    }

    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen, onClose]);

  if (!isOpen || !missing || !missing.hasMissing) {
    return null;
  }

  const firstMissingWeek = missing.missingBySkill[0]?.weekNumber ?? 1;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-xs"
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="prereq-dialog-title"
        aria-describedby="prereq-dialog-desc"
        className="w-full max-w-2xl max-h-[85vh] overflow-y-auto rounded-2xl border border-slate-700 bg-slate-900 p-6 shadow-2xl space-y-5"
      >
        <div className="space-y-2">
          <span className="inline-block rounded-full border border-amber-500/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-200">
            ⚠ Open Prerequisite Tasks
          </span>
          <h2
            id="prereq-dialog-title"
            className="text-xl font-bold text-white"
          >
            Week 5 Proof Challenge builds on earlier skills
          </h2>
          <p id="prereq-dialog-desc" className="text-sm text-slate-300">
            You still have{" "}
            <strong>{missing.missingTaskIds.length} open task(s)</strong>{" "}
            across Weeks 1–4. Completing them first builds real proof, or if you
            already know these skills you can continue (they will be marked as{" "}
            <strong>claimed</strong>, not artifact-backed, until evidence
            exists).
          </p>
        </div>

        {/* List of open prerequisite tasks grouped by week and skill */}
        <ul className="space-y-3" aria-label="Open prerequisite tasks">
          {missing.missingBySkill.map((group) => (
            <li
              key={`${group.weekNumber}-${group.skill}`}
              className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold text-white">
                  Week {group.weekNumber}: {group.skill}
                </span>
                <span className="text-xs text-amber-300">
                  {group.openTasks.length} open task(s)
                </span>
              </div>
              <p className="text-xs text-slate-400">{group.reason}</p>
              <ul className="list-disc space-y-1 pl-4 text-xs text-slate-200">
                {group.openTasks.map((task) => (
                  <li key={task.id}>
                    {task.title}{" "}
                    <span className="text-slate-400">
                      ({task.estimatedHours} hrs)
                    </span>
                  </li>
                ))}
              </ul>
            </li>
          ))}
        </ul>

        <div className="flex flex-wrap items-center justify-end gap-3 border-t border-slate-800 pt-4">
          <button
            ref={goToTasksBtnRef}
            type="button"
            disabled={isSubmitting}
            onClick={() => onGoToTasks(firstMissingWeek)}
            className="rounded-lg bg-indigo-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
          >
            Go to those tasks
          </button>

          <button
            type="button"
            disabled={isSubmitting}
            onClick={onContinueAnyway}
            className="rounded-lg border border-slate-600 bg-slate-800 px-4 py-2.5 text-sm font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-900 transition cursor-pointer"
          >
            {isSubmitting
              ? "Continuing..."
              : "I already know this, continue anyway"}
          </button>
        </div>
      </div>
    </div>
  );
}

