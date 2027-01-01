import { readLocalJson, writeLocalJson } from "@lib/locStorage";

export type BlockedGridDay = {
  key: string;
  label: string;
  gridLabel: string;
  short: string;
  name: string;
};

export const BLOCKED_GRID_DAYS: BlockedGridDay[] = [
  { key: "M", label: "Monday", gridLabel: "M", short: "Mon", name: "Monday" },
  { key: "T", label: "Tuesday", gridLabel: "T", short: "Tue", name: "Tuesday" },
  {
    key: "W",
    label: "Wednesday",
    gridLabel: "W",
    short: "Wed",
    name: "Wednesday",
  },
  {
    key: "TH",
    label: "Thursday",
    gridLabel: "Th",
    short: "Thu",
    name: "Thursday",
  },
  { key: "F", label: "Friday", gridLabel: "F", short: "Fri", name: "Friday" },
  {
    key: "S",
    label: "Saturday",
    gridLabel: "S",
    short: "Sat",
    name: "Saturday",
  },
];

export const BLOCKED_GRID_START_MIN = 7 * 60;
export const BLOCKED_GRID_END_MIN = 19 * 60;
export const BLOCKED_GRID_STEP_MIN = 15;
export const BLOCKED_SLOTS_STORAGE_KEY = "rtba-planner-blocked-slots";

export const BLOCKED_GRID_SLOTS: number[] = [];
for (
  let minute = BLOCKED_GRID_START_MIN;
  minute < BLOCKED_GRID_END_MIN;
  minute += BLOCKED_GRID_STEP_MIN
) {
  BLOCKED_GRID_SLOTS.push(minute);
}

export const BLOCKED_GRID_MODES = [
  { value: 60, label: "1 hour" },
  { value: 30, label: "30 mins" },
  { value: 15, label: "15 mins" },
] as const;

export type BlockedGridStep = (typeof BLOCKED_GRID_MODES)[number]["value"];

export function normalizeBlockedDay(value: unknown): string {
  const raw = String(value ?? "")
    .trim()
    .toUpperCase();
  if (raw === "M" || raw === "MON" || raw === "MONDAY") return "M";
  if (
    raw === "T" ||
    raw === "TU" ||
    raw === "TUE" ||
    raw === "TUES" ||
    raw === "TUESDAY"
  )
    return "T";
  if (raw === "W" || raw === "WED" || raw === "WEDNESDAY") return "W";
  if (
    raw === "TH" ||
    raw === "THU" ||
    raw === "THUR" ||
    raw === "THURS" ||
    raw === "THURSDAY"
  )
    return "TH";
  if (raw === "F" || raw === "FRI" || raw === "FRIDAY") return "F";
  if (raw === "S" || raw === "SA" || raw === "SAT" || raw === "SATURDAY")
    return "S";
  return "";
}

export function blockedClockKey(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
}

export function blockedSlotKey(day: string, minutes: number): string {
  return `${day}-${blockedClockKey(minutes)}`;
}

export function blockedSlotInfo(
  key: string,
): { day: string; start: number; end: number; key: string } | null {
  const match = String(key || "")
    .trim()
    .match(/^([A-Za-z]+)-(\d{2}):(\d{2})$/);
  if (!match) return null;
  const day = normalizeBlockedDay(match[1]);
  const start = Number(match[2]) * 60 + Number(match[3]);
  if (
    !day ||
    !Number.isInteger(start) ||
    start < BLOCKED_GRID_START_MIN ||
    start + BLOCKED_GRID_STEP_MIN > BLOCKED_GRID_END_MIN ||
    start % BLOCKED_GRID_STEP_MIN !== 0
  ) {
    return null;
  }
  return {
    day,
    start,
    end: start + BLOCKED_GRID_STEP_MIN,
    key: blockedSlotKey(day, start),
  };
}

