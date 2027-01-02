import { describe, expect, it, test } from "bun:test";
import {
  changeOfMatriculationLabel,
  changeOfMatriculationPeriod,
  formatDateRange,
  finalsWindowLabel,
  isDateWithinTerm,
  isFinalsWeek,
  resolveActiveTermByDate,
  resolveDefaultTermFromList,
  resolveInitialTermId,
  resolvePlannerDefaultTerm,
  TERM_CALENDAR_WINDOWS,
} from "./term-calendar";
import type { Term } from "./types";

// AY 2023-2024 midyear has no registrar calendar data or hand-kept window.
const UNDATED_TERM_ID = 1233;

function term(id: number, overrides: Partial<Term> = {}): Term {
  const window = TERM_CALENDAR_WINDOWS[id];
  const semester =
    id === 1253 ? "midyear" : id === 1252 ? "2" : String(id - 1250);
  return {
    id,
    label: `Term ${id}`,
    schoolYear: "2025-2026",
    semester,
    startsOn: window?.startsOn ?? null,
    endsOn: window?.endsOn ?? null,
    isDefault: id === 1253,
    isActive: true,
    sortOrder: id,
    version: 1,
    updatedAt: "2026-01-01",
    ...overrides,
  };
}

describe("term-calendar", () => {
  it("retires saved sample terms without breaking explicit plan links", () => {
    const terms = [
      { ...term(102, { isActive: false }), classCount: 6 },
      { ...term(1252), classCount: 12656 },
      { ...term(1262, { isDefault: true }), classCount: 13339 },
    ];
    const options = {
      fromUrl: null,
      storedId: 102,
      date: new Date("2027-01-01T12:00:00+08:00"),
    };
    expect(resolveInitialTermId(terms, options)).toBe(1262);
    expect(resolveInitialTermId(terms, { ...options, storedId: 1252 })).toBe(
      1252,
    );
    expect(resolveInitialTermId(terms, { ...options, fromUrl: 102 })).toBe(102);
  });

  it("skips empty defaults and stale imports between terms but honors explicit links", () => {
    const date = new Date("2026-12-31T12:00:00+08:00");
    const empty = {
      ...term(1253, { classesImportedAt: "2026-06-01" }),
      classCount: 0,
    };
    const terms = [
      empty,
      { ...term(101), classCount: 9 },
      { ...term(102), classCount: 6 },
    ];
    expect(resolveDefaultTermFromList(terms, date)?.id).toBe(102);
    expect(resolvePlannerDefaultTerm(terms, date)?.id).toBe(102);
    expect(
      resolveInitialTermId(terms, { fromUrl: null, storedId: 1253, date }),
    ).toBe(102);
    expect(
      resolveInitialTermId(terms, { fromUrl: 1253, storedId: null, date }),
    ).toBe(1253);
    expect(resolveDefaultTermFromList([empty], date)?.id).toBe(1253);
    expect(
      resolveDefaultTermFromList(
        [{ ...empty, classCount: 2 }, ...terms.slice(1)],
        date,
      )?.id,
    ).toBe(1253);
  });

  it("detects midyear from Manila calendar date", () => {
    const midyear = term(1253);
    expect(
      isDateWithinTerm(midyear, new Date("2026-06-29T12:00:00+08:00")),
    ).toBe(true);
    expect(
      isDateWithinTerm(midyear, new Date("2026-08-01T12:00:00+08:00")),
    ).toBe(false);
  });

  it("resolves the in-session term for today", () => {
    const terms = [term(1251), term(1252), term(1253)];
    expect(
      resolveActiveTermByDate(terms, new Date("2026-06-29T08:00:00+08:00"))?.id,
    ).toBe(1253);
    expect(
      resolveActiveTermByDate(terms, new Date("2026-03-15T08:00:00+08:00"))?.id,
    ).toBe(1252);
  });

  it("handles postgres timestamp strings in UTC", () => {
    const midyear = term(1253, {
      startsOn: "2026-06-07T16:00:00.000Z",
      endsOn: "2026-07-25T16:00:00.000Z",
    });
    expect(
      isDateWithinTerm(midyear, new Date("2026-06-29T12:00:00+08:00")),
    ).toBe(true);
  });

  it("ignores stale local picks for undated terms during midyear", () => {
    const terms = [
      { ...term(1252), classCount: 4351 },
      { ...term(1253), classCount: 200 },
      { ...term(UNDATED_TERM_ID), classCount: 0 },
    ];
    const midyearDay = new Date("2026-06-29T08:00:00+08:00");

    expect(
      resolveInitialTermId(terms, {
        fromUrl: null,
        storedId: UNDATED_TERM_ID,
        date: midyearDay,
      }),
    ).toBe(1253);
  });

  it("keeps a usable stored term during the same instructional window", () => {
    const terms = [
      { ...term(1252), classCount: 4351 },
      { ...term(1253), classCount: 200 },
      { ...term(1251), classCount: 0 },
    ];
    const midyearDay = new Date("2026-06-29T08:00:00+08:00");

    expect(
      resolveInitialTermId(terms, {
        fromUrl: null,
        storedId: 1253,
        date: midyearDay,
      }),
    ).toBe(1253);
  });
});

