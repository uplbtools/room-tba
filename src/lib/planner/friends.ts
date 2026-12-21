import type { ClassOfferingGroup } from "@lib/class-offering-groups";
import { sectionBlocks } from "./conflicts.js";
import { formatMinutesRange, formatScheduleShort } from "./format.js";
import type { GroupMemberView } from "./group-view.js";

export type FreeWindow = { dayIndex: number; startMin: number; endMin: number };

export const GRID_FROM = 7 * 60;
export const GRID_TO = 19 * 60;
export const CELL_MIN = 30;
export const GRID_CELLS = (GRID_TO - GRID_FROM) / CELL_MIN;

export type Busy = { dayIndex: number; startMin: number; endMin: number };

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** Monday to Friday, plus Saturday once anyone has a Saturday class. */
export function dayCount(people: Busy[][]): 5 | 6 {
  return people.some((blocks) => blocks.some((b) => b.dayIndex === 5)) ? 6 : 5;
}

/** For each day and half hour from 7 AM to 7 PM, how many people have no class. */
export function freeCounts(people: Busy[][], days: number): number[][] {
  return Array.from({ length: days }, (_, dayIndex) =>
    Array.from({ length: GRID_CELLS }, (_, cell) => {
      const start = GRID_FROM + cell * CELL_MIN;
      const end = start + CELL_MIN;
      return people.filter(
        (blocks) =>
          !blocks.some(
            (b) =>
              b.dayIndex === dayIndex && b.startMin < end && b.endMin > start,
          ),
      ).length;
    }),
  );
}

export type BestWindow = FreeWindow & { free: number };

/** Runs of cells that all have `count` people free, as time windows. */
export function windowsAt(counts: number[][], count: number): BestWindow[] {
  const windows: BestWindow[] = [];
  counts.forEach((cells, dayIndex) => {
    let from = -1;
    for (let cell = 0; cell <= cells.length; cell++) {
      if (cells[cell] === count) {
        if (from < 0) from = cell;
      } else if (from >= 0) {
        windows.push({
          dayIndex,
          startMin: GRID_FROM + from * CELL_MIN,
          endMin: GRID_FROM + cell * CELL_MIN,
          free: count,
        });
        from = -1;
      }
    }
  });
  return windows;
}

/** The longest windows where everyone is free, or where the most people are when nobody is. */
export function bestWindows(
  counts: number[][],
  total: number,
  limit = 3,
): BestWindow[] {
  if (total === 0) return [];
  const top = Math.max(...counts.flat());
  if (top === 0) return [];
  return windowsAt(counts, top)
    .sort(
      (a, b) =>
        b.endMin - b.startMin - (a.endMin - a.startMin) ||
        a.dayIndex - b.dayIndex,
    )
    .slice(0, limit);
}

/** Sections taken by two or more members who show their classes. */
export function sameClass(
  members: {
    name: string;
    blocks: { courseCode?: string; section?: string; type?: string }[];
  }[],
) {
  const byKey = new Map<
    string,
    {
      label: string;
      courseCode: string;
      section: string;
      type: string;
      names: string[];
    }
  >();
  for (const member of members) {
    for (const b of member.blocks) {
      if (!b.courseCode || !b.section || !b.type) continue;
      const key = `${b.courseCode}::${b.type}::${b.section}`;
      const entry = byKey.get(key) ?? {
        label: `${b.courseCode} ${b.type} ${b.section}`,
        courseCode: b.courseCode,
        section: b.section,
        type: b.type,
        names: [],
      };
      if (!entry.names.includes(member.name)) entry.names.push(member.name);
      byKey.set(key, entry);
    }
  }
  return [...byKey.values()].filter((entry) => entry.names.length > 1);
}

export type OfferingConflict = {
  name: string;
  courseCode?: string;
  section?: string;
};

export type OfferingGroupFit = {
  offering: ClassOfferingGroup;
  blocks: Busy[];
  unscheduled: boolean;
  freeMembers: string[];
  inSectionMembers: string[];
  switchableMembers: { name: string; fromSection: string }[];
  conflicts: OfferingConflict[];
  fitCount: number;
};

export type SharedCourseMismatch = {
  courseCode: string;
  members: { name: string; section: string }[];
};

/** Courses taken by two or more members (who share classes) in different sections. */
export function sharedCoursesToAlign(
  members: GroupMemberView[],
): SharedCourseMismatch[] {
  const byCourse = new Map<string, Map<string, string>>();
  for (const member of members) {
    if (!member.showClasses) continue;
    for (const b of member.blocks) {
      if (!b.courseCode || !b.section) continue;
      let people = byCourse.get(b.courseCode);
      if (!people) {
        people = new Map();
        byCourse.set(b.courseCode, people);
      }
      if (!people.has(member.name)) people.set(member.name, b.section);
    }
  }
  const out: SharedCourseMismatch[] = [];
  for (const [courseCode, people] of byCourse) {
    if (people.size < 2) continue;
    const uniqueSections = new Set(people.values());
    if (uniqueSections.size < 2) continue;
    out.push({
      courseCode,
      members: [...people.entries()].map(([name, section]) => ({
        name,
        section,
      })),
    });
  }
  return out.sort(
    (a, b) =>
      b.members.length - a.members.length ||
      a.courseCode.localeCompare(b.courseCode),
  );
}

