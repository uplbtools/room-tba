import { beforeEach, describe, expect, test } from "bun:test";
import {
  BLOCKED_GRID_END_MIN,
  BLOCKED_GRID_START_MIN,
  blockedGridRows,
  blockedRangeSlotKeys,
  blockedSlotsForDay,
  blockedTimeLabel,
  hourSlotKeys,
  normalizeBlockedSlots,
  readBlockedSlotsForTerm,
  writeBlockedSlotsForTerm,
} from "./blocked-slots.js";

describe("blocked slots", () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    (globalThis as unknown as { localStorage: Storage }).localStorage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => store.set(key, String(value)),
      removeItem: (key: string) => store.delete(key),
      clear: () => store.clear(),
    } as unknown as Storage;
  });

  test("normalizes canonical 15-minute slots, legacy hourly keys and compact minutes", () => {
    expect(
      normalizeBlockedSlots([
        "M-7",
        "M-10:15",
        "S-10:30",
        "F-615",
        "SU-10:00",
        "M-99",
        "M-07:00",
      ]),
    ).toEqual([
      "M-07:00",
      "M-07:15",
      "M-07:30",
      "M-07:45",
      "M-10:15",
      "F-10:15",
      "S-10:30",
    ]);
  });

  test("builds ranges and hour headers from 15-minute slots", () => {
    expect(blockedRangeSlotKeys("S", 7 * 60, 19 * 60)).toHaveLength(48);
    expect(blockedRangeSlotKeys("S", 10 * 60, 10 * 60 + 30)).toEqual([
      "S-10:00",
      "S-10:15",
    ]);
    expect(blockedSlotsForDay("M")).toHaveLength(48);
    expect(hourSlotKeys(10 * 60)).toHaveLength(24);
    expect(blockedTimeLabel(BLOCKED_GRID_START_MIN)).toBe("7:00 AM");
    expect(blockedTimeLabel(BLOCKED_GRID_END_MIN)).toBe("7:00 PM");
  });

  test("builds 1 hour, 30 minute and 15 minute grid rows and weights", () => {
    const hourly = blockedGridRows(60);
    expect(hourly).toHaveLength(12);
    expect(hourly[0].keysByDay.M).toHaveLength(4);
    const half = blockedGridRows(30);
    expect(half).toHaveLength(24);
    expect(half[0].keysByDay.M).toHaveLength(2);
    const quarter = blockedGridRows(15);
    expect(quarter).toHaveLength(48);
    expect(quarter[0].keysByDay.M).toEqual(["M-07:00"]);
    expect(hourly[11].rangeLabel).toBe("6:00 PM-7:00 PM");
    expect(quarter[47].rangeLabel).toBe("6:45 PM-7:00 PM");
  });

  test("persists blocked slots separately per term and clears empty selections", () => {
    writeBlockedSlotsForTerm(1262, ["M-07:00", "M-07:15", "S-10:00"]);
    writeBlockedSlotsForTerm(1252, ["F-10:30"]);
    expect(readBlockedSlotsForTerm(1262)).toEqual([
      "M-07:00",
      "M-07:15",
      "S-10:00",
    ]);
    expect(readBlockedSlotsForTerm(1252)).toEqual(["F-10:30"]);

    writeBlockedSlotsForTerm(1262, []);
    expect(readBlockedSlotsForTerm(1262)).toEqual([]);
    expect(readBlockedSlotsForTerm(1252)).toEqual(["F-10:30"]);
  });
});
