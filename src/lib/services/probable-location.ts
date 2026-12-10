/**
 * Attach `probableLocation` to unassigned class sections (#846). Batched per
 * response page: one classes lookup for acad codes, one room-history
 * aggregate, one organizations read, and at most two grouped building
 * history aggregates. Degrades to "no hint" on any
 * failure so /api/classes keeps working before drizzle/0042 is applied.
 * ponytail: no cache — hints ride the existing per-request query budget; add
 * one if TBA-heavy pages show up hot in logs.
 */
import { and, eq, inArray, isNotNull, sql } from "drizzle-orm";
import {
  buildingsTable,
  classesTable,
  organizationsTable,
  roomsTable,
} from "@drizzle/schema";
import { isNoRoomNeededClassType } from "@lib/amis/room-scheduled-types";
import { db } from "@lib/db";
import {
  type HistoryRow,
  type ProbableLocation,
  pickLikelyRoom,
  type RoomHistoryRow,
  rankBuildingsByHistory,
  resolveProbableLocation,
} from "@lib/probable-location";
import type { ClassMapValue } from "@lib/types";

const historySelect = {
  buildingId: buildingsTable.id,
  buildingName: buildingsTable.buildingName,
  termId: classesTable.termId,
  sections: sql<number>`count(*)::int`,
};

function toHistoryRows(
  rows: Array<{
    key: string | null;
    buildingId: number;
    buildingName: string;
    termId: number | null;
    sections: number;
  }>,
): Map<string, HistoryRow[]> {
  const byKey = new Map<string, HistoryRow[]>();
  for (const row of rows) {
    if (row.key == null || row.termId == null) continue;
    const list = byKey.get(row.key) ?? [];
    list.push({
      buildingId: row.buildingId,
      buildingName: row.buildingName,
      termId: row.termId,
      sections: row.sections,
    });
    byKey.set(row.key, list);
  }
  return byKey;
}

function roomHistoryKey(courseCode: string, type: string) {
  return `${courseCode}\u0000${type}`;
}

/** Same course + type rows that had a room, per term and room. */
async function roomHistoryByCourseType(
  rows: ClassMapValue[],
): Promise<Map<string, RoomHistoryRow[]>> {
  const codes = [
    ...new Set(
      rows
        .map((row) => row.courseCode)
        .filter((code): code is string => !!code),
    ),
  ];
  const byKey = new Map<string, RoomHistoryRow[]>();
  if (codes.length === 0) return byKey;
  const found = await db
    .select({
      courseCode: classesTable.courseCode,
      type: classesTable.type,
      termId: classesTable.termId,
      roomCode: roomsTable.roomCode,
      buildingId: buildingsTable.id,
      buildingName: buildingsTable.buildingName,
      sections: sql<number>`count(*)::int`,
    })
    .from(classesTable)
    .innerJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
    .leftJoin(buildingsTable, eq(buildingsTable.id, roomsTable.buildingId))
    .where(
      and(
        inArray(classesTable.courseCode, codes),
        isNotNull(classesTable.termId),
      ),
    )
    .groupBy(
      classesTable.courseCode,
      classesTable.type,
      classesTable.termId,
      roomsTable.roomCode,
      buildingsTable.id,
      buildingsTable.buildingName,
    );
  for (const row of found) {
    if (!row.courseCode || !row.type || row.termId == null || !row.roomCode) {
      continue;
    }
    const key = roomHistoryKey(row.courseCode, row.type.trim().toUpperCase());
    const list = byKey.get(key) ?? [];
    list.push({
      roomCode: row.roomCode,
      buildingId: row.buildingId,
      buildingName: row.buildingName,
      termId: row.termId,
      sections: row.sections,
    });
    byKey.set(key, list);
  }
  return byKey;
}

async function courseHistoryByCode(codes: string[]) {
  if (codes.length === 0) return new Map<string, HistoryRow[]>();
  const rows = await db
    .select({ key: classesTable.courseCode, ...historySelect })
    .from(classesTable)
    .innerJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
    .innerJoin(buildingsTable, eq(buildingsTable.id, roomsTable.buildingId))
    .where(
      and(
        inArray(classesTable.courseCode, codes),
        isNotNull(classesTable.termId),
      ),
    )
    .groupBy(
      classesTable.courseCode,
      buildingsTable.id,
      buildingsTable.buildingName,
      classesTable.termId,
    );
  return toHistoryRows(rows);
}

