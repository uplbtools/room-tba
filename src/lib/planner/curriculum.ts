import type { PlannedSection } from "./types.js";
import type { SchedulerGroup } from "./gradesim-engine.js";

export const CUSTOM_CURRICULUM_KEY = "__custom__";
export const PLANNER_CURRICULUM_KEY = "rtba-planner-curriculum";
export const PLANNER_CUSTOM_SUBJECTS_KEY = "rtba-planner-custom-subjects";
export const PLANNER_GENERATED_KEY = "rtba-planner-generated-schedule";

export function normalizeTextCode(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export function baseTextCode(value: string | null | undefined): string {
  return normalizeTextCode(value)
    .replace(/\s*\(\d+\)$/, "")
    .trim()
    .replace(/^([A-Z]+)(\d)/, "$1 $2");
}

/** "HK 12 or 13" -> ["HK 12"], "KAS 1 / HIST 1" -> ["KAS 1", "HIST 1"]. */
export function expandCurriculumToken(token: string): string[] {
  const text = baseTextCode(token);
  if (!text) return [];
  if (/^GE(?:\s+ELECTIVE)?$/.test(text)) return ["GE"];
  if (/^(?:ELECTIVE|FREE ELECTIVE)$/.test(text)) return [text];
  if (/^HK\s*13$/.test(text)) return [];
  if (/^HK\s*12\s*(?:OR|\/)\s*13$/i.test(text)) return ["HK 12"];
  const parts = text
    .split(/\s*\/\s*|\s+OR\s+/i)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length <= 1) return [text];
  const prefix = parts[0]?.split(/\s+/)[0];
  if (!prefix) return [text];
  return parts
    .map((part) =>
      /^\d/.test(part) ? baseTextCode(`${prefix} ${part}`) : baseTextCode(part),
    )
    .filter((code) => code && !/^\d+$/.test(code) && code !== "HK 13");
}

export function isRoleToken(code: string): boolean {
  return (
    /^GE(?:\s+ELECTIVE)?$/i.test(code) ||
    /^(?:ELECTIVE|FREE ELECTIVE)$/i.test(code) ||
    /^FE(?:\s*\d+)?$/i.test(code) ||
    /^MAJ(?:\s*\d+)?$/i.test(code)
  );
}

/** Role placeholders read naturally in the sidebar chips. */
export function curriculumChipLabel(code: string): string {
  if (/^GE(?:\s+ELECTIVE)?$/.test(code)) return "GE Elective";
  return code;
}

export type CurriculumChip = { code: string; role: boolean };

/** Subject chips for the selected curriculum group, or every group when showing all. */
export function curriculumChipsFor(
  groups: SchedulerGroup[],
  yearKey: string,
  showAllSubjects: boolean,
): CurriculumChip[] {
  if (!groups.length || !yearKey || yearKey === CUSTOM_CURRICULUM_KEY)
    return [];
  const entry = groups.find((group) => group.key === yearKey);
  const tokens = showAllSubjects
    ? [...new Set(groups.flatMap((group) => group.codes || []))]
    : (entry?.codes ?? []);
  const codes = tokens.flatMap((token) => expandCurriculumToken(token));
  return [...new Set(codes)].map((code) => ({ code, role: isRoleToken(code) }));
}

export type GeneratedUnit = {
  courseCode: string;
  displaySection: string;
  schedules: string[];
  sections: PlannedSection[];
};

/** Merge lecture/lab/recit rows of a generated schedule into one row per subject. */
export function generatedUnitsFor(sections: PlannedSection[]): GeneratedUnit[] {
  const byCourse = new Map<string, PlannedSection[]>();
  for (const section of sections || []) {
    const code = normalizeTextCode(section.courseCode);
    if (!code) continue;
    const list = byCourse.get(code);
    if (list) list.push(section);
    else byCourse.set(code, [section]);
  }
  return [...byCourse.entries()].map(([courseCode, unitSections]) => {
    const lecture = unitSections.find(
      (section) => normalizeTextCode(section.type) === "LEC",
    );
    const child = lecture
      ? unitSections.find(
          (section) =>
            normalizeTextCode(section.section) !==
            normalizeTextCode(lecture.section),
        )
      : undefined;
    const display =
      child?.section ?? lecture?.section ?? unitSections[0]?.section ?? "";
    const schedules = [
      ...new Set(
        unitSections
          .flatMap((section) => section.schedule ?? [])
          .map((value) => String(value || "").trim())
          .filter(Boolean),
      ),
    ];
    return {
      courseCode,
      displaySection: display,
      schedules,
      sections: unitSections.map((section) => ({
        ...section,
        schedule: [...(section.schedule ?? [])],
      })),
    };
  });
}
