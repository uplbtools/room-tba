import type { ClassMapValue } from "@lib/types";
import { parseDays, parseScheduleTime } from "@lib/schedule-renderer";
import { normalizeBlockedSlots } from "./blocked-slots.js";
import { CUSTOM_CURRICULUM_KEY } from "./curriculum.js";
import { sectionNaturalKey, type PlannedSection } from "./types.js";

export type SchedulerGroup = {
  key: string;
  year: number;
  sem: string;
  label: string;
  codes: string[];
  slotInfo?: Map<string, unknown>;
  programCode?: string;
};

type SchedulerClassDate = {
  date: string;
  start_time: string;
  end_time: string;
};

type SchedulerClassRow = {
  id: number;
  term_id: number;
  course_code: string;
  section: string;
  type: string;
  roomCode: string;
  course: { course_code: string; title: string };
  class_dates: SchedulerClassDate[];
};

export type SchedulerRawSection = {
  courseCode: string;
  section: string;
  type: string;
  schedule: string;
  roomCode: string;
  courseTitle: string;
};

type SchedulerBuilt = {
  ok?: boolean;
  partial?: boolean;
  reason?: string;
  message?: string;
  codes?: string[];
  unplaced?: string[];
  overlapCount?: number;
  blockedViolationCount?: number;
  blockedMisses?: { courseCode?: string; section?: string; type?: string }[];
  sections?: SchedulerRawSection[];
  rotationPicks?: { key: string; code: string }[];
  search?: { method?: string };
};

type SchedulerRotation = { recent: Record<string, string[]> };

type GradeSimPlannerScheduleApi = {
  groupsForProgram: (programCode: string) => SchedulerGroup[];
  programName?: (programCode: string) => string;
  buildYearSchedule: (options: Record<string, unknown>) => SchedulerBuilt;
  recordRotation?: (
    rotation: SchedulerRotation,
    picks: { key: string; code: string }[],
  ) => void;
};

type UplbProgramRecord = {
  code?: string;
  name?: string;
  majorCourses?: unknown[];
};

type GradeSimGlobals = {
  GradeSimPlannerSchedule?: GradeSimPlannerScheduleApi;
  UPLB_PROGRAMS?: Record<string, UplbProgramRecord>;
  UPLB_CATALOG?: Record<string, unknown>;
  GradeSimAmis?: unknown;
  UPLB_IS_GE?: unknown;
};

export type GradeSimProgramOption = { code: string; name: string };

export type GeneratedScheduleSuccess = {
  ok: true;
  entry: SchedulerGroup;
  sections: PlannedSection[];
  missing: string[];
  overlaps: number;
  blockedMissCount: number;
  blockedMissCodes: string[];
  method: string;
};

export type GeneratedScheduleResult =
  | GeneratedScheduleSuccess
  | { ok: false; message: string };

const SCRIPT_URLS = [
  "/gradesim/curriculum.js",
  "/gradesim/catalog.js",
  "/gradesim/amis-data.js",
  "/gradesim/planner-schedule.js",
];
const ROTATION_SESSION_KEY = "rtba-planner-rotation";

const globals = () => globalThis as unknown as GradeSimGlobals;
let loadPromise: Promise<void> | null = null;

