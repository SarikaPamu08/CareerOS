import { useEffect, useState } from "react";
import type { PersonalizedRoadmap, TaskStatus } from "../types/roadmap.ts";
import { RoadmapControls } from "./RoadmapControls.tsx";
import { RoadmapWeekCard } from "./RoadmapWeekCard.tsx";

interface RoadmapTimelineProps {
  roadmap: PersonalizedRoadmap;
  pendingTaskId: string | null;
  isUpdatingAvailability: boolean;
  isStartingWeek5: boolean;
  errorMessage: string | null;
  jumpTargetWeek: number | null;
  onJumpToWeek: (weekNumber: number) => void;
  onToggleTask: (
    weekNumber: number,
    taskId: string,
    nextStatus: TaskStatus
  ) => void;
  onChangeAvailability: (weeklyHours: number, currentWeek?: number) => void;
  onStartWeek5Challenge: () => void;
  onOpenChallengeStudio: () => void;
}

export function RoadmapTimeline({
  roadmap,
  pendingTaskId,
  isUpdatingAvailability,
  isStartingWeek5,
  errorMessage,
  jumpTargetWeek,
  onJumpToWeek,
  onToggleTask,
  onChangeAvailability,
  onStartWeek5Challenge,
  onOpenChallengeStudio,
}: RoadmapTimelineProps) {
  const [selectedJumpWeek, setSelectedJumpWeek] = useState(
    String(roadmap.currentWeek)
  );
  const activeJumpWeek =
    jumpTargetWeek !== null ? String(jumpTargetWeek) : selectedJumpWeek;

  useEffect(() => {
    if (!jumpTargetWeek) return;
    const el = document.getElementById(
      `roadmap-week-heading-${jumpTargetWeek}`
    );
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
      el.focus({ preventScroll: true });
    }
  }, [jumpTargetWeek]);

  return (
    <section
      id="personalized-roadmap-section"
      aria-labelledby="roadmap-heading"
      className="rounded-2xl border border-slate-800 bg-slate-900/70 p-6 sm:p-8 space-y-6"
    >
      <RoadmapControls
        roadmap={roadmap}
        isUpdatingAvailability={isUpdatingAvailability}
        errorMessage={errorMessage}
        selectedJumpWeek={activeJumpWeek}
        onSelectJumpWeek={setSelectedJumpWeek}
        onJumpToWeek={onJumpToWeek}
        onChangeAvailability={onChangeAvailability}
      />

      <ol aria-label="8-week roadmap timeline" className="space-y-6">
        {roadmap.weeks.map((week) => (
          <RoadmapWeekCard
            key={week.weekNumber}
            week={week}
            currentWeek={roadmap.currentWeek}
            week5ChallengeStarted={roadmap.week5ChallengeStarted}
            claimedSkills={roadmap.claimedSkills}
            pendingTaskId={pendingTaskId}
            isStartingWeek5={isStartingWeek5}
            onToggleTask={onToggleTask}
            onStartWeek5Challenge={onStartWeek5Challenge}
            onOpenChallengeStudio={onOpenChallengeStudio}
          />
        ))}
      </ol>
    </section>
  );
}
