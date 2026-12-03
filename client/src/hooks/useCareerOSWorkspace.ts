import { useEffect, useState } from "react";
import * as careerApi from "../api/careerApi.ts";
import type {
  CareerRecommendation,
  HealthStatus,
  StudentProfile,
} from "../types/discovery.ts";
import type { ReadinessReport } from "../types/readiness.ts";
import type {
  MissingPrerequisitesResult,
  PersonalizedRoadmap,
  TaskStatus,
} from "../types/roadmap.ts";

export type WorkspaceTab =
  "discovery" | "studio" | "readiness" | "opportunities" | "plan";

// Central workspace state & API actions for Discovery, Roadmap, and Readiness deltas
export function useCareerOSWorkspace() {
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [healthError, setHealthError] = useState(false);

  const [inDemo, setInDemo] = useState(false);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>("discovery");
  const [refreshKey, setRefreshKey] = useState(0);
  const [readinessBefore, setReadinessBefore] =
    useState<ReadinessReport | null>(null);
  const [readinessAfter, setReadinessAfter] = useState<ReadinessReport | null>(
    null
  );

  const [student, setStudent] = useState<StudentProfile | null>(null);
  const [recommendations, setRecommendations] = useState<
    CareerRecommendation[]
  >([]);
  const [isLoadingDiscovery, setIsLoadingDiscovery] = useState(false);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [selectedCareer, setSelectedCareer] =
    useState<CareerRecommendation | null>(null);

  const [roadmap, setRoadmap] = useState<PersonalizedRoadmap | null>(null);
  const [isLoadingRoadmap, setIsLoadingRoadmap] = useState(false);
  const [roadmapError, setRoadmapError] = useState<string | null>(null);
  const [pendingTaskId, setPendingTaskId] = useState<string | null>(null);
  const [isUpdatingAvailability, setIsUpdatingAvailability] = useState(false);
  const [jumpTargetWeek, setJumpTargetWeek] = useState<number | null>(null);
  const [isStartingWeek5, setIsStartingWeek5] = useState(false);
  const [prereqDialogOpen, setPrereqDialogOpen] = useState(false);
  const [missingPrereqs, setMissingPrereqs] =
    useState<MissingPrerequisitesResult | null>(null);

  useEffect(() => {
    careerApi
      .fetchHealthStatus()
      .then((data) => setHealth(data))
      .catch(() => setHealthError(true));
  }, []);

  async function loadDemoDiscovery() {
    setInDemo(true);
    setIsLoadingDiscovery(true);
    setDiscoveryError(null);
    try {
      if (!student) {
        setStudent(await careerApi.fetchDemoStudent());
      }
      const data = await careerApi.postDiscovery("aarav");
      setStudent(data.student);
      setRecommendations(data.recommendations);
    } catch (error) {
      setDiscoveryError(
        error instanceof Error
          ? error.message
          : "Something went wrong while loading career discovery."
      );
    } finally {
      setIsLoadingDiscovery(false);
    }
  }

  async function handleChoosePath(career: CareerRecommendation) {
    setSelectedCareer(career);
    setRoadmapError(null);
    if (career.id !== "data-analyst") {
      setRoadmap(null);
      return;
    }

    setIsLoadingRoadmap(true);
    try {
      setRoadmap(await careerApi.postRoadmap(career.id));
      setJumpTargetWeek(null);
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setRoadmapError(
        error instanceof Error ? error.message : "Unable to load roadmap."
      );
    } finally {
      setIsLoadingRoadmap(false);
    }
  }

  async function checkOrStartWeek5(bypassPrerequisites = false) {
    setIsStartingWeek5(true);
    setRoadmapError(null);
    try {
      const data = await careerApi.postWeek5Start(bypassPrerequisites);
      setRoadmap(data.roadmap);
      setRefreshKey((k) => k + 1);

      if (!data.started && data.missingPrerequisites.hasMissing) {
        setMissingPrereqs(data.missingPrerequisites);
        setPrereqDialogOpen(true);
      } else {
        setPrereqDialogOpen(false);
        setMissingPrereqs(null);
      }
    } catch (error) {
      setRoadmapError(
        error instanceof Error
          ? error.message
          : "Unable to check Week 5 prerequisites."
      );
    } finally {
      setIsStartingWeek5(false);
    }
  }

  async function handleToggleTask(
    weekNumber: number,
    taskId: string,
    nextStatus: TaskStatus
  ) {
    if (
      weekNumber === 5 &&
      nextStatus === "done" &&
      roadmap &&
      !roadmap.week5ChallengeStarted
    ) {
      await checkOrStartWeek5(false);
      return;
    }

    setPendingTaskId(taskId);
    setRoadmapError(null);
    try {
      setRoadmap(await careerApi.patchRoadmapTask(taskId, nextStatus));
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setRoadmapError(
        error instanceof Error ? error.message : "Unable to update task."
      );
    } finally {
      setPendingTaskId(null);
    }
  }

  async function handleChangeAvailability(
    weeklyHours: number,
    currentWeek?: number
  ) {
    setIsUpdatingAvailability(true);
    setRoadmapError(null);
    try {
      setRoadmap(
        await careerApi.patchRoadmapAvailability(weeklyHours, currentWeek)
      );
      setRefreshKey((k) => k + 1);
    } catch (error) {
      setRoadmapError(
        error instanceof Error
          ? error.message
          : "Unable to update weekly availability."
      );
    } finally {
      setIsUpdatingAvailability(false);
    }
  }

  function handleJumpToWeek(weekNumber: number) {
    setJumpTargetWeek(null);
    requestAnimationFrame(() => setJumpTargetWeek(weekNumber));
  }

  function exitDemo() {
    setInDemo(false);
    setActiveTab("discovery");
    setSelectedCareer(null);
    setRoadmap(null);
    setRoadmapError(null);
    setPrereqDialogOpen(false);
  }

  return {
    health,
    healthError,
    inDemo,
    activeTab,
    setActiveTab,
    refreshKey,
    bumpRefresh: () => setRefreshKey((k) => k + 1),
    readinessBefore,
    readinessAfter,
    setReadinessDelta: (
      before: ReadinessReport | null,
      after: ReadinessReport | null
    ) => {
      setReadinessBefore(before);
      setReadinessAfter(after);
      setRefreshKey((k) => k + 1);
    },
    student,
    recommendations,
    isLoadingDiscovery,
    discoveryError,
    selectedCareer,
    roadmap,
    isLoadingRoadmap,
    roadmapError,
    pendingTaskId,
    isUpdatingAvailability,
    jumpTargetWeek,
    isStartingWeek5,
    prereqDialogOpen,
    setPrereqDialogOpen,
    missingPrereqs,
    loadDemoDiscovery,
    handleChoosePath,
    checkOrStartWeek5,
    handleToggleTask,
    handleChangeAvailability,
    handleJumpToWeek,
    exitDemo,
  };
}