function loadScriptOnce(src: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-gradesim-planner-script="${src}"]`,
    );
    if (existing) {
      resolve();
      return;
    }
    const script = document.createElement("script");
    script.src = src;
    script.async = false;
    script.dataset["gradesimPlannerScript"] = src;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error(`Could not load ${src}`));
    };
    document.head.append(script);
  });
}

/** Load GradeSim's bundled curriculum, catalog, AMIS meeting parser and schedule engine once. */
export function loadGradeSimPlannerEngine(): Promise<void> {
  const state = globals();
  if (
    state.GradeSimPlannerSchedule &&
    state.UPLB_PROGRAMS &&
    state.UPLB_CATALOG &&
    state.GradeSimAmis
  ) {
    return Promise.resolve();
  }
  if (typeof document === "undefined") {
    return Promise.reject(
      new Error("The schedule engine can only load in a browser."),
    );
  }
  if (loadPromise) return loadPromise;
  loadPromise = (async () => {
    for (const src of SCRIPT_URLS) await loadScriptOnce(src);
    const loaded = globals();
    if (!loaded.GradeSimPlannerSchedule || !loaded.UPLB_PROGRAMS) {
      throw new Error("The schedule engine did not initialise.");
    }
  })().catch((error) => {
    loadPromise = null;
    throw error;
  });
  return loadPromise;
}

export function getGradeSimPrograms(): GradeSimProgramOption[] {
  const programs = globals().UPLB_PROGRAMS || {};
  return Object.entries(programs)
    .map(([key, program]) => ({
      code: String(program?.code || key).trim(),
      name: String(program?.name || key).trim(),
    }))
    .filter((program) => program.code && program.name)
    .sort((a, b) => a.name.localeCompare(b.name));
}

function canonicalizeGroups(rawGroups: SchedulerGroup[]): SchedulerGroup[] {
  let majCounter = 0;
  let feCounter = 0;
  return rawGroups.map((group) => {
    const oldInfo = group.slotInfo as Map<string, unknown> | undefined;
    const slotInfo = new Map<string, unknown>();
    const codes: string[] = [];
    for (const rawCode of group.codes || []) {
      const original = String(rawCode || "").trim();
      if (!original) continue;
      const upper = normalizeText(original);
      let code = upper;
      if (/^GE(?:\s+ELECTIVE(?:\b.*)?)?$/.test(upper)) {
        code = "GE";
      } else if (/^HK\s*(?:12\s*(?:\/|OR)\s*13|13)$/.test(upper)) {
        code = "HK 12";
      } else if (/^FE\s+(\d+)$/.test(upper)) {
        feCounter = Math.max(feCounter, Number(upper.replace(/^FE\s+/, "")));
        code = upper;
      } else if (/^MAJ\s+(\d+)$/.test(upper)) {
        majCounter = Math.max(majCounter, Number(upper.replace(/^MAJ\s+/, "")));
        code = upper;
      } else if (/^(?:ELECTIVE|FREE\s+ELECTIVE)(?:\s+\d+)?$/.test(upper)) {
        feCounter += 1;
        code = `FE ${feCounter}`;
      } else if (/^MAJ(?:OR)?(?:\s+ELECTIVE)?$/.test(upper)) {
        majCounter += 1;
        code = `MAJ ${majCounter}`;
      }
      codes.push(code);
      const meta =
        oldInfo?.get(original) ?? oldInfo?.get(upper) ?? oldInfo?.get(code);
      if (meta && !slotInfo.has(code)) slotInfo.set(code, meta);
    }
    return { ...group, codes, slotInfo };
  });
}

export function getProgramGroups(programCode: string): SchedulerGroup[] {
  const engine = globals().GradeSimPlannerSchedule;
  if (!engine || !programCode) return [];
  return canonicalizeGroups(
    engine.groupsForProgram(programCode).filter((group) => Boolean(group?.key)),
  );
}

export type CatalogSubject = { code: string; title: string };

/** Every subject in the bundled UPLB catalog, sorted by course code. */
export function getCatalogSubjects(): CatalogSubject[] {
  const catalog = globals().UPLB_CATALOG || {};
  const subjects: CatalogSubject[] = [];
  for (const [code, raw] of Object.entries(catalog)) {
    const normalized = normalizeText(code);
    if (!normalized) continue;
    const entry =
      raw && typeof raw === "object" ? (raw as { title?: unknown }) : null;
    subjects.push({
      code: normalized,
      title: typeof entry?.title === "string" ? entry.title.trim() : "",
    });
  }
  return subjects.sort((a, b) => a.code.localeCompare(b.code));
}

const compactSubject = (value: string) => value.replace(/[^A-Z0-9]/g, "");

/** Catalog matches for the custom-schedule input, best code matches first. */
export function filterCatalogSubjects(
  subjects: CatalogSubject[],
  query: string,
  limit = 8,
): CatalogSubject[] {
  const needle = normalizeText(query);
  if (!needle) return [];
  const compactNeedle = compactSubject(needle);
  const ranked: { subject: CatalogSubject; rank: number }[] = [];
  for (const subject of subjects) {
    const code = normalizeText(subject.code);
    const title = normalizeText(subject.title);
    const compactCode = compactSubject(code);
    let rank = -1;
    if (code === needle || (compactNeedle && compactCode === compactNeedle)) {
      rank = 0;
    } else if (
      code.startsWith(`${needle} `) ||
      code.startsWith(needle) ||
      (compactNeedle && compactCode.startsWith(compactNeedle))
    ) {
      rank = 1;
    } else if (title.startsWith(needle)) {
      rank = 2;
    } else if (title.includes(needle)) {
      rank = 3;
    } else if (
      compactNeedle.length >= 2 &&
      compactCode.includes(compactNeedle)
    ) {
      rank = 4;
    }
    if (rank >= 0) ranked.push({ subject, rank });
  }
  return ranked
    .sort(
      (a, b) =>
        a.rank - b.rank ||
        a.subject.code.length - b.subject.code.length ||
        a.subject.code.localeCompare(b.subject.code),
    )
    .slice(0, Math.max(0, limit))
    .map((entry) => entry.subject);
}

export function getCatalogTitle(code: string): string {
  const catalog = globals().UPLB_CATALOG || {};
  const entry = catalog[normalizeText(code)] as { title?: unknown } | undefined;
  return typeof entry?.title === "string" ? entry.title : "";
}

function minutesToAmisTime(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${String(hours).padStart(2, "0")}:${String(mins).padStart(2, "0")}`;
}

