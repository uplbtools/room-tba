import { PLANNER_LS_KEY } from "../stores/store-types";
import type { AmisAuthResult } from "./apply-to-amis";
import { serializePlanner } from "./persist";
import type { PlannerPersisted, PlannerPlan } from "./types";

const RECONNECT_KEY = "room-tba-gradesim-reconnect";
const COOLDOWN_MS = 60_000;

// No course data, credentials, or permission to apply survives navigation.
type Reconnect = {
  at: number;
  planId: string;
  term: number;
  reviewOnly: boolean;
  pending: boolean;
};

export function disconnected(result: AmisAuthResult) {
  // AMIS_TAB_STALE and AMIS_AUTH_UNAVAILABLE are replies from a working
  // GradeSim worker. Refreshing Room TBA cannot repair an AMIS session.
  return (
    result.code === "BRIDGE_UNREACHABLE" || result.code === "BRIDGE_UNAVAILABLE"
  );
}

function recentReconnect(): Reconnect | null {
  const raw = sessionStorage.getItem(RECONNECT_KEY);
  if (!raw) return null;
  const entry: Reconnect = JSON.parse(raw);
  const age = Date.now() - entry.at;
  return age >= 0 && age < COOLDOWN_MS ? entry : null;
}

/** Re-inject the extension only when a reload cannot discard planner edits. */
export function refreshForGradeSim(
  plan: PlannerPlan,
  store: Pick<PlannerPersisted, "plans" | "activePlanIdByTerm">,
  reviewOnly: boolean,
): boolean {
  try {
    if (
      window.parent !== window ||
      document.hidden ||
      !navigator.onLine ||
      recentReconnect() ||
      localStorage.getItem(PLANNER_LS_KEY) !== serializePlanner(store)
    )
      return false;
    const entry: Reconnect = {
      at: Date.now(),
      planId: plan.id,
      term: plan.termId,
      reviewOnly,
      pending: true,
    };
    sessionStorage.setItem(RECONNECT_KEY, JSON.stringify(entry));
    // The SPA can be at / or still contain a one-shot shared-plan import.
    // Return directly to the saved term without importing anything twice.
    window.location.replace(`/planner?term=${plan.termId}`);
    return true;
  } catch {
    // Storage may be disabled or full. Keep the live planner intact.
    return false;
  }
}

export function takeGradeSimRefresh(): Reconnect | null {
  try {
    const entry = recentReconnect();
    if (!entry?.pending || typeof entry.reviewOnly !== "boolean") return null;
    // Keep the cooldown even after consuming the one-shot resume hint.
    sessionStorage.setItem(
      RECONNECT_KEY,
      JSON.stringify({ ...entry, pending: false }),
    );
    return entry;
  } catch {
    return null;
  }
}
