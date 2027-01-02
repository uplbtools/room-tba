import { hasLiveClasses, overlayLive } from "@lib/amis/live-classes";
import type { ClassMapValue } from "@lib/types";

/** Every live class row for one term, used by the randomized schedule builder. */
export async function getSchedulerClasses(
  termId: number,
): Promise<ClassMapValue[]> {
  const rows = await fetchSchedulerClasses(termId).catch((error) => {
    if (!hasLiveClasses(termId)) throw error;
    return [];
  });
  return overlayLive(termId, "", rows) ?? rows;
}

async function fetchSchedulerClasses(termId: number): Promise<ClassMapValue[]> {
  const response = await fetch(
    `/api/planner/classes?term_id=${encodeURIComponent(String(termId))}`,
    { headers: { accept: "application/json" } },
  );
  if (!response.ok) {
    throw new Error(`Could not load classes (${response.status}).`);
  }
  const data = (await response.json()) as { rows?: unknown };
  return Array.isArray(data.rows) ? (data.rows as ClassMapValue[]) : [];
}
