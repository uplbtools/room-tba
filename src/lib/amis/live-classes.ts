import type { ClassMapValue } from "@lib/types";
import {
  courseMatchesQuery,
  normalizeCoursePrefix,
} from "@lib/search-suggestions";
import { extractClassRows, normalizeAmisClass } from "./normalize-class";
import type { NormalizedAmisClass } from "./types";

let live: { termId: number; rows: NormalizedAmisClass[] } | null = null;

/** Rows the AMIS page sent from the student's own session (GradeSim). */
export function setLiveClasses(termId: number, payload: unknown): number {
  const rows = extractClassRows(payload)
    .map((row) => normalizeAmisClass(row, termId))
    .filter((row): row is NormalizedAmisClass => row?.termId === termId);
  live = rows.length > 0 ? { termId, rows } : null;
  return rows.length;
}

const sectionKey = (
  code: string | null,
  section: string | null,
  type: string | null,
) => `${code ?? ""}::${section ?? ""}::${type ?? ""}`.toUpperCase();

export const hasLiveClasses = (termId: number) => live?.termId === termId;

/** AMIS decides which sections exist and when they meet; the DB adds rooms. */
export function overlayLive(
  termId: number,
  prefix: string,
  dbRows: ClassMapValue[],
): ClassMapValue[] | null {
  if (live?.termId !== termId) return null;
  const byKey = new Map(
    dbRows.map((row) => [
      sectionKey(row.courseCode, row.section, row.type),
      row,
    ]),
  );
  const upper = normalizeCoursePrefix(prefix) ?? prefix.trim().toUpperCase();
  const out: ClassMapValue[] = [];
  live.rows.forEach((row, index) => {
    if (!courseMatchesQuery(upper, row.courseCode)) return;
    const db = byKey.get(sectionKey(row.courseCode, row.section, row.type));
    out.push({
      ...(db ?? {
        id: -(index + 1),
        roomCode: row.facilityCode,
        roomId: null,
        directions: null,
      }),
      courseCode: row.courseCode,
      section: row.section,
      type: row.type,
      courseTitle: row.courseTitle,
      schedule: row.schedule.length > 0 ? row.schedule : null,
      termId,
    });
  });
  return out;
}
