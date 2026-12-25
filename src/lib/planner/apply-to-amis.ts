import { findConflicts } from "./conflicts.js";
import { formatMinutesRange } from "./format.js";
import type { PlannedSection, PlannerPlan } from "./types.js";

export const AMIS_ORIGIN = "https://amis.uplb.edu.ph";
export const ROOM_TBA_APPLY_AMIS_TYPE = "ROOM_TBA_APPLY_AMIS";

export type ApplyCourse = {
  courseCode: string;
  lectureSection: string | null;
  childSection: string | null;
  sections: string[];
};

export type ApplyPayload = {
  active: true;
  status: "applying";
  term: number;
  courses: ApplyCourse[];
  pendingCourses: ApplyCourse[];
  startedAt: number;
};

export type ApplyValidation =
  | { ok: true }
  | { ok: false; title: string; message: string };

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const normalize = (value: string | null | undefined) =>
  (value ?? "").trim().replace(/\s+/g, " ").toUpperCase();

/**
 * Group planned sections by course the way AMIS applies them: one enrollment
 * unit per course with its lecture section, child lab/recit and full section
 * list. Stale sections from a previous term import are never applied.
 */
export function buildApplyCourses(sections: PlannedSection[]): ApplyCourse[] {
  const byCourse = new Map<string, ApplyCourse>();
  for (const section of sections) {
    if (!section || section.stale) continue;
    const courseCode = normalize(section.courseCode);
    const sectionName = normalize(section.section);
    const type = normalize(section.type || "LEC");
    if (!courseCode || !sectionName) continue;
    let entry = byCourse.get(courseCode);
    if (!entry) {
      entry = {
        courseCode,
        lectureSection: null,
        childSection: null,
        sections: [],
      };
      byCourse.set(courseCode, entry);
    }
    if (!entry.sections.includes(sectionName)) {
      entry.sections.push(sectionName);
    }
    if (type === "LEC" || !entry.lectureSection) {
      if (type === "LEC") {
        if (
          entry.lectureSection &&
          entry.lectureSection !== sectionName &&
          !entry.childSection
        ) {
          entry.childSection = entry.lectureSection;
        }
        entry.lectureSection = sectionName;
      } else if (!entry.lectureSection) {
        entry.lectureSection = sectionName;
      } else if (!entry.childSection && sectionName !== entry.lectureSection) {
        entry.childSection = sectionName;
      }
    } else if (!entry.childSection && sectionName !== entry.lectureSection) {
      entry.childSection = sectionName;
    }
  }
  return [...byCourse.values()];
}

/** Hard checks before opening the Apply to AMIS confirmation dialog. */
export function validateApplySections(
  sections: PlannedSection[],
): ApplyValidation {
  const ready = sections.filter(
    (section) =>
      !section.stale &&
      normalize(section.courseCode) &&
      normalize(section.section),
  );
  if (ready.length === 0) {
    return {
      ok: false,
      title: "Nothing to apply",
      message:
        "Add at least one scheduled course to your plan before applying it to AMIS.",
    };
  }
  const conflicts = findConflicts(ready);
  const first = conflicts[0];
  if (first) {
    const { a, b } = first;
    const day = WEEKDAYS[a.dayIndex] ?? "";
    const range = formatMinutesRange(
      Math.max(a.startMin, b.startMin),
      Math.min(a.endMin, b.endMin),
    );
    return {
      ok: false,
      title: "Schedule needs attention",
      message: `${a.courseCode} ${a.section} overlaps ${b.courseCode} ${b.section} in your planner on ${day} (${range}). Create a valid, non-conflicting planner schedule before applying. Courses already in AMIS are not treated as conflicts.`,
    };
  }
  return { ok: true };
}

/** Payload understood by GradeSim's AMIS parent / standalone content script. */
export function buildApplyPayload(
  plan: PlannerPlan | null | undefined,
  sections: PlannedSection[] = plan?.sections ?? [],
  now: number = Date.now(),
): ApplyPayload | null {
  if (!plan || !Number.isFinite(plan.termId) || plan.termId <= 0) return null;
  const courses = buildApplyCourses(sections);
  if (courses.length === 0) return null;
  const pendingCourses = courses.map((course) => ({
    ...course,
    sections: [...course.sections],
  }));
  return {
    active: true,
    status: "applying",
    term: plan.termId,
    courses,
    pendingCourses,
    startedAt: now,
  };
}

/**
 * Send the apply request:
 * - embedded inside AMIS: post to the AMIS parent, where GradeSim's
 *   `ROOM_TBA_APPLY_AMIS` handler validates the login and runs the apply;
 * - standalone: post to this page for GradeSim's Room TBA content script.
 */
export function requestApplyToAmis(
  payload: ApplyPayload,
  target: Window = window,
): "parent" | "page" {
  const message = { type: ROOM_TBA_APPLY_AMIS_TYPE, payload };
  if (target.parent && target.parent !== target) {
    target.parent.postMessage(message, AMIS_ORIGIN);
    return "parent";
  }
  target.postMessage(message, target.location.origin);
  return "page";
}