async function deptHistoryByOrg(orgCodes: string[]) {
  if (orgCodes.length === 0) return new Map<string, HistoryRow[]>();
  const rows = await db
    .select({ key: classesTable.acadOrg, ...historySelect })
    .from(classesTable)
    .innerJoin(roomsTable, eq(roomsTable.id, classesTable.roomId))
    .innerJoin(buildingsTable, eq(buildingsTable.id, roomsTable.buildingId))
    .where(
      and(
        inArray(classesTable.acadOrg, orgCodes),
        isNotNull(classesTable.termId),
      ),
    )
    .groupBy(
      classesTable.acadOrg,
      buildingsTable.id,
      buildingsTable.buildingName,
      classesTable.termId,
    );
  return toHistoryRows(rows);
}

/**
 * Mutates `rows`, setting `probableLocation` on unassigned meeting sections
 * (LEC, LAB, SEM, STO, FLD, RCT, CPT, …). THE/SPR/PRA/DSR/IND never need a
 * room and get no hint. Assigned sections are never touched. The hint is
 * display only: room schedules keep listing assigned classes alone, so a
 * guess never makes a room look taken.
 */
export async function attachProbableLocations(
  rows: ClassMapValue[],
): Promise<void> {
  const candidates = rows.filter(
    (row) =>
      row.roomId == null &&
      row.roomCode == null &&
      !!row.type &&
      !isNoRoomNeededClassType(row.type),
  );
  if (candidates.length === 0) return;

  try {
    const roomHistory = await roomHistoryByCourseType(candidates);
    const roomRowsFor = (row: ClassMapValue) =>
      row.courseCode && row.type
        ? (roomHistory.get(
            roomHistoryKey(row.courseCode, row.type.trim().toUpperCase()),
          ) ?? [])
        : [];
    const needsMore: ClassMapValue[] = [];
    for (const row of candidates) {
      const room = pickLikelyRoom(roomRowsFor(row), row.termId);
      if (room) row.probableLocation = room;
      else needsMore.push(row);
    }
    if (needsMore.length === 0) return;

    // Separate query so a missing acad_group/acad_org column (migration not
    // yet applied) only disables hints instead of breaking the class list.
    const acadRows = await db
      .select({
        id: classesTable.id,
        acadGroup: classesTable.acadGroup,
        acadOrg: classesTable.acadOrg,
      })
      .from(classesTable)
      .where(
        inArray(
          classesTable.id,
          needsMore.map((row) => row.id),
        ),
      );
    const acadById = new Map(acadRows.map((row) => [row.id, row]));

    const orgs = await db
      .select({
        name: organizationsTable.name,
        lat: organizationsTable.lat,
        lon: organizationsTable.lon,
        buildingId: organizationsTable.buildingId,
        buildingName: buildingsTable.buildingName,
      })
      .from(organizationsTable)
      .leftJoin(
        buildingsTable,
        eq(buildingsTable.id, organizationsTable.buildingId),
      );

    // First pass: department pin only (empty histories). Collect what is
    // still unresolved so history aggregates run once, batched.
    const unresolved: ClassMapValue[] = [];
    for (const row of needsMore) {
      const acad = acadById.get(row.id);
      const location = resolveProbableLocation({
        acadOrg: acad?.acadOrg ?? null,
        acadGroup: acad?.acadGroup ?? null,
        orgs,
        courseHistory: [],
        deptHistory: [],
      });
      if (location?.orgName) {
        row.probableLocation = location;
      } else {
        unresolved.push(row);
      }
    }
    if (unresolved.length === 0) return;

    const courseHistory = await courseHistoryByCode([
      ...new Set(
        unresolved
          .map((row) => row.courseCode)
          .filter((code): code is string => !!code),
      ),
    ]);
    const stillUnresolved = unresolved.filter((row) => {
      const ranked = rankBuildingsByHistory(
        row.courseCode ? (courseHistory.get(row.courseCode) ?? []) : [],
      );
      return !ranked;
    });
    const deptHistory = await deptHistoryByOrg([
      ...new Set(
        stillUnresolved
          .map((row) => acadById.get(row.id)?.acadOrg)
          .filter((code): code is string => !!code),
      ),
    ]);

    for (const row of unresolved) {
      const acad = acadById.get(row.id);
      const location = resolveProbableLocation({
        acadOrg: acad?.acadOrg ?? null,
        acadGroup: acad?.acadGroup ?? null,
        orgs,
        courseHistory: row.courseCode
          ? (courseHistory.get(row.courseCode) ?? [])
          : [],
        deptHistory: acad?.acadOrg ? (deptHistory.get(acad.acadOrg) ?? []) : [],
      });
      if (location) row.probableLocation = location;
    }
  } catch (e) {
    console.error("probable-location: skipping hints", e);
  }
}

export type { ProbableLocation };
