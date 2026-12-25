import { describe, expect, test, vi } from "vitest";
import {
  AMIS_ORIGIN,
  buildApplyCourses,
  buildApplyPayload,
  requestApplyToAmis,
  ROOM_TBA_APPLY_AMIS_TYPE,
  validateApplySections,
} from "./apply-to-amis.js";
import { formatMinutesRange } from "./format.js";
import type { PlannedSection, PlannerPlan } from "./types.js";

const section = (overrides: Partial<PlannedSection> = {}): PlannedSection => ({
  courseCode: "CMSC 128",
  section: "AB",
  type: "LEC",
  schedule: ["MW 07:00AM-08:00AM"],
  roomCode: "ICS MH1",
  courseTitle: "Software Engineering",
  ...overrides,
});

const plan = (sections: PlannedSection[]): PlannerPlan => ({
  id: "plan-1",
  label: "Plan 1",
  termId: 1252,
  sections,
});

describe("apply-to-amis helpers", () => {
  test("groups lecture, lab and recit sections per course and skips stale rows", () => {
    const courses = buildApplyCourses([
      section({ section: "AB", type: "LEC" }),
      section({ section: "AB-1L", type: "LAB" }),
      section({
        courseCode: "MATH 27",
        section: "B-2",
        type: "LEC",
        stale: true,
      }),
      section({
        courseCode: "CMSC 12",
        section: "A-1L",
        type: "LAB",
      }),
    ]);
    expect(courses).toEqual([
      {
        courseCode: "CMSC 128",
        lectureSection: "AB",
        childSection: "AB-1L",
        sections: ["AB", "AB-1L"],
      },
      {
        courseCode: "CMSC 12",
        lectureSection: "A-1L",
        childSection: null,
        sections: ["A-1L"],
      },
    ]);
  });

  test("requires at least one non-stale section", () => {
    expect(validateApplySections([])).toMatchObject({
      ok: false,
      title: "Nothing to apply",
    });
    expect(validateApplySections([section({ stale: true })]).ok).toBe(false);
    expect(validateApplySections([section()]).ok).toBe(true);
  });

  test("blocks applying when planner sections conflict", () => {
    const result = validateApplySections([
      section(),
      section({
        courseCode: "MATH 27",
        section: "B-2",
        schedule: ["M 07:30AM-08:30AM"],
      }),
    ]);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.title).toBe("Schedule needs attention");
    expect(result.message).toContain(
      `CMSC 128 AB overlaps MATH 27 B-2 in your planner on Mon (${formatMinutesRange(450, 480)}).`,
    );
    expect(result.message).toContain(
      "Create a valid, non-conflicting planner schedule before applying.",
    );
  });

  test("builds the payload GradeSim expects for AMIS apply", () => {
    const attached = plan([section()]);
    const payload = buildApplyPayload(attached, attached.sections, 1234);
    expect(payload).toEqual({
      active: true,
      status: "applying",
      term: 1252,
      courses: [
        {
          courseCode: "CMSC 128",
          lectureSection: "AB",
          childSection: null,
          sections: ["AB"],
        },
      ],
      pendingCourses: [
        {
          courseCode: "CMSC 128",
          lectureSection: "AB",
          childSection: null,
          sections: ["AB"],
        },
      ],
      startedAt: 1234,
    });
    expect(buildApplyPayload(plan([]))).toBeNull();
  });

  test("posts to the AMIS parent when embedded and to the page standalone", () => {
    const payload = buildApplyPayload(plan([section()]))!;
    const parentMessages: unknown[] = [];
    const embedded = {
      parent: {
        postMessage: (...args: unknown[]) => parentMessages.push(args),
      },
      location: { origin: "https://room-tba.uplb.tools" },
      postMessage: vi.fn(),
    } as unknown as Window;
    expect(requestApplyToAmis(payload, embedded)).toBe("parent");
    expect(parentMessages).toEqual([
      [{ type: ROOM_TBA_APPLY_AMIS_TYPE, payload }, AMIS_ORIGIN],
    ]);

    const pageMessages: unknown[] = [];
    const standalone = {
      parent: null,
      location: { origin: "http://localhost:4321" },
      postMessage: (...args: unknown[]) => pageMessages.push(args),
    } as unknown as Window;
    expect(requestApplyToAmis(payload, standalone)).toBe("page");
    expect(pageMessages).toEqual([
      [{ type: ROOM_TBA_APPLY_AMIS_TYPE, payload }, "http://localhost:4321"],
    ]);
  });
});
