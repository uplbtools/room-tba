import { describe, expect, test, vi } from "vitest";
import {
  AMIS_ORIGIN,
  buildApplyCourses,
  buildApplyPayload,
  requestAmisApply,
  requestAmisAuthStatus,
  requestApplyToAmis,
  ROOM_TBA_AMIS_AUTH_CHECK_TYPE,
  ROOM_TBA_AMIS_AUTH_RESULT_TYPE,
  ROOM_TBA_APPLY_AMIS_TYPE,
  ROOM_TBA_APPLY_RESULT_TYPE,
  ROOM_TBA_APPLY_STATUS_TYPE,
  translateApplySection,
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

  test("maps Room TBA section aliases back to AMIS names and keeps real labs", () => {
    const cases: [string, string, string, string][] = [
      ["ECON 11", "W-3R", "RCT", "W-3R"],
      ["ECON 11", "B-1R", "RECIT", "B-1R"],
      ["ABE 52", "B-1C", "CPT", "B1C"],
      ["ABE 52", "B-2C", "CPT", "B2C"],
      ["FBS 240", "TBA-1L", "LAB", "TBA1"],
      ["CHEM 192", "EF1-1L", "LAB", "EF1L"],
      ["VPHY 243", "TBA1-1L", "LAB", "TBA"],
      ["BMS 302", "TBA1L-1L", "LAB", "TBA"],
      ["CMSC 173", "EF-5L", "LAB", "EF-5L"],
      ["CMSC 128", "AB-1L", "LAB", "AB-1L"],
      ["CHEM 18.1", "1L", "LAB", "1L"],
      ["MATH 27", "B-2", "LEC", "B-2"],
    ];
    for (const [course, section, type, expected] of cases) {
      expect(translateApplySection(course, section, type)).toBe(expected);
    }
  });

  test("builds Apply courses with original AMIS section names and dotted codes", () => {
    const payload = buildApplyPayload(
      plan([
        section({ courseCode: "ABE 52", section: "B", type: "LEC" }),
        section({ courseCode: "ABE 52", section: "B-1C", type: "CPT" }),
        section({ courseCode: "FBS 240", section: "TBA", type: "LEC" }),
        section({ courseCode: "FBS 240", section: "TBA-1L", type: "LAB" }),
        section({ courseCode: "VPHY 243", section: "TBA1", type: "LEC" }),
        section({ courseCode: "VPHY 243", section: "TBA1-1L", type: "LAB" }),
        section({ courseCode: "CHEM 32.1", section: "A", type: "LEC" }),
        section({ courseCode: "ENSC 10.1", section: "B", type: "LEC" }),
        section({ courseCode: "CMSC 173", section: "EF", type: "LEC" }),
        section({ courseCode: "CMSC 173", section: "EF-5L", type: "LAB" }),
      ]),
    );
    expect(payload).not.toBeNull();
    expect(payload?.courses).toEqual([
      expect.objectContaining({
        courseCode: "ABE 52",
        lectureSection: "B",
        childSection: "B1C",
        sections: ["B", "B1C"],
      }),
      expect.objectContaining({
        courseCode: "FBS 240",
        lectureSection: "TBA",
        childSection: "TBA1",
        sections: ["TBA", "TBA1"],
      }),
      expect.objectContaining({
        courseCode: "VPHY 243",
        lectureSection: "TBA1",
        childSection: "TBA",
        sections: ["TBA1", "TBA"],
      }),
      expect.objectContaining({ courseCode: "CHEM 32.1", sections: ["A"] }),
      expect.objectContaining({ courseCode: "ENSC 10.1", sections: ["B"] }),
      expect.objectContaining({
        courseCode: "CMSC 173",
        lectureSection: "EF",
        childSection: "EF-5L",
        sections: ["EF", "EF-5L"],
      }),
    ]);
    expect(
      validateApplySections([
        section({ courseCode: "CHEM 32.1", section: "A", type: "LEC" }),
        section({
          courseCode: "ENSC 10.1",
          section: "B",
          type: "LEC",
          schedule: ["T 07:00AM-08:00AM"],
        }),
      ]).ok,
    ).toBe(true);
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

  function fakeWindow() {
    const target = new EventTarget();
    let listeners = 0;
    const add = target.addEventListener.bind(target);
    const remove = target.removeEventListener.bind(target);
    const location = { origin: "https://room-tba.uplb.tools" };
    const posted: [unknown, unknown][] = [];
    return {
      location,
      posted,
      parent: null,
      postMessage(message: unknown, origin: unknown) {
        posted.push([message, origin]);
      },
      addEventListener(
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | AddEventListenerOptions,
      ) {
        listeners += 1;
        add(type, listener, options);
      },
      removeEventListener(
        type: string,
        listener: EventListenerOrEventListenerObject | null,
        options?: boolean | EventListenerOptions,
      ) {
        listeners -= 1;
        remove(type, listener, options);
      },
      receive(data: unknown, origin = location.origin) {
        target.dispatchEvent(new MessageEvent("message", { data, origin }));
      },
      listenerCount() {
        return listeners;
      },
    };
  }

  test("auth preflight resolves, times out and removes its listener", async () => {
    const loggedIn = fakeWindow();
    const pending = requestAmisAuthStatus({
      target: loggedIn as unknown as Window,
      requestId: "auth-1",
      timeoutMs: 100,
    });
    expect(loggedIn.posted).toEqual([
      [
        {
          type: ROOM_TBA_AMIS_AUTH_CHECK_TYPE,
          requestId: "auth-1",
          runId: "auth-1",
        },
        loggedIn.location.origin,
      ],
    ]);
    loggedIn.receive({
      type: "ROOM_TBA_AMIS_AUTH_RESULT",
      requestId: "auth-1",
      ok: true,
      loggedIn: true,
    });
    await expect(pending).resolves.toMatchObject({ ok: true, loggedIn: true });
    expect(loggedIn.listenerCount()).toBe(0);

    const timedOut = fakeWindow();
    const result = await requestAmisAuthStatus({
      target: timedOut as unknown as Window,
      requestId: "auth-2",
      timeoutMs: 5,
      missingBridge: true,
    });
    expect(result).toMatchObject({
      ok: false,
      loggedIn: false,
      timedOut: true,
      missingBridge: true,
    });
    expect(timedOut.listenerCount()).toBe(0);
  });

  test("identifies a disconnected older GradeSim bridge without replaying Apply", async () => {
    const target = fakeWindow();
    const pending = requestAmisApply(buildApplyPayload(plan([section()]))!, {
      target: target as unknown as Window,
      requestId: "stale-extension",
    });
    target.receive({
      type: "ROOM_TBA_APPLY_AMIS_RESULT",
      requestId: "stale-extension",
      ok: false,
      status: "failed",
      error: "Reload the planner and check GradeSim.",
    });
    await expect(pending).resolves.toMatchObject({
      ok: false,
      code: "BRIDGE_UNREACHABLE",
    });
    expect(target.posted).toHaveLength(1);
    expect(target.listenerCount()).toBe(0);
  });

  test("apply request resolves on result and cleans up on timeout", async () => {
    const payload = buildApplyPayload(plan([section()]))!;
    const answered = fakeWindow();
    const pending = requestAmisApply(payload, {
      target: answered as unknown as Window,
      requestId: "apply-1",
      stepTimeoutMs: 100,
    });
    expect(answered.posted[0]?.[0]).toMatchObject({
      type: ROOM_TBA_APPLY_AMIS_TYPE,
      requestId: "apply-1",
      payload,
    });
    answered.receive({
      type: "ROOM_TBA_APPLY_AMIS_RESULT",
      requestId: "apply-1",
      ok: true,
      status: "success",
      message: "Applied.",
    });
    await expect(pending).resolves.toMatchObject({
      ok: true,
      status: "success",
      message: "Applied.",
    });
    expect(answered.listenerCount()).toBe(0);

    const timedOut = fakeWindow();
    const result = await requestAmisApply(payload, {
      target: timedOut as unknown as Window,
      requestId: "apply-2",
      stepTimeoutMs: 5,
      totalTimeoutMs: 30,
    });
    expect(result).toMatchObject({
      ok: false,
      status: "timeout",
      runId: "apply-2",
      timedOut: true,
    });
    expect(timedOut.listenerCount()).toBe(0);
  });

  test("round-trips all conjoined alias families, preserves numeric labs and accepts dotted codes", () => {
    const cases: [string, string, string, string][] = [
      ["ABE 52", "B-1C", "CPT", "B1C"],
      ["ABE 52", "B-2C", "CPT", "B2C"],
      ["ABE 62", "D-1C", "CPT", "D1C"],
      ["ABE 62", "D-2C", "CPT", "D2C"],
      ["ABE 77", "AB-1C", "CPT", "AB1C"],
      ["ABE 77", "AB-2C", "CPT", "AB2C"],
      ["ABSE 162", "V-1C", "CPT", "V1C"],
      ["CE 133", "CD-1C", "CPT", "CD1C"],
      ["CE 133", "CD-2C", "CPT", "CD2C"],
      ["FPPS 183", "AB-1C", "CPT", "AB1C"],
      ["FPPS 183", "CD1-1C", "CPT", "CD11C"],
      ["FPPS 183", "CD2-1C", "CPT", "CD21C"],
      ["FPPS 183", "GH-1C", "CPT", "GH1C"],
      ["FPPS 183", "UV1-1C", "CPT", "UV1C"],
      ["ME 45", "CD-1C", "CPT", "CD1C"],
      ["ME 45", "CD-2C", "CPT", "CD2C"],
      ["DEVC 30", "UV1-1R", "RCT", "UV11R"],
      ["DEVC 30", "UV1-2R", "RCT", "UV12R"],
      ["DEVC 50", "CD1-1R", "RCT", "CD11R"],
      ["FBS 240", "TBA-1L", "LAB", "TBA1"],
      ["FBS 242", "TBA-1L", "LAB", "TBA1"],
      ["FBS 242", "TBA-2L", "LAB", "TBA2"],
      ["VEPI 225", "TBA-1L", "LAB", "TBA1"],
      ["VMCB 227", "TBA-1L", "LAB", "TBA1"],
      ["VPAR 236", "TBA-1L", "LAB", "TBA1"],
      ["VPH 224", "TBA-1L", "LAB", "TBA1"],
      ["VPTH 223", "TBA-1L", "LAB", "TBA1"],
      ["CHEM 192", "EF1-1L", "LAB", "EF1L"],
      ["CHEM 192", "EF2-1L", "LAB", "EF2L"],
      ["VMED 311", "TBA-1L", "LAB", "TBAL"],
      ["VMED 312", "TBA-1L", "LAB", "TBAL"],
      ["VPHY 243", "TBA1-1L", "LAB", "TBA"],
      ["BMS 302", "TBA1L-1L", "LAB", "TBA"],
      ["VEPI 226", "TB-1L", "LAB", "TBA"],
      ["CMSC 173", "EF-5L", "LAB", "EF-5L"],
      ["CMSC 128", "AB-1L", "LAB", "AB-1L"],
      ["CMSC 173", "EF", "LEC", "EF"],
      ["ABE 53", "AB1L", "LAB", "AB1L"],
      ["CHEM 18.1", "1L", "LAB", "1L"],
      ["CHEM 18.1", "9L", "LAB", "9L"],
      ["CHEM 18.1", "10L", "LAB", "10L"],
      ["CHEM 18.1", "13L", "LAB", "13L"],
      ["CHEM 18.1", "16L", "LAB", "16L"],
      ["CHEM 32.1", "A", "LEC", "A"],
      ["ENSC 10.1", "B", "LEC", "B"],
      ["BA 114.2", "C", "LEC", "C"],
    ];
    for (const [course, alias, type, original] of cases) {
      expect(translateApplySection(course, alias, type)).toBe(original);
    }
    // Without a known course/type, dashed compact children still invert while
    // real hyphenated labs and numeric-only labs stay untouched.
    expect(translateApplySection("ABE 52", "B-2C", "")).toBe("B2C");
    expect(translateApplySection("FPPS 183", "CD1-1C", "")).toBe("CD11C");
    expect(translateApplySection("CMSC 173", "EF-5L", "")).toBe("EF-5L");
    expect(translateApplySection("CHEM 18.1", "10L", "")).toBe("10L");
  });

  test("deduplicates AMIS sections by term/course/section/type and pairs components explicitly", () => {
    const sections = [
      section({ courseCode: "ABE 52", section: "B2C", type: "CPT" }),
      section({ courseCode: "ABE 52", section: "B", type: "LEC" }),
      section({ courseCode: "ABE 52", section: "B-2C", type: "CPT" }),
      section({ courseCode: "ABE 52", section: "B2C", type: "CPT" }),
      section({ courseCode: "FBS 240", section: "TBA1", type: "LAB" }),
      section({ courseCode: "FBS 240", section: "TBA", type: "LEC" }),
    ];
    expect(buildApplyCourses(sections, 1262)).toEqual([
      {
        courseCode: "ABE 52",
        lectureSection: "B",
        childSection: "B2C",
        sections: ["B2C", "B"],
      },
      {
        courseCode: "FBS 240",
        lectureSection: "TBA",
        childSection: "TBA1",
        sections: ["TBA1", "TBA"],
      },
    ]);
  });

  test("rejects stale, empty, malformed and invalid-term plans before confirmation", () => {
    expect(validateApplySections([])).toMatchObject({
      ok: false,
      title: "Nothing to apply",
    });
    expect(validateApplySections([section()], 0)).toMatchObject({
      ok: false,
      title: "Choose a term first",
    });
    const stale = validateApplySections([
      section(),
      section({ courseCode: "MATH 27", section: "B-2", stale: true }),
    ]);
    expect(stale).toMatchObject({ ok: false, title: "Stale plan" });
    if (!stale.ok)
      expect(stale.message).toContain("Refresh or rebuild the plan");
    const malformed = validateApplySections([
      section({ courseCode: "bad code!!", section: "A" }),
    ]);
    expect(malformed).toMatchObject({
      ok: false,
      title: "Schedule needs attention",
    });
  });

  test("strict origin/runId correlation and explicit auth failure statuses", async () => {
    for (const status of [
      "not_logged_in",
      "wrong_route",
      "session_expired",
    ] as const) {
      const target = fakeWindow();
      const pending = requestAmisAuthStatus({
        target: target as unknown as Window,
        requestId: `auth-${status}`,
        timeoutMs: 100,
      });
      // Wrong origin, missing correlation and stale runId are ignored.
      target.receive(
        {
          type: ROOM_TBA_AMIS_AUTH_RESULT_TYPE,
          requestId: `auth-${status}`,
          ok: true,
          loggedIn: true,
        },
        "https://evil.example",
      );
      target.receive({
        type: ROOM_TBA_AMIS_AUTH_RESULT_TYPE,
        ok: false,
        loggedIn: false,
        status,
      });
      target.receive({
        type: ROOM_TBA_AMIS_AUTH_RESULT_TYPE,
        requestId: "stale-run",
        ok: true,
        loggedIn: true,
      });
      target.receive({
        type: ROOM_TBA_AMIS_AUTH_RESULT_TYPE,
        requestId: `auth-${status}`,
        runId: `auth-${status}`,
        ok: false,
        loggedIn: status === "wrong_route",
        status,
        code: status.toUpperCase(),
      });
      await expect(pending).resolves.toMatchObject({
        ok: status === "wrong_route",
        loggedIn: status === "wrong_route",
        status,
        code: status.toUpperCase(),
        runId: `auth-${status}`,
      });
      expect(target.listenerCount()).toBe(0);
    }
  });

  test("apply timeout, partial quarantine result, and bridge failure carry failure codes", async () => {
    const payload = buildApplyPayload(plan([section()]))!;
    const partial = fakeWindow();
    const pending = requestAmisApply(payload, {
      target: partial as unknown as Window,
      requestId: "apply-partial",
      stepTimeoutMs: 100,
    });
    partial.receive({
      type: ROOM_TBA_APPLY_RESULT_TYPE,
      requestId: "apply-partial",
      runId: "apply-partial",
      ok: false,
      status: "partial",
      code: "PARTIAL_APPLY",
      message: "New schedule application done.",
      error: "1 quarantined",
      failedItems: [
        null,
        {},
        { courseCode: "  " },
        { courseCode: 1234 },
        {
          courseCode: "CHEM 192",
          section: "EF1L",
          reason: "Add control missing",
        },
      ],
    });
    await expect(pending).resolves.toMatchObject({
      ok: false,
      status: "partial",
      code: "PARTIAL_APPLY",
      runId: "apply-partial",
      failedItems: [
        {
          courseCode: "CHEM 192",
          section: "EF1L",
          reason: "Add control missing",
        },
      ],
    });

    // Progress messages keep the run alive; real timeout reports APPLY_TIMEOUT.
    const timeoutTarget = fakeWindow();
    const timeoutPromise = requestAmisApply(payload, {
      target: timeoutTarget as unknown as Window,
      requestId: "apply-progress-timeout",
      stepTimeoutMs: 25,
      totalTimeoutMs: 60,
    });
    timeoutTarget.receive({
      type: ROOM_TBA_APPLY_STATUS_TYPE,
      requestId: "apply-progress-timeout",
      runId: "apply-progress-timeout",
      status: "removing",
      active: true,
      ok: true,
    });
    await expect(timeoutPromise).resolves.toMatchObject({
      ok: false,
      status: "timeout",
      code: "APPLY_TIMEOUT",
      timedOut: true,
      runId: "apply-progress-timeout",
    });
    expect(timeoutTarget.listenerCount()).toBe(0);
  });
});