function blockedTimeMinutes(
  hoursRaw: unknown,
  minutesRaw: unknown,
  meridiemRaw: unknown,
): number | null {
  let hours = Number(hoursRaw);
  const mins = Number(minutesRaw || 0);
  if (
    !Number.isFinite(hours) ||
    !Number.isFinite(mins) ||
    mins < 0 ||
    mins > 59
  )
    return null;
  const meridiem = String(meridiemRaw || "").toUpperCase();
  if (meridiem) {
    if (hours < 1 || hours > 12) return null;
    hours %= 12;
    if (meridiem === "PM") hours += 12;
  }
  if (hours < 0 || hours > 23) return null;
  return hours * 60 + mins;
}

export function blockedTimeLabel(minutes: number): string {
  const value = Number(minutes);
  const hour24 = Math.floor(value / 60) % 24;
  const minute = value % 60;
  const hour = hour24 % 12 || 12;
  return `${hour}:${String(minute).padStart(2, "0")} ${hour24 < 12 ? "AM" : "PM"}`;
}

export function blockedRangeLabel(startMin: number, endMin: number): string {
  return `${blockedTimeLabel(startMin)}-${blockedTimeLabel(endMin)}`;
}

export function blockedRangeSlotKeys(
  dayValue: string,
  startMin: number,
  endMin: number,
): string[] {
  const day = normalizeBlockedDay(dayValue);
  const start = Math.max(
    BLOCKED_GRID_START_MIN,
    Math.floor(Number(startMin) / BLOCKED_GRID_STEP_MIN) *
      BLOCKED_GRID_STEP_MIN,
  );
  const end = Math.min(
    BLOCKED_GRID_END_MIN,
    Math.ceil(Number(endMin) / BLOCKED_GRID_STEP_MIN) * BLOCKED_GRID_STEP_MIN,
  );
  if (!day || !Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    return [];
  const keys: string[] = [];
  for (let minute = start; minute < end; minute += BLOCKED_GRID_STEP_MIN) {
    if (
      minute < BLOCKED_GRID_START_MIN ||
      minute + BLOCKED_GRID_STEP_MIN > BLOCKED_GRID_END_MIN
    ) {
      continue;
    }
    keys.push(blockedSlotKey(day, minute));
  }
  return keys;
}

export function normalizeBlockedSlots(value: unknown): string[] {
  const source =
    value == null || typeof value === "string"
      ? []
      : Array.isArray(value)
        ? value
        : typeof (value as Iterable<unknown>)[Symbol.iterator] === "function"
          ? [...(value as Iterable<unknown>)]
          : [];
  const selected = new Set<string>();
  const addSlot = (day: string, minute: number) => {
    if (
      !day ||
      !Number.isInteger(minute) ||
      minute < BLOCKED_GRID_START_MIN ||
      minute >= BLOCKED_GRID_END_MIN ||
      minute % BLOCKED_GRID_STEP_MIN !== 0
    ) {
      return;
    }
    selected.add(blockedSlotKey(day, minute));
  };
  for (const item of source) {
    if (typeof item === "string") {
      const match = item
        .trim()
        .match(/^([A-Za-z]+)\s*[-_: ]\s*(\d{1,4})(?::(\d{2}))?\s*(AM|PM)?$/i);
      if (!match) continue;
      const day = normalizeBlockedDay(match[1]);
      if (!day) continue;
      const hoursRaw = match[2];
      const minutesRaw = match[3];
      const meridiem = String(match[4] || "").toUpperCase();
      // Compact minutes: M-420 / M-615.
      if (!minutesRaw && !meridiem && Number(hoursRaw) >= 420) {
        const minute = Number(hoursRaw);
        if (minute < BLOCKED_GRID_END_MIN) addSlot(day, minute);
        continue;
      }
      // Legacy hourly keys: M-7 expands to four 15-minute slots.
      if (!minutesRaw && !meridiem && Number(hoursRaw) < 100) {
        const hour = Number(hoursRaw);
        if (hour >= 7 && hour <= 18) {
          for (
            let minute = hour * 60;
            minute < hour * 60 + 60;
            minute += BLOCKED_GRID_STEP_MIN
          ) {
            addSlot(day, minute);
          }
        }
        continue;
      }
      const minute = blockedTimeMinutes(hoursRaw, minutesRaw, meridiem);
      if (minute != null) addSlot(day, minute);
    } else if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      const day = normalizeBlockedDay(
        record["day"] ?? record["d"] ?? record["weekday"],
      );
      if (!day) continue;
      if (record["start"] != null && record["end"] != null) {
        for (const key of blockedRangeSlotKeys(
          day,
          Number(record["start"]),
          Number(record["end"]),
        )) {
          selected.add(key);
        }
        continue;
      }
      const hour = Number(record["hour"] ?? record["h"] ?? record["startHour"]);
      const minute = blockedTimeMinutes(
        hour,
        record["minute"] ?? 0,
        record["period"],
      );
      if (minute == null) continue;
      if (!record["minute"] && !record["period"] && hour >= 7 && hour <= 18) {
        for (
          let slot = hour * 60;
          slot < hour * 60 + 60;
          slot += BLOCKED_GRID_STEP_MIN
        ) {
          addSlot(day, slot);
        }
      } else {
        addSlot(day, minute);
      }
    }
  }
  const order = new Map(
    BLOCKED_GRID_DAYS.map((day, index) => [day.key, index]),
  );
  return [...selected].sort((left, right) => {
    const a = blockedSlotInfo(left);
    const b = blockedSlotInfo(right);
    if (a && b)
      return (
        (order.get(a.day) ?? 99) - (order.get(b.day) ?? 99) || a.start - b.start
      );
    return left.localeCompare(right);
  });
}

