import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeAll, describe, expect, test } from "bun:test";
import type { ClassMapValue } from "@lib/types";
import {
  generateRandomizedSchedule,
  getCatalogTitle,
  getGradeSimPrograms,
  getProgramGroups,
  toPlannedSections,
  toSchedulerRows,
} from "./gradesim-engine.js";

let nextId = 1;
function row(
  courseCode: string,
  section: string,
  schedule: string[],
  overrides: Partial<ClassMapValue> = {},
): ClassMapValue {
  return {
    id: nextId++,
    termId: 1262,
    courseCode,
    section,
    type: "LEC",
    schedule,
    roomCode: "CAS 101",
    directions: null,
    courseTitle: `${courseCode} title`,
    roomId: 1,
    ...overrides,
  };
}

const bscsFirstYearRows = [
  row("CMSC 12", "A", ["M 07:00AM-08:00AM"]),
  row("CMSC 12", "B", ["M 08:00AM-09:00AM"]),
  row("CMSC 56", "A", ["T 07:00AM-08:00AM"]),
  row("CMSC 56", "B", ["T 08:00AM-09:00AM"]),
  row("ETHICS 1", "A", ["W 07:00AM-08:00AM"]),
  row("ETHICS 1", "B", ["W 08:00AM-09:00AM"]),
  row("MATH 27", "A", ["Th 07:00AM-08:00AM"]),
  row("MATH 27", "B", ["Th 08:00AM-09:00AM"]),
  row("STS 1", "A", ["F 07:00AM-08:00AM"]),
  row("STS 1", "B", ["F 08:00AM-09:00AM"]),
  row("HK 11", "A", ["S 07:00AM-08:00AM"]),
  row("HK 11", "B", ["S 08:00AM-09:00AM"]),
];

beforeAll(() => {
  for (const file of [
    "curriculum.js",
    "catalog.js",
    "amis-data.js",
    "planner-schedule.js",
  ]) {
    const source = readFileSync(
      join(process.cwd(), "public", "gradesim", file),
      "utf8",
    );
    new Function(source)();
  }
});