describe("resolvePlannerDefaultTerm", () => {
  const finalsWeek = new Date("2026-12-03T09:00:00+08:00");
  const firstSem = term(1261, {
    startsOn: "2026-08-17",
    endsOn: "2026-12-06",
    isDefault: true,
    classesImportedAt: "2026-08-01T00:00:00",
  });
  const secondSem = term(1262, {
    startsOn: null,
    endsOn: null,
    sortOrder: 0,
    classesImportedAt: "2026-12-03T00:00:00",
  });

  it("picks a newer term with imported classes over the default", () => {
    expect(
      resolvePlannerDefaultTerm([firstSem, secondSem], finalsWeek)?.id,
    ).toBe(1262);
  });

  it("ignores newer terms with no import or marked inactive", () => {
    expect(
      resolvePlannerDefaultTerm(
        [firstSem, { ...secondSem, classesImportedAt: null }],
        finalsWeek,
      )?.id,
    ).toBe(1261);
    expect(
      resolvePlannerDefaultTerm(
        [firstSem, { ...secondSem, isActive: false }],
        finalsWeek,
      )?.id,
    ).toBe(1261);
  });

  it("never goes back to an older imported term", () => {
    expect(
      resolvePlannerDefaultTerm(
        [term(1252, { classesImportedAt: "2026-01-01T00:00:00" }), firstSem],
        finalsWeek,
      )?.id,
    ).toBe(1261);
  });
});

describe("isFinalsWeek", () => {
  it("detects 2nd sem finals window in Manila", () => {
    // Registrar finals-schedule PDF: 15–22 May 2026.
    expect(
      isFinalsWeek(new Date("2026-05-18T12:00:00+08:00"), term(1252)),
    ).toBe(true);
    expect(
      isFinalsWeek(new Date("2026-05-14T12:00:00+08:00"), term(1252)),
    ).toBe(false);
  });

  it("loads AY 2024-2025 windows from the academic calendar data", () => {
    expect(TERM_CALENDAR_WINDOWS[1241]).toEqual({
      startsOn: "2024-08-19",
      endsOn: "2024-12-20",
      finalsStartsOn: "2024-12-14",
      finalsEndsOn: "2024-12-20",
    });
  });

  it("loads AY 2025-2026 windows from the academic calendar data", () => {
    expect(TERM_CALENDAR_WINDOWS[1251]).toEqual({
      startsOn: "2025-08-11",
      endsOn: "2025-12-12",
      finalsStartsOn: "2025-12-05",
      finalsEndsOn: "2025-12-12",
    });
    expect(TERM_CALENDAR_WINDOWS[1253]?.finalsStartsOn).toBe("2026-07-16");
    expect(TERM_CALENDAR_WINDOWS[1253]?.finalsEndsOn).toBe("2026-07-17");
  });

  it("loads AY 2026-2027 windows from the academic calendar data", () => {
    expect(TERM_CALENDAR_WINDOWS[1261]).toEqual({
      startsOn: "2026-08-03",
      endsOn: "2026-12-07",
      finalsStartsOn: "2026-12-01",
      finalsEndsOn: "2026-12-07",
    });
    expect(
      isFinalsWeek(new Date("2026-12-03T12:00:00+08:00"), term(1261)),
    ).toBe(true);
    expect(
      isFinalsWeek(new Date("2026-12-08T12:00:00+08:00"), term(1261)),
    ).toBe(false);
  });
});

describe("finalsWindowLabel", () => {
  it("formats the official window and handles unknown terms", () => {
    expect(finalsWindowLabel(1261)).toBe("Dec 1 – Dec 7");
    expect(finalsWindowLabel(UNDATED_TERM_ID)).toBeNull();
    expect(finalsWindowLabel(null)).toBeNull();
  });
});

describe("changeOfMatriculationLabel", () => {
  it("formats the last day for a known term", () => {
    expect(changeOfMatriculationLabel(1261)).toBe("August 7, 2026");
  });
  it("returns null for unknown terms / null", () => {
    expect(changeOfMatriculationLabel(UNDATED_TERM_ID)).toBeNull();
    expect(changeOfMatriculationLabel(null)).toBeNull();
  });
});

describe("changeOfMatriculationPeriod", () => {
  test("reads the registrar's COM period for a term", () => {
    expect(changeOfMatriculationPeriod(1261)).toEqual({
      startsOn: "2026-08-03",
      endsOn: "2026-08-07",
    });
  });

  test("is null for an unknown term", () => {
    expect(changeOfMatriculationPeriod(9999)).toBeNull();
    expect(changeOfMatriculationPeriod(null)).toBeNull();
  });
});

describe("formatDateRange", () => {
  test("shortens ranges inside one month or year", () => {
    expect(formatDateRange("2026-08-03", "2026-08-07")).toBe("Aug 3–7, 2026");
    expect(formatDateRange("2027-01-30", "2027-02-03")).toBe(
      "Jan 30 – Feb 3, 2027",
    );
    expect(formatDateRange("2026-12-28", "2027-01-02")).toBe(
      "Dec 28, 2026 – Jan 2, 2027",
    );
    expect(formatDateRange("2027-06-08", "2027-06-08")).toBe("Jun 8, 2027");
  });
});