export function blockedSlotsForDay(dayKey: string): string[] {
  const day = normalizeBlockedDay(dayKey);
  if (!day) return [];
  return BLOCKED_GRID_SLOTS.map((minute) => blockedSlotKey(day, minute));
}

/** The four 15-minute keys per day for one hourly row header (Mon-Sat). */
export function hourSlotKeys(minute: number): string[] {
  const keys: string[] = [];
  for (
    let slot = minute;
    slot < minute + 60 && slot < BLOCKED_GRID_END_MIN;
    slot += BLOCKED_GRID_STEP_MIN
  ) {
    for (const day of BLOCKED_GRID_DAYS)
      keys.push(blockedSlotKey(day.key, slot));
  }
  return keys;
}

export function blockedGridRows(step: BlockedGridStep) {
  const rows: {
    minute: number;
    endMinute: number;
    rangeLabel: string;
    keysByDay: Record<string, string[]>;
  }[] = [];
  for (
    let minute = BLOCKED_GRID_START_MIN;
    minute < BLOCKED_GRID_END_MIN;
    minute += step
  ) {
    const endMinute = Math.min(BLOCKED_GRID_END_MIN, minute + step);
    const keysByDay: Record<string, string[]> = {};
    for (const day of BLOCKED_GRID_DAYS) {
      keysByDay[day.key] = blockedRangeSlotKeys(day.key, minute, endMinute);
    }
    rows.push({
      minute,
      endMinute,
      rangeLabel: blockedRangeLabel(minute, endMinute),
      keysByDay,
    });
  }
  return rows;
}

export function readBlockedSlotsForTerm(termId: number | null): string[] {
  if (termId == null) return [];
  const all = readLocalJson<Record<string, unknown>>(
    BLOCKED_SLOTS_STORAGE_KEY,
    {},
  );
  return normalizeBlockedSlots(all[String(termId)]);
}

export function writeBlockedSlotsForTerm(
  termId: number | null,
  slots: Iterable<string>,
): string[] {
  const normalized = normalizeBlockedSlots(slots);
  if (termId == null) return normalized;
  const all = readLocalJson<Record<string, unknown>>(
    BLOCKED_SLOTS_STORAGE_KEY,
    {},
  );
  const next = { ...all };
  if (normalized.length) next[String(termId)] = normalized;
  else delete next[String(termId)];
  writeLocalJson(BLOCKED_SLOTS_STORAGE_KEY, next);
  return normalized;
}