export function toSchedulerRows(
  rows: ClassMapValue[],
  termId: number,
): SchedulerClassRow[] {
  const out: SchedulerClassRow[] = [];
  for (const row of rows) {
    if (!row.courseCode || !row.section || !row.type) continue;
    const classDates: SchedulerClassDate[] = [];
    for (const text of row.schedule ?? []) {
      const parsed = parseScheduleTime(String(text || "").trim());
      if (!parsed) continue;
      const days = parseDays(parsed.days).map(
        (index) => ["M", "T", "W", "TH", "F", "S"][index],
      );
      for (const day of days) {
        if (!day) continue;
        classDates.push({
          date: day,
          start_time: minutesToAmisTime(parsed.startMinutes),
          end_time: minutesToAmisTime(parsed.endMinutes),
        });
      }
    }
    out.push({
      id: row.id,
      term_id: row.termId ?? termId,
      course_code: row.courseCode,
      section: row.section,
      type: row.type,
      roomCode: row.roomCode ?? "",
      course: { course_code: row.courseCode, title: row.courseTitle ?? "" },
      class_dates: classDates,
    });
  }
  return out;
}

function normalizeText(value: unknown): string {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function readRotationHistory(): SchedulerRotation {
  const rotation: SchedulerRotation = { recent: {} };
  try {
    const raw = globalThis.sessionStorage?.getItem(ROTATION_SESSION_KEY);
    const parsed = raw
      ? (JSON.parse(raw) as { recent?: Record<string, unknown> | null })
      : null;
    const recent = parsed?.recent;
    if (!recent || typeof recent !== "object" || Array.isArray(recent))
      return rotation;
    for (const [key, values] of Object.entries(recent)) {
      if (!Array.isArray(values)) continue;
      const codes = values.map(normalizeText).filter(Boolean).slice(-24);
      if (codes.length) rotation.recent[key] = codes;
    }
  } catch {
    // Session storage is optional.
  }
  return rotation;
}

function writeRotationHistory(rotation: SchedulerRotation): void {
  try {
    const keys = Object.keys(rotation.recent || {});
    if (keys.length) {
      globalThis.sessionStorage?.setItem(
        ROTATION_SESSION_KEY,
        JSON.stringify(rotation),
      );
    }
  } catch {
    // Session storage is optional.
  }
}

export function toPlannedSections(
  sections: SchedulerRawSection[],
  rows: ClassMapValue[],
): PlannedSection[] {
  const byKey = new Map<string, ClassMapValue>();
  for (const row of rows) {
    if (!row.courseCode || !row.section || !row.type) continue;
    byKey.set(
      `${normalizeText(row.courseCode)}::${normalizeText(row.section)}::${normalizeText(row.type)}`,
      row,
    );
  }
  const seen = new Set<string>();
  const out: PlannedSection[] = [];
  for (const section of sections || []) {
    if (!section.courseCode || !section.section || !section.type) continue;
    const row = byKey.get(
      `${normalizeText(section.courseCode)}::${normalizeText(section.section)}::${normalizeText(section.type)}`,
    );
    const planned: PlannedSection = row
      ? {
          courseCode: row.courseCode ?? section.courseCode,
          section: row.section ?? section.section,
          type: row.type ?? section.type,
          schedule: row.schedule?.length ? [...row.schedule] : ["TBA"],
          roomCode: row.roomCode ?? null,
          courseTitle: row.courseTitle ?? section.courseTitle ?? null,
        }
      : {
          courseCode: section.courseCode,
          section: section.section,
          type: section.type,
          schedule: section.schedule ? [section.schedule] : ["TBA"],
          roomCode: section.roomCode || null,
          courseTitle: section.courseTitle || null,
        };
    const key = sectionNaturalKey(planned);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(planned);
  }
  return out;
}

const METHODS: {
  name: string;
  engine?: string;
  strategy?: string;
  ordering: string;
  allowOverlaps: boolean;
}[] = [
  {
    name: "Method 0 (pairwise lookahead, cached)",
    engine: "pairwise",
    ordering: "random",
    allowOverlaps: false,
  },
  {
    name: "Method 1 (randomized BFS)",
    strategy: "bfs",
    ordering: "random",
    allowOverlaps: false,
  },
  {
    name: "Method 2 (randomized DFS)",
    strategy: "dfs",
    ordering: "random",
    allowOverlaps: false,
  },
  {
    name: "Method 3 (most-constrained-first BFS+DFS)",
    strategy: "both",
    ordering: "mrv",
    allowOverlaps: false,
  },
  {
    name: "Method 4 (randomized BFS+DFS, overlaps kept)",
    strategy: "both",
    ordering: "random",
    allowOverlaps: true,
  },
];

function nextPaint(signal?: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    if (signal?.aborted) {
      resolve();
      return;
    }
    if (typeof requestAnimationFrame === "function") {
      requestAnimationFrame(() => resolve());
      return;
    }
    setTimeout(resolve, 0);
  });
}

