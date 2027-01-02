import { describe, expect, it } from "bun:test";
import {
  wrapLabel,
  getPlannerBlockColor,
  parseDays,
  parseScheduleTime,
} from "@lib/schedule-renderer";

describe("getPlannerBlockColor", () => {
  it("colors by component type, not course", () => {
    expect(getPlannerBlockColor("LEC")).toBe("#1565C0");
    expect(getPlannerBlockColor("lab")).toBe("#2E7D32");
    expect(getPlannerBlockColor("RCT")).toBe("#EF6C00");
  });
  it("falls back to a neutral color for other/unknown types", () => {
    expect(getPlannerBlockColor("CPT")).toBe("#546E7A");
    expect(getPlannerBlockColor(null)).toBe("#546E7A");
  });
});

describe("parseScheduleTime", () => {
  it("rejects invalid 12-hour times instead of scheduling them in another slot", () => {
    expect(parseScheduleTime("M 13:00PM-02:00PM")).toBeNull();
    expect(parseScheduleTime("T 09:60AM-11:00AM")).toBeNull();
    expect(parseScheduleTime("W 11:00AM-00:00PM")).toBeNull();
  });

  it("parses AMIS-style compact times", () => {
    expect(parseScheduleTime("MW 07:00AM-08:00AM")).toEqual({
      days: "MW",
      time: "7-8",
      startMinutes: 7 * 60,
      endMinutes: 8 * 60,
    });
  });

  it("parses long single-day blocks", () => {
    expect(parseScheduleTime("M 09:00AM-03:00PM")).toEqual({
      days: "M",
      time: "9-3",
      startMinutes: 9 * 60,
      endMinutes: 15 * 60,
    });
  });

  it("parses Thursday combinations", () => {
    expect(parseScheduleTime("TTh 10:30AM-12:00PM")).toEqual({
      days: "TTh",
      time: "10:30-12",
      startMinutes: 10 * 60 + 30,
      endMinutes: 12 * 60,
    });
  });

  it("handles 12 AM/PM edge cases in minutes", () => {
    expect(parseScheduleTime("F 12:00PM-01:00PM")).toMatchObject({
      startMinutes: 12 * 60,
      endMinutes: 13 * 60,
    });
  });

  it("returns null for TBA", () => {
    expect(parseScheduleTime("TBA")).toBeNull();
  });

  it("returns null for unrecognized formats", () => {
    expect(parseScheduleTime("Th 1:00-4:00 PM")).toBeNull();
  });
});

describe("parseDays", () => {
  it("keeps Monday when sorting", () => {
    expect(parseDays("WM")).toEqual([0, 2]);
  });

  it("separates T and Th", () => {
    expect(parseDays("TTh")).toEqual([1, 3]);
  });

  it("parses MWF", () => {
    expect(parseDays("MWF")).toEqual([0, 2, 4]);
  });

  it("ignores unknown characters", () => {
    expect(parseDays("XZ")).toEqual([]);
  });

  it("handles uppercase production tokens (TH not Th)", () => {
    // Production DB stores days uppercase; Thursday must not collapse to Tuesday.
    expect(parseDays("TTH")).toEqual([1, 3]);
    expect(parseDays("MTHF")).toEqual([0, 3, 4]);
    expect(parseDays("MTWTHFS")).toEqual([0, 1, 2, 3, 4, 5]);
  });
});

describe("wrapLabel", () => {
  // 1 unit per character keeps the arithmetic obvious.
  const measure = (value: string) => value.length;

  it("wraps a course label onto lines instead of cutting it", () => {
    expect(wrapLabel("VMED 101 (LEC)", 6, 3, measure)).toEqual([
      "VMED",
      "101",
      "(LEC)",
    ]);
  });

  it("clips the last line when the block is too short", () => {
    expect(wrapLabel("VMED 101 (LEC)", 6, 2, measure)).toEqual([
      "VMED",
      "101..",
    ]);
  });

  it("clips a single word wider than the block", () => {
    expect(wrapLabel("BIOCHEMISTRY", 6, 2, measure)).toEqual(["BIOC.."]);
  });

  it("keeps a label that fits on one line", () => {
    expect(wrapLabel("CMSC 12", 20, 3, measure)).toEqual(["CMSC 12"]);
  });
});