describe("gradesim planner bridge", () => {
  test("converts Room TBA schedule strings to AMIS-style rows for the engine", () => {
    const rows = [row("CMSC 12", "A", ["MWF 07:00AM-08:30AM"])];
    const converted = toSchedulerRows(rows, 1262);
    expect(converted).toHaveLength(1);
    expect(converted[0].course_code).toBe("CMSC 12");
    expect(converted[0].class_dates).toEqual([
      { date: "M", start_time: "07:00", end_time: "08:30" },
      { date: "W", start_time: "07:00", end_time: "08:30" },
      { date: "F", start_time: "07:00", end_time: "08:30" },
    ]);
  });

  test("maps generated sections back to the original Room TBA rows", () => {
    const rows = [
      row("CMSC 12", "B", ["M 08:00AM-09:00AM"], {
        type: "LEC",
        roomCode: "CAS 101",
      }),
    ];
    const sections = toPlannedSections(
      [
        {
          courseCode: "CMSC 12",
          section: "B",
          type: "LEC",
          schedule: "M 08:00 AM-09:00 AM",
          roomCode: "",
          courseTitle: "",
        },
      ],
      rows,
    );
    expect(sections).toEqual([
      {
        courseCode: "CMSC 12",
        section: "B",
        type: "LEC",
        schedule: ["M 08:00AM-09:00AM"],
        roomCode: "CAS 101",
        courseTitle: "CMSC 12 title",
      },
    ]);
  });

  test("loads UPLB programs and their curriculum groups", () => {
    const programs = getGradeSimPrograms();
    expect(programs.some((program) => program.code === "BSCS")).toBe(true);
    const groups = getProgramGroups("BSCS");
    expect(groups.map((group) => group.key)).toContain("1-1");
    expect(groups.find((group) => group.key === "1-1")?.codes).toContain(
      "CMSC 12",
    );
    expect(getCatalogTitle("CMSC 12").toUpperCase()).toContain("FOUNDATIONS");
  });

  test("generates a schedule for an Add your own schedule subject list", async () => {
    const customRows = [
      row("CMSC 12", "A", ["M 07:00AM-08:00AM"]),
      row("CMSC 12", "B", ["M 08:00AM-09:00AM"]),
      row("MATH 27", "A", ["T 07:00AM-08:00AM"]),
      row("MATH 27", "B", ["T 08:00AM-09:00AM"]),
    ];
    const result = await generateRandomizedSchedule({
      termId: 1262,
      rows: customRows,
      programCode: "",
      yearKey: "__custom__",
      customCodes: ["CMSC 12", "MATH 27"],
      blockedSlots: ["M-07:00", "M-07:15", "M-07:30", "M-07:45"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.entry.label).toBe("Your own schedule");
    expect(result.sections.map((section) => section.courseCode).sort()).toEqual(
      ["CMSC 12", "MATH 27"],
    );
    expect(
      result.sections.find((section) => section.courseCode === "CMSC 12")
        ?.section,
    ).toBe("B");
    expect(result.blockedMissCount).toBe(0);
  });

  test("generates a randomized conflict-free schedule that avoids blocked slots", async () => {
    const result = await generateRandomizedSchedule({
      termId: 1262,
      rows: bscsFirstYearRows,
      programCode: "BSCS",
      yearKey: "1-1",
      blockedSlots: ["M-07:00", "M-07:15", "M-07:30", "M-07:45"],
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sections).toHaveLength(6);
    expect(
      result.sections.find((section) => section.courseCode === "CMSC 12")
        ?.section,
    ).toBe("B");
    expect(result.overlaps).toBe(0);
    expect(result.blockedMissCount).toBe(0);
    expect(result.entry.label).toContain("1st Year");
  });

  test("still places subjects and reports misses when every slot is blocked", async () => {
    const allSlots: string[] = [];
    for (const day of ["M", "T", "W", "TH", "F", "S"]) {
      for (let minute = 7 * 60; minute < 19 * 60; minute += 15) {
        const hour = String(Math.floor(minute / 60)).padStart(2, "0");
        const min = String(minute % 60).padStart(2, "0");
        allSlots.push(`${day}-${hour}:${min}`);
      }
    }
    const result = await generateRandomizedSchedule({
      termId: 1262,
      rows: bscsFirstYearRows,
      programCode: "BSCS",
      yearKey: "1-1",
      blockedSlots: allSlots,
    });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.sections.length).toBeGreaterThan(0);
    expect(result.blockedMissCount).toBeGreaterThan(0);
    expect(result.blockedMissCodes.length).toBeGreaterThan(0);
  });
  test("canonicalizes curriculum role tokens and keeps repeated GE slots", () => {
    const bio = getProgramGroups("BSBIO");
    const bio12 = bio.find((group) => group.key === "1-2");
    expect(bio12?.codes.filter((code) => code === "GE")).toHaveLength(2);
    expect(bio12?.codes).toContain("HK 12");
    expect(bio.find((group) => group.key === "3-1")?.codes).toEqual(
      expect.arrayContaining(["MAJ 1", "MAJ 2"]),
    );
    expect(bio.find((group) => group.key === "4-2")?.codes).toContain("FE 3");

    const cs = getProgramGroups("BSCS");
    const cs42 = cs.find((group) => group.key === "4-2-sp");
    expect(cs42?.codes.filter((code) => /^FE \d+$/.test(code))).toHaveLength(4);
    expect(cs42?.codes).not.toContain("ELECTIVE");
    expect(cs.find((group) => group.key === "1-2")?.codes).toContain("HK 12");
    expect(cs.find((group) => group.key === "1-2")?.codes).not.toContain(
      "HK 12 or 13",
    );

    const amath = getProgramGroups("BSAPMATH");
    const amath31 = amath.find((group) => group.key === "3-1");
    expect(amath31?.codes).toContain("FE 1");
    const meta = amath31?.slotInfo?.get("FE 1") as {
      title?: string;
      allow?: string[];
    };
    expect(meta?.title).toBe("Elective (AMAT/MATH)");
    expect(meta?.allow).toEqual(["AMAT", "MATH"]);

    // Updated BS Accountancy sheet (AY 2024-2025): BA 183 moved to 2-1,
    // three GE electives were restored, MGT 117 moved to 4-1, and the two
    // free electives now sit one per semester in the fourth year.
    const acct = getProgramGroups("BSACCT");
    const acctGroup = (key: string) => acct.find((group) => group.key === key);
    expect(acctGroup("1-1")?.codes).toEqual(
      expect.arrayContaining(["KAS 1 / HIST 1", "NSTP 1", "HK 11"]),
    );
    expect(acctGroup("1-2")?.codes).toEqual(
      expect.arrayContaining(["NSTP 2", "HK 12"]),
    );
    expect(acctGroup("1-midyear")).toBeUndefined();
    expect(acctGroup("2-1")?.codes).toEqual(
      expect.arrayContaining(["BA 183", "GE"]),
    );
    expect(
      acctGroup("2-2")?.codes.filter((code) => code === "GE"),
    ).toHaveLength(2);
    expect(acctGroup("4-1")?.codes).toEqual(
      expect.arrayContaining(["FE 1", "MGT 117"]),
    );
    expect(acctGroup("4-2")?.codes).toEqual(expect.arrayContaining(["FE 2"]));

    for (const program of getGradeSimPrograms()) {
      for (const group of getProgramGroups(program.code)) {
        for (const code of group.codes) {
          expect(code).not.toMatch(/HK\s*13/);
          expect(code).not.toBe("ELECTIVE");
        }
      }
    }
  });

  test("picks one side of a slash choice and never offers HK 13", async () => {
    const slashRows = [
      row("ARTS 1", "A", ["M 07:00AM-08:00AM"]),
      row("CMSC 21", "A", ["T 07:00AM-08:00AM"]),
      row("CMSC 57", "A", ["W 07:00AM-08:00AM"]),
      row("MATH 28", "A", ["Th 07:00AM-08:00AM"]),
      row("KAS 1", "A", ["F 07:00AM-08:00AM"]),
      row("HIST 1", "A", ["F 07:00AM-08:00AM"]),
      row("HK 12", "A", ["S 07:00AM-08:00AM"]),
    ];
    for (let attempt = 0; attempt < 6; attempt++) {
      const result = await generateRandomizedSchedule({
        termId: 1262,
        rows: slashRows,
        programCode: "BSCS",
        yearKey: "1-2",
        blockedSlots: [],
      });
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      const codes = result.sections.map((section) => section.courseCode);
      expect(
        codes.filter((code) => code === "KAS 1" || code === "HIST 1"),
      ).toHaveLength(1);
      expect(codes).not.toContain("HK 13");
      expect(codes).toContain("HK 12");
    }
  });

  test("keeps restricted electives and majors inside their declared subjects and degree cluster", () => {
    type RawEngine = {
      buildYearSchedule: (options: Record<string, unknown>) => {
        ok?: boolean;
        sections?: { courseCode: string }[];
      };
    };
    const engine = (
      globalThis as unknown as { GradeSimPlannerSchedule: RawEngine }
    ).GradeSimPlannerSchedule;
    const rawRow = (code: string, day: string, start: string, end: string) => ({
      course: { course_code: code, title: code },
      section: "A",
      type: "LEC",
      term_id: 1262,
      class_dates: [{ date: day, start_time: start, end_time: end }],
    });
    const run = (
      programCode: string,
      codes: string[],
      slotInfo: Map<string, unknown>,
      classes: Record<string, unknown>[],
    ) =>
      engine.buildYearSchedule({
        yearKey: "test",
        groups: [
          {
            key: "test",
            year: 1,
            sem: "1",
            label: "Test",
            programCode,
            codes,
            slotInfo,
          },
        ],
        classes,
        catalog: {},
        term: 1262,
        rng: Math.random,
        timeBudgetMs: 500,
      });

    const fe = run(
      "BSABME",
      ["FE 1"],
      new Map([["FE 1", { title: "Elective (SOSC)", allow: ["SOC", "ANTH"] }]]),
      [
        rawRow("SOC 177", "M", "7:00 AM", "8:00 AM"),
        rawRow("ZOO 177", "T", "8:00 AM", "9:00 AM"),
      ],
    );
    expect(fe.ok).toBe(true);
    expect(fe.sections?.map((section) => section.courseCode)).toEqual([
      "SOC 177",
    ]);

    const maj = run(
      "BSIE",
      ["MAJ 1"],
      new Map([["MAJ 1", { title: "Technical Cognate", allow: ["CMSC 177"] }]]),
      [
        rawRow("CMSC 177", "M", "7:00 AM", "8:00 AM"),
        rawRow("ZOO 177", "T", "8:00 AM", "9:00 AM"),
      ],
    );
    expect(maj.ok).toBe(true);
    expect(maj.sections?.map((section) => section.courseCode)).toEqual([
      "CMSC 177",
    ]);

    // A restricted slot with no matching live subject stays unfilled instead
    // of substituting an unrelated course.
    const emptyFe = run(
      "BSABME",
      ["FE 1"],
      new Map([["FE 1", { title: "Elective (SOSC)", allow: ["SOC"] }]]),
      [rawRow("ZOO 177", "M", "7:00 AM", "8:00 AM")],
    );
    expect(emptyFe.ok).toBe(false);
    const emptyMaj = run(
      "BSIE",
      ["MAJ 1"],
      new Map([["MAJ 1", { title: "Technical Cognate", allow: ["CMSC"] }]]),
      [rawRow("ZOO 177", "M", "7:00 AM", "8:00 AM")],
    );
    expect(emptyMaj.ok).toBe(false);

    const clusterClasses = [
      rawRow("AGRI 177", "M", "7:00 AM", "8:00 AM"),
      rawRow("MGT 177", "T", "8:00 AM", "9:00 AM"),
      rawRow("ZOO 177", "W", "9:00 AM", "10:00 AM"),
    ];
    const majGroup = new Map([["MAJ 1", { title: "Track Course" }]]);
    const feGroup = new Map([["FE 1", { title: "Free Elective" }]]);
    let clusterPicks = 0;
    for (let attempt = 0; attempt < 30; attempt++) {
      const majPick = run("BSABME", ["MAJ 1"], majGroup, clusterClasses);
      expect(majPick.ok).toBe(true);
      const majCode = majPick.sections?.[0]?.courseCode;
      expect(["AGRI 177", "MGT 177"]).toContain(majCode);
      const fePick = run("BSABME", ["FE 1"], feGroup, clusterClasses);
      expect(fePick.ok).toBe(true);
      const feCode = fePick.sections?.[0]?.courseCode;
      if (feCode === "AGRI 177" || feCode === "MGT 177") clusterPicks++;
    }
    expect(clusterPicks).toBeGreaterThan(15);
  });

  test("stops generation when aborted", async () => {
    const controller = new AbortController();
    controller.abort();
    const result = await generateRandomizedSchedule({
      termId: 1262,
      rows: bscsFirstYearRows,
      programCode: "BSCS",
      yearKey: "1-1",
      blockedSlots: [],
      signal: controller.signal,
    });
    expect(result).toEqual({
      ok: false,
      message: "Schedule generation was canceled.",
    });
  });

  test("reports real generation progress milestones", async () => {
    const seen: number[] = [];
    const result = await generateRandomizedSchedule({
      termId: 1262,
      rows: bscsFirstYearRows,
      programCode: "BSCS",
      yearKey: "1-1",
      blockedSlots: [],
      onProgress: (fraction) => seen.push(fraction),
    });
    expect(result.ok).toBe(true);
    expect(seen.length).toBeGreaterThan(2);
    expect(
      seen.every(
        (value, index) =>
          value >= 0 &&
          value <= 1 &&
          (index === 0 || value >= (seen[index - 1] ?? 1)),
      ),
    ).toBe(true);
    expect(seen.at(-1)).toBeGreaterThanOrEqual(0.98);
  });
});