function quality(result: SchedulerBuilt | null): number {
  return (
    (result?.ok ? 1000 : 0) -
    (result?.partial ? 100 : 0) -
    (result?.overlapCount || 0) * 10 -
    (result?.blockedViolationCount || 0) * 20 -
    (result?.unplaced?.length || 0) * 5
  );
}

/**
 * Generate a randomized, conflict-free schedule for one curriculum group using
 * GradeSim's planner engine. Blocked 15-minute slots become a strong preference
 * for the engine (it avoids them when possible and reports unavoidable misses).
 */
export async function generateRandomizedSchedule({
  termId,
  rows,
  programCode,
  yearKey,
  customCodes = [],
  blockedSlots,
  signal,
  onProgress,
}: {
  termId: number;
  rows: ClassMapValue[];
  programCode: string;
  yearKey: string;
  customCodes?: string[];
  blockedSlots: string[];
  signal?: AbortSignal;
  onProgress?: (fraction: number) => void;
}): Promise<GeneratedScheduleResult> {
  const canceled = (): GeneratedScheduleResult => ({
    ok: false,
    message: "Schedule generation was canceled.",
  });
  const report = (fraction: number) => {
    if (signal?.aborted) return;
    onProgress?.(Math.max(0, Math.min(1, fraction)));
  };
  if (signal?.aborted) return canceled();
  report(0.04);
  await loadGradeSimPlannerEngine();
  if (signal?.aborted) return canceled();
  report(0.12);
  const state = globals();
  const engine = state.GradeSimPlannerSchedule;
  if (!engine)
    return { ok: false, message: "The schedule engine is unavailable." };
  const isCustom = yearKey === CUSTOM_CURRICULUM_KEY;
  let groups: SchedulerGroup[];
  let entry: SchedulerGroup | undefined;
  if (isCustom) {
    const codes = [
      ...new Set(
        customCodes
          .map(normalizeText)
          .filter((code) => code && !/^\d+$/.test(code)),
      ),
    ].slice(0, 24);
    if (!codes.length) {
      return {
        ok: false,
        message: "Add at least one subject to your own schedule first.",
      };
    }
    entry = {
      key: CUSTOM_CURRICULUM_KEY,
      year: 1,
      sem: "1",
      label: "Your own schedule",
      codes,
      slotInfo: new Map(),
      programCode: normalizeText(programCode),
    };
    groups = [entry];
  } else {
    groups = getProgramGroups(programCode);
    entry = groups.find((group) => group.key === yearKey);
  }
  if (!entry)
    return { ok: false, message: "Choose a program and year/semester first." };
  const classes = toSchedulerRows(rows, termId);
  if (!classes.length)
    return {
      ok: false,
      message:
        "No classes loaded for this term. Refresh classes from AMIS or choose another term.",
    };
  const blocked = normalizeBlockedSlots(blockedSlots);
  const excludeCodes = new Set(
    groups.flatMap((group) =>
      (group.codes || []).map((code) => normalizeText(code)),
    ),
  );
  const rotation = readRotationHistory();
  let built: SchedulerBuilt | null = null;
  let fallback: SchedulerBuilt | null = null;
  report(0.2);
  await nextPaint(signal);
  if (signal?.aborted) return canceled();
  let methodIndex = 0;
  for (const method of METHODS) {
    if (signal?.aborted) return canceled();
    report(0.22 + (methodIndex / METHODS.length) * 0.62);
    await nextPaint(signal);
    if (signal?.aborted) return canceled();
    const candidate = engine.buildYearSchedule({
      yearKey,
      groups,
      excludeCodes,
      classes,
      catalog: state.UPLB_CATALOG || {},
      term: termId,
      rng: Math.random,
      strategy: method.strategy,
      ordering: method.ordering,
      engine: method.engine || "tree",
      timeBudgetMs: 3000,
      allowOverlaps: method.allowOverlaps,
      rotation,
      blockedSlots: blocked,
    });
    if (signal?.aborted) return canceled();
    const blockedClear =
      !blocked.length || (candidate?.blockedViolationCount || 0) === 0;
    if (
      candidate?.ok &&
      !candidate.partial &&
      (candidate.overlapCount || 0) === 0 &&
      blockedClear
    ) {
      built = candidate;
      report(0.86);
      await nextPaint(signal);
      if (signal?.aborted) return canceled();
      break;
    }
    if (!fallback || quality(candidate) > quality(fallback))
      fallback = candidate;
    methodIndex += 1;
    report(0.22 + (methodIndex / METHODS.length) * 0.62);
    await nextPaint(signal);
    if (signal?.aborted) return canceled();
  }
  if (signal?.aborted) return canceled();
  built = built || fallback;
  if (!built?.ok) {
    return {
      ok: false,
      message:
        built?.message ||
        "Could not build a schedule for that program and semester.",
    };
  }
  report(0.92);
  if (built.rotationPicks?.length && engine.recordRotation) {
    engine.recordRotation(rotation, built.rotationPicks);
    writeRotationHistory(rotation);
  }
  const missing = [
    ...new Set((built.unplaced || []).map(normalizeText).filter(Boolean)),
  ];
  const blockedMissCount = Number(built.blockedViolationCount) || 0;
  const blockedMissCodes = [
    ...new Set(
      (built.blockedMisses || [])
        .map((item) => normalizeText(item.courseCode))
        .filter(Boolean),
    ),
  ];
  const sections = toPlannedSections(built.sections || [], rows);
  if (!sections.length)
    return { ok: false, message: "The schedule engine placed no sections." };
  report(0.98);
  await nextPaint(signal);
  if (signal?.aborted) return canceled();
  return {
    ok: true,
    entry,
    sections,
    missing,
    overlaps: Number(built.overlapCount) || 0,
    blockedMissCount,
    blockedMissCodes,
    method: built.search?.method || "",
  };
}
