import { describe, expect, it } from "bun:test";
import {
  extractClassRows,
  normalizeAmisClass,
} from "@lib/amis/normalize-class";

describe("amis normalize", () => {
  it("unwraps nested classes.data payloads", () => {
    const rows = extractClassRows({
      classes: {
        data: [{ course_code: "CMSC 123", section: "A" }],
        total: 1,
      },
    });
    expect(rows).toHaveLength(1);
  });

  it("keeps a bare array of class rows (incl. RCT) instead of recursing to empty", () => {
    const rows = extractClassRows([
      {
        id: 1,
        course_code: "AGRI 61",
        section: "AB1R",
        type: "RCT",
        facility_id: "ASI B-126",
      },
      {
        id: 2,
        course_code: "AGRI 61",
        section: "AB2R",
        type: "RCT",
        facility_id: "ASI B-127",
      },
    ]);
    expect(rows).toHaveLength(2);
    expect(rows.every((r) => r.type === "RCT")).toBe(true);
  });

  it("unwraps { term_id, classes: [...] } envelopes used by local exports", () => {
    const rows = extractClassRows({
      term_id: 1261,
      classes: [
        { id: 1, course_code: "CMSC 12", section: "A", type: "LEC" },
        { id: 2, course_code: "CMSC 12", section: "A-1L", type: "LAB" },
      ],
    });
    expect(rows).toHaveLength(2);
  });

  it("surfaces the parent lecture embedded in a child section", () => {
    const rows = extractClassRows({
      classes: {
        data: [
          {
            id: 2,
            course_code: "CMSC 100",
            section: "D-1L",
            type: "LAB",
            parent_class_id: 1,
            parent: {
              id: 1,
              section: "D",
              type: "LEC",
              facility_id: "SMA LH",
              class_dates: [
                { date: "WF", start_time: "12:00 PM", end_time: "01:00 PM" },
              ],
            },
          },
        ],
      },
    });
    // lab + its previously-missing parent lecture
    expect(rows).toHaveLength(2);
    const lec = rows.find((r) => r.section === "D");
    expect(lec?.type).toBe("LEC");
    // parent lacked course_code; it must inherit from the child
    expect(lec?.course_code).toBe("CMSC 100");
    const normalized = normalizeAmisClass(lec!, 1261);
    expect(normalized?.schedule).toEqual(["WF 12:00PM-01:00PM"]);
    expect(normalized?.facilityCode).toBe("SMA LH");
  });

  it("does not duplicate a parent already present as a top-level row", () => {
    const rows = extractClassRows({
      classes: {
        data: [
          { id: 1, course_code: "X 1", section: "A", type: "LEC" },
          {
            id: 2,
            course_code: "X 1",
            section: "A-1L",
            type: "LAB",
            parent_class_id: 1,
            parent: { id: 1, section: "A", type: "LEC" },
          },
        ],
      },
    });
    expect(rows).toHaveLength(2);
  });

  it("keeps the child but excludes its parent from another term", () => {
    const child = {
      id: 2,
      course_code: "AGRI 32",
      section: "E2L",
      type: "LAB",
      term_id: 1262,
      parent: { id: 1, section: "E", type: "LEC", term_id: 1261 },
    };
    expect(extractClassRows({ term_id: 1262, classes: [child] })).toEqual([
      child,
    ]);
    const sameTerm = { ...child, parent: { ...child.parent, term_id: 1262 } };
    expect(extractClassRows([sameTerm])).toHaveLength(2);
  });

  it("maps legacy AMIS export rows", () => {
    const normalized = normalizeAmisClass(
      {
        course_code: "HK 12",
        section: "AB",
        type: "LEC",
        activity: "Dance",
        facility_id: "PSLH A",
        term_id: 1252,
        course: { title: "Physical Education" },
        class_dates: [
          {
            date: "MW",
            start_time: "07:00 AM",
            end_time: "08:00 AM",
          },
        ],
      },
      1252,
    );

    expect(normalized).toEqual({
      courseCode: "HK 12",
      section: "AB",
      type: "LEC",
      courseTitle: "Physical Education (Dance)",
      schedule: ["MW 07:00AM-08:00AM"],
      termId: 1252,
      facilityCode: "PSLH A",
      acadGroup: null,
      acadOrg: null,
    });
  });

  it("carries acad_group and acad_org codes (#846)", () => {
    const normalized = normalizeAmisClass(
      {
        course_code: "CMSC 128",
        section: "A",
        type: "LEC",
        acad_group: "CAS",
        acad_org: "LBICS",
      },
      1252,
    );
    expect(normalized?.acadGroup).toBe("CAS");
    expect(normalized?.acadOrg).toBe("LBICS");
  });

  it("builds schedule from top-level date/time when class_dates is empty (CRS 1231)", () => {
    const normalized = normalizeAmisClass(
      {
        course_code: "AAE 10",
        section: "B",
        type: "LEC",
        facility_id: "CEM 111",
        term_id: 1231,
        date: "TTH",
        start_time: "02:00PM",
        end_time: "05:00PM",
        class_dates: [],
      },
      1231,
    );

    expect(normalized?.schedule).toEqual(["TTh 02:00PM-05:00PM"]);
  });
});