function offeringBlocks(offering: ClassOfferingGroup): Busy[] {
  const blocks: Busy[] = [];
  for (const row of offering.sections) {
    if (!row.courseCode || !row.section || !row.type) continue;
    const parsed = sectionBlocks({
      courseCode: row.courseCode,
      section: row.section,
      type: row.type,
      schedule: row.schedule ?? [],
      roomCode: row.roomCode,
      courseTitle: row.courseTitle,
    });
    for (const b of parsed) {
      blocks.push({
        dayIndex: b.dayIndex,
        startMin: b.startMin,
        endMin: b.endMin,
      });
    }
  }
  return blocks;
}

function overlaps(a: Busy, b: Busy): boolean {
  return (
    a.dayIndex === b.dayIndex && a.startMin < b.endMin && a.endMin > b.startMin
  );
}

/** Rank a course's offerings by how many checked group members can take each section together. */
export function evaluateOfferingsForGroup(
  offerings: ClassOfferingGroup[],
  members: GroupMemberView[],
): OfferingGroupFit[] {
  return offerings
    .map((offering): OfferingGroupFit => {
      const blocks = offeringBlocks(offering);
      const unscheduled = blocks.length === 0;
      const offeringKeys = new Set(
        offering.sections
          .filter((s) => s.courseCode && s.section)
          .map((s) => `${s.courseCode}::${s.section}`),
      );
      const freeMembers: string[] = [];
      const inSectionMembers: string[] = [];
      const switchableMembers: { name: string; fromSection: string }[] = [];
      const conflicts: OfferingConflict[] = [];

      for (const member of members) {
        const alreadyIn =
          member.showClasses &&
          member.blocks.some(
            (b) =>
              b.courseCode &&
              b.section &&
              offeringKeys.has(`${b.courseCode}::${b.section}`),
          );
        if (alreadyIn) {
          inSectionMembers.push(member.name);
          continue;
        }
        const otherSectionBlock = member.showClasses
          ? member.blocks.find(
              (b) =>
                b.courseCode === offering.courseCode &&
                b.section !== offering.section,
            )
          : undefined;
        // Ignore a member's current blocks of the same course when checking if they can switch sections.
        const blocksToCheck =
          member.showClasses && otherSectionBlock
            ? member.blocks.filter((b) => b.courseCode !== offering.courseCode)
            : member.blocks;
        const hit = blocks.length
          ? blocksToCheck.find((mb) => blocks.some((ob) => overlaps(mb, ob)))
          : undefined;
        if (!hit) {
          if (otherSectionBlock?.section) {
            switchableMembers.push({
              name: member.name,
              fromSection: otherSectionBlock.section,
            });
          } else {
            freeMembers.push(member.name);
          }
        } else {
          conflicts.push(
            member.showClasses && hit.courseCode
              ? {
                  name: member.name,
                  courseCode: hit.courseCode,
                  section: hit.section,
                }
              : { name: member.name },
          );
        }
      }

      return {
        offering,
        blocks,
        unscheduled,
        freeMembers,
        inSectionMembers,
        switchableMembers,
        conflicts,
        fitCount:
          freeMembers.length +
          inSectionMembers.length +
          switchableMembers.length,
      };
    })
    .sort((a, b) => {
      if (a.unscheduled !== b.unscheduled) return a.unscheduled ? 1 : -1;
      if (b.fitCount !== a.fitCount) return b.fitCount - a.fitCount;
      if (b.inSectionMembers.length !== a.inSectionMembers.length) {
        return b.inSectionMembers.length - a.inSectionMembers.length;
      }
      const byCourse = a.offering.courseCode.localeCompare(
        b.offering.courseCode,
      );
      if (byCourse !== 0) return byCourse;
      return a.offering.section.localeCompare(b.offering.section);
    });
}

/** Plain text summary of the group's best free windows for pasting in a group chat. */
export function formatGroupSummary(
  groupName: string,
  total: number,
  windows: BestWindow[],
  url: string,
): string {
  const header = `${groupName} (${total} ${total === 1 ? "person" : "people"})`;
  if (windows.length === 0) return `${header}\n${url}`;
  const allFree = windows[0]?.free === total;
  const label = allFree ? "Everyone's free:" : "Most people free:";
  const lines = windows.map((w) => {
    const range = formatMinutesRange(w.startMin, w.endMin).replace("–", " to ");
    const suffix = allFree ? "" : ` (${w.free}/${total})`;
    return `${DAY_NAMES[w.dayIndex]} ${range}${suffix}`;
  });
  return [header, label, ...lines, url].join("\n");
}

/** Plain text share snippet for a specific section that fits the group. */
export function formatOfferingShareText(
  offering: ClassOfferingGroup,
  fitCount: number,
  total: number,
  url: string,
): string {
  const times = offering.sections
    .flatMap((s) => (s.schedule ?? []).map(formatScheduleShort))
    .filter((t) => t && t !== "TBA");
  const uniqueTimes = [...new Set(times)];
  const fitLabel =
    total > 0 && fitCount === total
      ? `all ${total} free`
      : `${fitCount}/${total} free`;
  const details = uniqueTimes.length
    ? `${uniqueTimes.join(", ")}, ${fitLabel}`
    : fitLabel;
  return `${offering.courseCode} ${offering.section} (${details})\n${url}`;
}
