import type {
  DiscoveryResponse,
  HealthStatus,
  StudentProfile,
} from "../types/discovery.ts";
import type {
  PersonalizedRoadmap,
  StartWeek5Response,
  TaskStatus,
} from "../types/roadmap.ts";
import { fetchApiEnvelope } from "../utils/safeFetchJson.ts";

function jsonPostInit(body: unknown): RequestInit {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

function jsonPatchInit(body: unknown): RequestInit {
  return {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  };
}

export function fetchHealthStatus() {
  return fetchApiEnvelope<HealthStatus>(
    "/api/health",
    undefined,
    "Health check failed"
  );
}

export function fetchDemoStudent() {
  return fetchApiEnvelope<StudentProfile>(
    "/api/demo/student",
    undefined,
    "Could not load Aarav's demo profile"
  );
}

export function postDiscovery(studentId: string) {
  return fetchApiEnvelope<DiscoveryResponse>(
    "/api/discovery",
    jsonPostInit({ studentId }),
    "Failed to generate career discovery results"
  );
}

export function postRoadmap(careerId: string) {
  return fetchApiEnvelope<PersonalizedRoadmap>(
    "/api/roadmap",
    jsonPostInit({ careerId }),
    "Failed to build personalized roadmap"
  );
}

export function postWeek5Start(bypassPrerequisites: boolean) {
  return fetchApiEnvelope<StartWeek5Response>(
    "/api/roadmap/week5/start",
    jsonPostInit({ bypassPrerequisites }),
    "Failed to check Week 5 prerequisites"
  );
}

export function patchRoadmapTask(taskId: string, status: TaskStatus) {
  return fetchApiEnvelope<PersonalizedRoadmap>(
    `/api/roadmap/tasks/${encodeURIComponent(taskId)}`,
    jsonPatchInit({ status }),
    "Failed to update task"
  );
}

export function patchRoadmapAvailability(
  weeklyHours: number,
  currentWeek?: number
) {
  return fetchApiEnvelope<PersonalizedRoadmap>(
    "/api/roadmap/availability",
    jsonPatchInit({ weeklyHours, currentWeek }),
    "Failed to update weekly hours"
  );
}
