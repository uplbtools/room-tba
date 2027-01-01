import { describe, expect, test } from "bun:test";
import { overlayLive, setLiveClasses } from "./live-classes";

const lab = {
  id: 2,
  course: { course_code: "CMSC 21", title: "Fundamentals of Programming" },
  section: "T-3L",
  type: "LAB",
  term_id: 1262,
  facility_id: "ICS PC3",
  class_dates: [{ date: "TH", start_time: "1:00PM", end_time: "4:00PM" }],
  parent: {
    id: 1,
    section: "T",
    type: "LEC",
    term_id: 1262,
    facility_id: "ICSMH",
    class_dates: [{ date: "TTH", start_time: "10:00AM", end_time: "11:00AM" }],
  },
};

describe("live AMIS classes", () => {
  test("AMIS sections win, rooms come from the DB, parents surface", () => {
    expect(setLiveClasses(1262, [lab])).toBe(2);
    const db = {
      id: 9,
      courseCode: "CMSC 21",
      section: "T",
      type: "LEC",
      roomCode: "ICSMH",
      roomId: 5,
      directions: "2F",
      schedule: ["W 7:00AM-8:00AM"],
      courseTitle: "old",
      termId: 1262,
    };
    const rows = overlayLive(1262, "cmsc 2", [db])!;
    expect(rows.map((r) => [r.section, r.type, r.id, r.roomId])).toEqual([
      ["T-3L", "LAB", -1, null],
      ["T", "LEC", 9, 5],
    ]);
    expect(rows[1].schedule).toEqual(["TTh 10:00AM-11:00AM"]);
    expect(rows[0].roomCode).toBe("ICS PC3");
    expect(rows[1].courseTitle).toBe("Fundamentals of Programming");
  });

  test("uses a same-term catalog title when GradeSim sends only the course code", () => {
    const posc = {
      course_code: "POSC 10",
      section: "C",
      type: "LEC",
      term_id: 1262,
    };
    const db = {
      id: 1,
      courseCode: "POSC 10",
      section: "C",
      type: "LEC",
      roomCode: "CAS A1 302",
      roomId: 2,
      directions: null,
      schedule: ["WF 10:00AM-11:30AM"],
      courseTitle: "Principles of Government and Politics",
      termId: 1262,
    };
    setLiveClasses(1262, [posc]);
    const other = { ...db, termId: 1252, courseTitle: "Other term" };
    const result = overlayLive(1262, "POSC 10", [db, other]);
    expect(result?.[0].courseTitle).toBe(db.courseTitle);
    expect(result?.[0].schedule).toBeNull();
    expect(overlayLive(1262, "POSC 10", [other])?.[0].courseTitle).toBe(
      "POSC 10",
    );
  });

  test("the scheduler can use the full GradeSim list without database rows", () => {
    setLiveClasses(1262, [lab]);
    expect(overlayLive(1262, "", [])?.map((row) => row.section)).toEqual([
      "T-3L",
      "T",
    ]);
  });

  test("other terms and prefixes fall through", () => {
    setLiveClasses(1262, [lab]);
    expect(overlayLive(1261, "CMSC", [])).toBeNull();
    expect(overlayLive(1262, "MATH", [])).toEqual([]);
  });
});
