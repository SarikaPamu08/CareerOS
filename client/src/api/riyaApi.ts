import type {
  RiyaWorkspacePayload,
  SubmissionPayload,
  WeeklyActionStatus,
} from "../../../shared/types.ts";
import { fetchApiEnvelope } from "../utils/safeFetchJson.ts";
import { getSessionId } from "../utils/sessionId.ts";

function withSessionHeaders(json = false): HeadersInit {
  return json
    ? {
        "Content-Type": "application/json",
        "x-session-id": getSessionId(),
      }
    : { "x-session-id": getSessionId() };
}

export function fetchRiyaDemo() {
  return fetchApiEnvelope<RiyaWorkspacePayload>(
    "/api/riya/demo",
    { headers: withSessionHeaders() },
    "Could not load Riya's Class 10 exploration demo."
  );
}

export function updateRiyaDiscovery(payload: {
  interests: string[];
  hoursPerWeek: string;
  budget: string;
  streamComfort?: string;
}) {
  return fetchApiEnvelope<RiyaWorkspacePayload>(
    "/api/riya/discovery",
    {
      method: "POST",
      headers: withSessionHeaders(true),
      body: JSON.stringify(payload),
    },
    "Failed to refresh exploratory directions."
  );
}

export function toggleRiyaTask(taskId: string, status: "todo" | "done") {
  return fetchApiEnvelope<RiyaWorkspacePayload>(
    `/api/riya/roadmap/tasks/${encodeURIComponent(taskId)}`,
    {
      method: "PATCH",
      headers: withSessionHeaders(true),
      body: JSON.stringify({ status }),
    },
    "Failed to update exploration task."
  );
}

export function evaluateRiyaChallenge(payload: SubmissionPayload) {
  return fetchApiEnvelope<RiyaWorkspacePayload>(
    "/api/riya/challenge/evaluate",
    {
      method: "POST",
      headers: withSessionHeaders(true),
      body: JSON.stringify(payload),
    },
    "Failed to evaluate Biology & Data submission."
  );
}

export function updateRiyaPlanAction(
  actionId: string,
  status: WeeklyActionStatus
) {
  return fetchApiEnvelope<RiyaWorkspacePayload>(
    `/api/riya/weekly-plan/actions/${encodeURIComponent(actionId)}`,
    {
      method: "PATCH",
      headers: withSessionHeaders(true),
      body: JSON.stringify({ status }),
    },
    "Failed to update weekly exploration action."
  );
}

