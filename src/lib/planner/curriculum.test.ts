import { describe, expect, test } from "bun:test";
import {
  curriculumChipLabel,
  curriculumChipsFor,
  expandCurriculumToken,
  generatedUnitsFor,
  isRoleToken,
} from "./curriculum.js";
import type { PlannedSection } from "./types.js";

const groups = [
  {
    key: "1-1",
    year: 1,
    sem: "1",
    label: "1st Year — 1st Sem",
    codes: ["CMSC 12", "KAS 1 / HIST 1", "GE"],
  },
  {
    key: "1-2",
    year: 1,
    sem: "2",
    label: "1st Year — 2nd Sem",
    codes: ["HK 12 or 13", "FE 1", "MATH 27"],
  },
];

function section(overrides: Partial<PlannedSection>): PlannedSection {
  return {
    courseCode: "CMSC 12",
    section: "Y",
    type: "LEC",
    schedule: ["TTh 04:00PM-05:00PM"],
    roomCode: null,
    courseTitle: null,
    ...overrides,
  };
}

describe("curriculum helpers", () => {
  test("expands choice tokens and detects role placeholders", () => {
    expect(expandCurriculumToken("KAS 1 / HIST 1")).toEqual([
      "KAS 1",
      "HIST 1",
    ]);
    expect(expandCurriculumToken("HIST 1/KAS 1")).toEqual(["HIST 1", "KAS 1"]);
    expect(expandCurriculumToken("HK 12 or 13")).toEqual(["HK 12"]);
    expect(expandCurriculumToken("HK 12/13")).toEqual(["HK 12"]);
    expect(expandCurriculumToken("HK 13")).toEqual([]);
    expect(expandCurriculumToken("GE")).toEqual(["GE"]);
    expect(expandCurriculumToken("GE Elective")).toEqual(["GE"]);
    expect(expandCurriculumToken("CERP 200 / HFDS 200 / SDS 200")).toEqual([
      "CERP 200",
      "HFDS 200",
      "SDS 200",
    ]);
    expect(curriculumChipLabel("GE")).toBe("GE Elective");
    expect(curriculumChipLabel("FE 2")).toBe("FE 2");
    expect(isRoleToken("GE")).toBe(true);
    expect(isRoleToken("GE Elective")).toBe(true);
    expect(isRoleToken("FE 1")).toBe(true);
    expect(isRoleToken("MAJ 2")).toBe(true);
    expect(isRoleToken("CMSC 12")).toBe(false);
  });

  test("lists selected curriculum chips or all subjects in the programme", () => {
    expect(curriculumChipsFor(groups, "1-1", false)).toEqual([
      { code: "CMSC 12", role: false },
      { code: "KAS 1", role: false },
      { code: "HIST 1", role: false },
      { code: "GE", role: true },
    ]);
    expect(
      curriculumChipsFor(groups, "1-1", true).map((chip) => chip.code),
    ).toEqual(["CMSC 12", "KAS 1", "HIST 1", "GE", "HK 12", "FE 1", "MATH 27"]);
    expect(curriculumChipsFor(groups, "__custom__", false)).toEqual([]);
  });

  test("merges a lecture and its lab into one generated schedule row", () => {
    const units = generatedUnitsFor([
      section({
        courseCode: "CMSC 12",
        section: "Y",
        type: "LEC",
        schedule: ["TTh 4-5"],
      }),
      section({
        courseCode: "CMSC 12",
        section: "Y-4L",
        type: "LAB",
        schedule: ["F 10-1"],
      }),
      section({
        courseCode: "MATH 27",
        section: "X",
        type: "LEC",
        schedule: ["MW 8-9"],
      }),
    ]);
    expect(units).toHaveLength(2);
    expect(units[0]).toMatchObject({
      courseCode: "CMSC 12",
      displaySection: "Y-4L",
      schedules: ["TTh 4-5", "F 10-1"],
    });
    expect(units[0].sections).toHaveLength(2);
    expect(units[1]).toMatchObject({
      courseCode: "MATH 27",
      displaySection: "X",
      schedules: ["MW 8-9"],
    });
  });
});
