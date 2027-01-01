// What is on in a room: the lines on room rows and the room page, and the
// list for one day. Pure, so the components stay thin and this is unit tested.

import { classTypeDisplayLabel } from "./amis/room-scheduled-types";
import { manilaClock } from "./place-facts";
import { parseDays, parseScheduleTime } from "./schedule-renderer";
import { formatClock } from "./today-agenda";

export type RoomClass = {
  courseCode: string | null;
  section: string | null;
  type: string | null;
  schedule: string[] | null;
};

/** Classes that share one time slot, e.g. a lecture listed under two codes. */
export type DaySlot<T extends RoomClass = RoomClass> = {
  startMin: number;
  endMin: number;
  classes: T[];
};

export const DAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

const TYPE_NAMES: Record<string, string> = {
  LEC: "Lecture",
  LAB: "Lab",
  RCT: "Recitation",
  CPT: "Computer lab",
};

/** "Lecture" instead of AMIS's "LEC". */
export function classTypeName(type: string | null): string {
  return (
    TYPE_NAMES[type?.trim().toUpperCase() ?? ""] ?? classTypeDisplayLabel(type)
  );
}

/** One day's classes in start order. `dayIndex` 0 is Monday. */
export function slotsOnDay<T extends RoomClass>(
  classes: readonly T[],
  dayIndex: number,
): DaySlot<T>[] {
  const slots = new Map<string, DaySlot<T>>();
  for (const row of classes) {
    for (const entry of row.schedule ?? []) {
      const parsed = parseScheduleTime(entry);
      if (!parsed || !parseDays(parsed.days ?? "").includes(dayIndex)) continue;
      const key = `${parsed.startMinutes}-${parsed.endMinutes}`;
      const slot = slots.get(key) ?? {
        startMin: parsed.startMinutes,
        endMin: parsed.endMinutes,
        classes: [],
      };
      slot.classes.push(row);
      slots.set(key, slot);
    }
  }
  return [...slots.values()].sort(
    (a, b) => a.startMin - b.startMin || a.endMin - b.endMin,
  );
}

/** "CHEM 40 ST1 and ST2", "CHEM 18 U, CHEM 161b U". */
export function slotLabel(slot: DaySlot): string {
  const sections = new Map<string, string[]>();
  for (const { courseCode, section } of slot.classes) {
    const code = courseCode ?? "Class";
    const list = sections.get(code) ?? [];
    if (section && !list.includes(section)) list.push(section);
    sections.set(code, list);
  }
  return [...sections]
    .map(([code, list]) => `${code} ${list.join(" and ")}`.trim())
    .join(", ");
}

export type RoomStatus = {
  /** A class is on right now. */
  busy: boolean;
  /** "CHEM 19 T until 10:00 AM", "No class until 1:00 PM", "No classes today". */
  title: string;
  /** What comes after, for the room page. */
  detail: string;
  /** Minutes since midnight of the next start; Infinity when none is left. */
  nextStart: number;
};

/** What the schedule says about a room at `now` (Asia/Manila). */
export function roomStatus(
  classes: readonly RoomClass[],
  now: Date,
): RoomStatus {
  const { dayIndex, minutes } = manilaClock(now);
  const slots = slotsOnDay(classes, dayIndex);
  const current = slots.find(
    (slot) => slot.startMin <= minutes && minutes < slot.endMin,
  );
  const next = slots.find((slot) => slot.startMin > minutes);
  const nextStart = next?.startMin ?? Number.POSITIVE_INFINITY;
  if (current) {
    return {
      busy: true,
      title: `${slotLabel(current)} until ${formatClock(current.endMin)}`,
      detail: next
        ? `Then ${slotLabel(next)} at ${formatClock(next.startMin)}`
        : "No more classes after that today",
      nextStart,
    };
  }
  if (next) {
    return {
      busy: false,
      title: `No class until ${formatClock(next.startMin)}`,
      detail: `Next is ${slotLabel(next)}`,
      nextStart,
    };
  }
  return slots.length > 0
    ? {
        busy: false,
        title: "No more classes today",
        detail: "From class schedules only",
        nextStart,
      }
    : {
        busy: false,
        title: `No classes on ${DAY_NAMES[dayIndex]}`,
        detail: classes.some((row) => row.schedule?.length)
          ? "It only has a class on other days this term."
          : "None listed this term.",
        nextStart,
      };
}

/** "Ground floor", "2nd floor". Campus plans number the ground floor 1. */
export function floorName(floor: number | null | undefined): string | null {
  if (floor == null) return null;
  if (floor <= 0) return "Basement";
  if (floor === 1) return "Ground floor";
  const suffix = { 2: "nd", 3: "rd" }[floor] ?? "th";
  return `${floor}${suffix} floor`;
}
