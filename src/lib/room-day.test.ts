import { describe, expect, test } from "bun:test";
import { floorName, roomStatus, slotLabel, slotsOnDay } from "./room-day";

const row = (courseCode: string, section: string, schedule: string[]) => ({
  courseCode,
  section,
  type: "LEC",
  schedule,
});

const CLASSES = [
  row("CHEM 19", "T", ["TTh 09:00AM-10:00AM"]),
  row("CHEM 40", "ST1", ["TTh 07:00AM-09:00AM"]),
  row("CHEM 40", "ST2", ["TTh 07:00AM-09:00AM"]),
  row("CHEM 18", "U", ["T 10:00AM-11:30AM"]),
  row("CHEM 161b", "U", ["T 10:00AM-11:30AM"]),
  row("CHEM 1", "X", ["TBA"]),
];
// 2026-07-28 is a Tuesday in Manila (UTC+8).
const tuesday = (hour: number, minute = 0) =>
  new Date(Date.UTC(2026, 6, 28, hour - 8, minute));

describe("slotsOnDay", () => {
  test("groups classes that share a time, in start order", () => {
    const slots = slotsOnDay(CLASSES, 1);
    expect(slots.map(slotLabel)).toEqual([
      "CHEM 40 ST1 and ST2",
      "CHEM 19 T",
      "CHEM 18 U, CHEM 161b U",
    ]);
  });
});

describe("roomStatus", () => {
  test("names the class on now and the one after", () => {
    expect(roomStatus(CLASSES, tuesday(9, 30))).toMatchObject({
      busy: true,
      title: "CHEM 19 T until 10:00 AM",
      detail: "Then CHEM 18 U, CHEM 161b U at 10:00 AM",
    });
  });

  test("a class ends on the minute, and the next has started", () => {
    expect(roomStatus(CLASSES, tuesday(10)).title).toBe(
      "CHEM 18 U, CHEM 161b U until 11:30 AM",
    );
  });

  test("before, after, and on a day without classes", () => {
    expect(roomStatus(CLASSES, tuesday(6))).toMatchObject({
      busy: false,
      title: "No class until 7:00 AM",
    });
    expect(roomStatus(CLASSES, tuesday(18)).title).toBe(
      "No more classes today",
    );
    const monday = new Date(Date.UTC(2026, 6, 27, 2));
    expect(roomStatus(CLASSES, monday)).toMatchObject({
      title: "No classes on Monday",
      detail: "It only has a class on other days this term.",
    });
    expect(roomStatus([], monday).detail).toBe("None listed this term.");
  });
});

test("floor names", () => {
  expect([0, 1, 2, 3, 4, null].map(floorName)).toEqual([
    "Basement",
    "Ground floor",
    "2nd floor",
    "3rd floor",
    "4th floor",
    null,
  ]);
});
