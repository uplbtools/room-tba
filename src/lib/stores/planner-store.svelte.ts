import {
  offeringGroupKey,
  parentLectureSection,
  resolveParentLecture,
} from "../class-offering-groups.js";
import { findConflicts } from "../planner/conflicts.js";
import {
  mergePlannerState,
  parsePlanner,
  serializePlanner,
} from "../planner/persist.js";
import { sectionNaturalKey } from "../planner/types.js";
import type { PlannedSection, PlannerPlan } from "../planner/types.js";
import type { ClassMapValue } from "@lib/types";
import { PLANNER_HISTORY_LS_KEY, PLANNER_LS_KEY } from "./store-types.js";

function rowToPlannedSection(row: ClassMapValue): PlannedSection | null {
  if (!row.courseCode || !row.section || !row.type) return null;
  return {
    courseCode: row.courseCode,
    section: row.section,
    type: row.type,
    schedule: row.schedule ?? ["TBA"],
    roomCode: row.roomCode ?? null,
    courseTitle: row.courseTitle ?? null,
  };
}

/** Case and spacing differ across AMIS rows ("TAEKWONDO" vs "Taekwondo"). */
function normalizeTitle(title: string | null | undefined): string | null {
  const t = title?.trim().replace(/\s+/g, " ").toLowerCase();
  return t ? t : null;
}

const MAX_HK_ENTRIES = 2;

function normalizeHkCode(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function isHkCourse(code: string | null | undefined): boolean {
  return /^HK(?:\s|$)/.test(normalizeHkCode(code));
}

function hkEntryKeys(
  sections: { courseCode?: string | null; section?: string | null }[],
) {
  const keys = new Set<string>();
  for (const section of sections) {
    if (!isHkCourse(section.courseCode)) continue;
    const code = normalizeHkCode(section.courseCode);
    const name = normalizeHkCode(section.section);
    if (code && name) keys.add(`${code}::${name}`);
  }
  return keys;
}

function hkLimitExceededAfter(
  baseSections: { courseCode?: string | null; section?: string | null }[],
  rows: { courseCode?: string | null; section?: string | null }[],
): boolean {
  const keys = hkEntryKeys(baseSections);
  for (const row of rows) {
    if (!isHkCourse(row.courseCode)) continue;
    const code = normalizeHkCode(row.courseCode);
    const name = normalizeHkCode(row.section);
    if (code && name) keys.add(`${code}::${name}`);
  }
  return keys.size > MAX_HK_ENTRIES;
}

// ---- Planner undo/redo (ported from GradeSim's planner history) ------------
// Snapshots are the serialized `room-tba-planner` localStorage value. Plan
// structure changes (sections added/removed/swapped/generated) become undo
// entries; metadata refreshes (schedule/room/title/stale), notes, tab picks
// and plan renames follow the latest snapshot silently.
const HISTORY_LIMIT = 50;

function normalizeHistoryText(value: string | null | undefined): string {
  return String(value ?? "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

function compactHistoryKey(value: string | null | undefined): string {
  return normalizeHistoryText(value).replace(/[^A-Z0-9]/g, "");
}

export function plannerStructureSignature(raw: string | null): string {
  if (raw == null) return "";
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return String(raw);
  }
  if (!parsed || typeof parsed !== "object") return String(raw);
  const plans = (parsed as { plans?: unknown }).plans;
  if (!Array.isArray(plans)) return String(raw);
  return plans
    .filter(
      (plan): plan is PlannerPlan =>
        !!plan &&
        typeof plan === "object" &&
        Array.isArray((plan as PlannerPlan).sections) &&
        (plan as PlannerPlan).sections.some(
          (section) => section && typeof section === "object",
        ),
    )
    .map((plan) => {
      const term = String(plan.termId ?? "");
      const sections = plan.sections
        .filter((section) => section && typeof section === "object")
        .map((section) => {
          const code = normalizeHistoryText(section.courseCode);
          return `${code}|${compactHistoryKey(section.section)}|${normalizeHistoryText(section.type || "LEC")}`;
        });
      return `${String(plan.id ?? "")}@${term}:${sections.join(",")}`;
    })
    .join("||");
}

export class PlannerStore {
  plans = $state<PlannerPlan[]>([]);
  activePlanIdByTerm = $state<Record<string, string>>({});
  onChange: (() => void) | null = null;
  undoStack = $state<string[]>([]);
  redoStack = $state<string[]>([]);
  canUndo = $derived(this.undoStack.length > 0);
  canRedo = $derived(this.redoStack.length > 0);
  private _hydrated = false;
  private _historyReady = false;
  private _lastSnapshot: string | null = null;
  private _batchDepth = 0;
  private _batchStart: string | null = null;
  private _latestBatchRaw: string | null = null;

  constructor(private getActiveTermId: () => number | null) {}

  activeTermId = $derived.by(() => this.getActiveTermId());

  plansForTerm = $derived(
    this.plans.filter((plan) => plan.termId === this.activeTermId),
  );

  activePlan = $derived.by(() => {
    if (this.activeTermId == null) return null;
    const activeId = this.activePlanIdByTerm[String(this.activeTermId)];
    return (
      this.plansForTerm.find((plan) => plan.id === activeId) ??
      this.plansForTerm[0] ??
      null
    );
  });

  /** offeringGroupKey(courseCode, section) for every offering in the active plan. */
  addedKeys = $derived(
    new Set(
      (this.activePlan?.sections ?? [])
        .map((s) => offeringGroupKey(s.courseCode, s.section))
        .filter((key): key is string => key !== null),
    ),
  );

  conflicts = $derived(findConflicts(this.activePlan?.sections ?? []));

  init = () => {
    if (this._hydrated) return;
    this._hydrated = true;
    const state = parsePlanner(localStorage.getItem(PLANNER_LS_KEY));
    this.plans = state.plans;
    this.activePlanIdByTerm = state.activePlanIdByTerm;
    this.#loadHistory();
  };

  #snapshot = (): string =>
    serializePlanner({
      plans: this.plans,
      activePlanIdByTerm: this.activePlanIdByTerm,
    });

  #loadHistory = () => {
    const current = this.#snapshot();
    let saved: unknown = null;
    try {
      const raw = localStorage.getItem(PLANNER_HISTORY_LS_KEY);
      if (raw) saved = JSON.parse(raw);
    } catch {
      // History is optional; a corrupt record starts fresh.
    }
    const data =
      saved && typeof saved === "object"
        ? (saved as { undo?: unknown; redo?: unknown; last?: unknown })
        : null;
    const readStack = (value: unknown): string[] =>
      Array.isArray(value)
        ? value
            .filter((entry): entry is string => typeof entry === "string")
            .slice(-HISTORY_LIMIT)
        : [];
    let undo = readStack(data?.undo);
    let redo = readStack(data?.redo);
    let last = typeof data?.last === "string" ? data.last : null;
    if (last === null || last !== current) {
      if (
        last !== null &&
        plannerStructureSignature(last) === plannerStructureSignature(current)
      ) {
        // Metadata-only difference (schedule/room/title refresh): follow it.
        last = current;
      } else {
        // No saved history or the plan changed outside this history: start
        // clean instead of offering an undo across an unrelated state.
        last = current;
        undo = [];
        redo = [];
      }
    }
    this.undoStack = undo;
    this.redoStack = redo;
    this._lastSnapshot = last;
    this._historyReady = true;
    this.#saveHistory();
  };

  #saveHistory = () => {
    try {
      localStorage.setItem(
        PLANNER_HISTORY_LS_KEY,
        JSON.stringify({
          undo: this.undoStack,
          redo: this.redoStack,
          last: this._lastSnapshot,
        }),
      );
    } catch {
      // History is optional (private mode/quota); planner still works.
    }
  };

  #recordHistory = (raw: string) => {
    if (!this._historyReady) {
      this._historyReady = true;
      this._lastSnapshot = raw;
      this.#saveHistory();
      return;
    }
    if (raw === this._lastSnapshot) return;
    const previous = this._lastSnapshot;
    if (
      previous !== null &&
      plannerStructureSignature(previous) === plannerStructureSignature(raw)
    ) {
      this._lastSnapshot = raw;
      this.#saveHistory();
      return;
    }
    if (previous !== null) {
      this.undoStack = [...this.undoStack, previous].slice(-HISTORY_LIMIT);
    }
    this.redoStack = [];
    this._lastSnapshot = raw;
    this.#saveHistory();
  };

  /** Reset history to the current plans (e.g. account sync or tests). */
  resetHistory = () => {
    this.undoStack = [];
    this.redoStack = [];
    this._lastSnapshot = this.#snapshot();
    this._historyReady = true;
    this.#saveHistory();
  };

  /**
   * Group several synchronous planner mutations (e.g. clearing generated
   * subjects) into one undo entry.
   */
  batch = <T>(fn: () => T): T => {
    if (this._batchDepth === 0) {
      this._batchStart = this._lastSnapshot;
      this._latestBatchRaw = null;
    }
    this._batchDepth += 1;
    try {
      return fn();
    } finally {
      this._batchDepth -= 1;
      if (this._batchDepth === 0) {
        const start = this._batchStart;
        const end = this._latestBatchRaw;
        this._batchStart = null;
        this._latestBatchRaw = null;
        if (start !== null && end !== null && end !== this._lastSnapshot) {
          this.#recordHistory(end);
        }
      }
    }
  };

  private stepHistory(direction: "undo" | "redo"): boolean {
    if (this._batchDepth > 0) return false;
    const source = direction === "undo" ? this.undoStack : this.redoStack;
    if (source.length === 0) return false;
    const current = this._lastSnapshot ?? this.#snapshot();
    const next = source[source.length - 1];
    if (next === undefined) return false;
    const state = parsePlanner(next);
    if (direction === "undo") {
      this.undoStack = this.undoStack.slice(0, -1);
      this.redoStack = [...this.redoStack, current].slice(-HISTORY_LIMIT);
    } else {
      this.redoStack = this.redoStack.slice(0, -1);
      this.undoStack = [...this.undoStack, current].slice(-HISTORY_LIMIT);
    }
    this.plans = state.plans;
    this.activePlanIdByTerm = state.activePlanIdByTerm;
    const restored = this.#snapshot();
    this._lastSnapshot = restored;
    try {
      localStorage.setItem(PLANNER_LS_KEY, restored);
    } catch {
      // localStorage may be unavailable; the restored state still lives here.
    }
    this.#saveHistory();
    this.#pushToAccount();
    this.onChange?.();
    return true;
  }

  undo = (): boolean => this.stepHistory("undo");

  redo = (): boolean => this.stepHistory("redo");

  /** Add every LEC/LAB row of one offering group. Rows without a natural key are skipped. */
  addOffering = (rows: ClassMapValue[]) => {
    const sections = rows
      .map(rowToPlannedSection)
      .filter((s): s is PlannedSection => s !== null);
    if (sections.length === 0) return false;
    const termId = rows[0]?.termId ?? this.activeTermId;
    if (termId == null) return false;

    const plan = this.ensurePlanForTerm(termId);
    const existing = new Set(plan.sections.map(sectionNaturalKey));
    const additions = sections.filter(
      (section) => !existing.has(sectionNaturalKey(section)),
    );
    if (hkLimitExceededAfter(plan.sections, additions)) return false;
    for (const section of additions) {
      plan.sections.push(section);
    }
    this.persist();
    return true;
  };

  removeSections = (rows: ClassMapValue[]) => {
    const plan = this.activePlan;
    if (!plan) return;
    const removeKeys = new Set(
      rows
        .map(rowToPlannedSection)
        .filter((s): s is PlannedSection => s !== null)
        .map(sectionNaturalKey),
    );
    if (removeKeys.size === 0) return;
    plan.sections = plan.sections.filter(
      (section) => !removeKeys.has(sectionNaturalKey(section)),
    );
    this.persist();
  };

  removeCourse = (courseCode: string) => {
    const plan = this.activePlan;
    if (!plan) return;
    const code = courseCode.trim().toUpperCase();
    if (!code) return;
    plan.sections = plan.sections.filter(
      (section) => section.courseCode.trim().toUpperCase() !== code,
    );
    this.persist();
  };

  /**
   * Swap a course to another section: drop the planned rows of the same
   * course, add the new offering. "Same course" means same code and same
   * title. HK 12 is one code covering many activities (Taekwondo, Swimming,
   * Aerobic Dance), and students take more than one in a term, so picking a
   * second activity must add it, not replace the first.
   */
  replaceCourse = (courseCode: string, rows: ClassMapValue[]): boolean => {
    if (rows.length === 0) return false;
    // Only prune when a plan already exists; addOffering lazily creates the
    // plan for the term, so the first add (no active plan yet) must not bail.
    const plan = this.activePlan;
    if (plan) {
      const title = normalizeTitle(rows[0]?.courseTitle);
      const remaining = plan.sections.filter(
        (s) =>
          s.courseCode !== courseCode ||
          (title !== null &&
            normalizeTitle(s.courseTitle) !== null &&
            normalizeTitle(s.courseTitle) !== title),
      );
      if (hkLimitExceededAfter(remaining, rows)) return false;
      plan.sections = remaining;
    } else if (hkLimitExceededAfter([], rows)) {
      return false;
    }
    this.addOffering(rows);
    this.persist();
    return true;
  };

  /**
   * Swap the offering a dragged block belongs to onto another section of the
   * same course (drag-and-drop). Removes only the dragged unit; other HK 12
   * activities stay, and an already-planned target is replaced rather than
   * duplicated.
   */
  swapCourseSection = (
    courseCode: string,
    fromSection: string,
    rows: ClassMapValue[],
  ): boolean => {
    const plan = this.activePlan;
    if (!plan) return false;
    const code = courseCode.trim().toUpperCase();
    const from = fromSection.trim().toUpperCase();
    if (!code || !from || rows.length === 0) return false;
    const targetTitle = normalizeTitle(rows[0]?.courseTitle);
    const sameCourse = plan.sections.filter(
      (s) => s.courseCode.trim().toUpperCase() === code,
    );
    const planned = sameCourse.map((s) => s.section);
    const unitOf = (section: string) =>
      resolveParentLecture({ section }, planned) ??
      parentLectureSection({ section }) ??
      section;
    const sourceUnit = unitOf(from);
    const remaining = plan.sections.filter((s) => {
      if (s.courseCode.trim().toUpperCase() !== code) return true;
      if (unitOf(s.section) === sourceUnit) return false;
      if (targetTitle && normalizeTitle(s.courseTitle) === targetTitle) {
        return false;
      }
      return true;
    });
    if (hkLimitExceededAfter(remaining, rows)) return false;
    plan.sections = remaining;
    this.addOffering(rows);
    this.persist();
    return true;
  };

  removeOffering = (courseCode: string, section: string) => {
    const plan = this.activePlan;
    if (!plan) return;
    // A lecture and its lab/recit are one enrollment unit — removing any
    // component removes the whole unit. Resolve each section to its lecture
    // (itself if it is the lecture, else the parent encoded in a child section
    // like "C-4L" -> "C") and drop everything in that unit for the course.
    // Resolve against the sections actually in the plan so a compact recit
    // like "WX1R" finds lecture "WX" rather than a nonexistent "WX1" (#799).
    const planned = plan.sections
      .filter((s) => s.courseCode === courseCode)
      .map((s) => s.section);
    const unitOf = (s: string) =>
      resolveParentLecture({ section: s }, planned) ??
      parentLectureSection({ section: s }) ??
      s;
    const targetUnit = unitOf(section);
    plan.sections = plan.sections.filter(
      (s) => s.courseCode !== courseCode || unitOf(s.section) !== targetUnit,
    );
    this.persist();
  };

  updateSectionNote = (
    courseCode: string,
    section: string,
    type: string,
    note: string,
  ) => {
    const plan = this.activePlan;
    if (!plan) return;
    const target = plan.sections.find(
      (s) =>
        s.courseCode === courseCode && s.section === section && s.type === type,
    );
    if (target) {
      target.note = note.trim() || undefined;
      this.persist();
    }
  };

  createPlan = (): PlannerPlan | null => {
    if (this.activeTermId == null) return null;
    const plan = this.newPlan(this.activeTermId);
    this.plans.push(plan);
    this.selectPlan(plan.id);
    return plan;
  };

  /** Replace the active plan with a generated schedule, or put it in a fresh plan tab. */
  applyGeneratedSchedule = (
    sections: PlannedSection[],
    { newPlan = false, label = "" }: { newPlan?: boolean; label?: string } = {},
  ): PlannerPlan | null =>
    this.batch(() => {
      let plan = newPlan ? this.createPlan() : this.activePlan;
      if (newPlan && !plan) return null;
      if (!plan) plan = this.createPlan();
      if (!plan) return null;
      // `createPlan()` hands back the raw object; mutate the reactive array's
      // proxy so the saved plan and the UI stay in sync.
      plan = this.plans.find((item) => item.id === plan?.id) ?? plan;
      plan.sections = sections.map((section) => ({
        ...section,
        schedule: [...(section.schedule ?? [])],
      }));
      const trimmed = label.trim();
      if (newPlan && trimmed) {
        plan.label = this.uniqueLabel(trimmed, plan.termId, plan.id);
      }
      this.persist();
      return plan;
    });

  /**
   * Keep the active term from hitting an empty plan list (incomprehensible UI).
   * No-op when there is no active term or a plan already exists for it.
   */
  ensurePlanForActiveTerm = (): PlannerPlan | null => {
    if (this.activeTermId == null) return null;
    if (this.plansForTerm.length > 0) return this.activePlan;
    return this.createPlan();
  };

  deletePlan = (id: string) => {
    const deleted = this.plans.find((plan) => plan.id === id);
    this.plans = this.plans.filter((plan) => plan.id !== id);
    for (const [termId, planId] of Object.entries(this.activePlanIdByTerm)) {
      if (planId === id) delete this.activePlanIdByTerm[termId];
    }
    // Deleting the last plan for a term must leave a fresh empty plan, not a blank tab strip.
    if (
      deleted != null &&
      !this.plans.some((plan) => plan.termId === deleted.termId)
    ) {
      const replacement = this.newPlan(deleted.termId);
      this.plans.push(replacement);
      this.activePlanIdByTerm[String(deleted.termId)] = replacement.id;
    }
    this.persist();
  };

  selectPlan = (id: string) => {
    const plan = this.plans.find((p) => p.id === id);
    if (!plan) return;
    this.activePlanIdByTerm[String(plan.termId)] = id;
    this.persist();
  };

  /** Clone a plan (sections and all) into a new plan for the same term. */
  duplicatePlan = (id: string): PlannerPlan | null => {
    const source = this.plans.find((p) => p.id === id);
    if (!source) return null;
    const copy: PlannerPlan = {
      id: crypto.randomUUID(),
      label: this.uniqueLabel(`${source.label} copy`, source.termId),
      termId: source.termId,
      sections: source.sections.map((s) => ({ ...s })),
    };
    this.plans.push(copy);
    this.activePlanIdByTerm[String(copy.termId)] = copy.id;
    this.persist();
    return copy;
  };

  /** Rename a plan; empty names are ignored, collisions get a numeric suffix. */
  renamePlan = (id: string, label: string) => {
    const plan = this.plans.find((p) => p.id === id);
    if (!plan) return;
    const trimmed = label.trim();
    if (!trimmed) return;
    plan.label = this.uniqueLabel(trimmed, plan.termId, plan.id);
    this.persist();
  };

  /** Add a decoded share payload as a new plan for its term and select it. */
  importShared = (termId: number, sections: PlannedSection[]): PlannerPlan => {
    const plan = this.newPlan(termId);
    plan.sections = sections;
    this.plans.push(plan);
    this.activePlanIdByTerm[String(termId)] = plan.id;
    this.persist();
    return plan;
  };

  /** Overwrite matching sections with fresh rows; mark unresolved ones stale. */
  refreshActivePlan = (rows: ClassMapValue[], fetchedCourses?: Set<string>) => {
    const plan = this.activePlan;
    if (!plan) return;
    const fresh = new Map(
      rows
        .map(rowToPlannedSection)
        .filter((s): s is PlannedSection => s !== null)
        .map((s) => [sectionNaturalKey(s), s]),
    );
    plan.sections = plan.sections.map((section) => {
      const updated = fresh.get(sectionNaturalKey(section));
      if (updated) return updated;
      // Only mark "no longer offered" when this course was actually fetched
      // successfully and the section is genuinely gone — never on a failed or
      // not-yet-loaded fetch, which would flag a just-added section.
      if (fetchedCourses && !fetchedCourses.has(section.courseCode)) {
        return section;
      }
      return { ...section, stale: true };
    });
    this.persist();
  };

  private ensurePlanForTerm(termId: number): PlannerPlan {
    const activeId = this.activePlanIdByTerm[String(termId)];
    const existing =
      this.plans.find((p) => p.id === activeId && p.termId === termId) ??
      this.plans.find((p) => p.termId === termId);
    if (existing) {
      this.activePlanIdByTerm[String(termId)] = existing.id;
      return existing;
    }
    const plan = this.newPlan(termId);
    this.plans.push(plan);
    this.activePlanIdByTerm[String(termId)] = plan.id;
    return plan;
  }

  private newPlan(termId: number): PlannerPlan {
    return {
      id: crypto.randomUUID(),
      label: this.uniqueLabel("Untitled Plan 1", termId),
      termId,
      sections: [],
    };
  }

  /** A label unique within the term. Falls back to "<base> (2)", "(3)", … on
   * collision (and "Plan 1" → "Plan 1 (2)" gives the familiar Plan 2/3 feel). */
  private uniqueLabel(base: string, termId: number, exceptId?: string): string {
    const used = new Set(
      this.plans
        .filter((p) => p.termId === termId && p.id !== exceptId)
        .map((p) => p.label),
    );
    if (base === "Untitled Plan 1") {
      let n = 1;
      while (used.has(`Untitled Plan ${n}`)) n++;
      return `Untitled Plan ${n}`;
    }
    if (!used.has(base)) return base;
    let n = 2;
    while (used.has(`${base} (${n})`)) n++;
    return `${base} (${n})`;
  }

  private persist() {
    const raw = serializePlanner({
      plans: this.plans,
      activePlanIdByTerm: this.activePlanIdByTerm,
    });
    try {
      localStorage.setItem(PLANNER_LS_KEY, raw);
    } catch {
      // localStorage may be unavailable (private mode); plan still works
      // for the current session.
    }
    if (this._batchDepth > 0) {
      this._latestBatchRaw = raw;
    } else {
      this.#recordHistory(raw);
    }
    this.#pushToAccount();
    this.onChange?.();
  }

  // --- Account sync (#2) --------------------------------------------------
  // When signed in, plans (including professor notes) persist to the account
  // so they follow the user across devices; localStorage stays the offline/anon
  // cache.
  #accountSync = false;
  #saveTimer: ReturnType<typeof setTimeout> | null = null;

  /** Called on sign-in: pull the account's plans, merge, and start syncing. */
  enableAccountSync = async () => {
    if (this.#accountSync) return;
    this.#accountSync = true;
    await this.#hydrateFromAccount();
  };

  /** Called on sign-out: stop pushing to the account (localStorage remains). */
  disableAccountSync = () => {
    this.#accountSync = false;
    if (this.#saveTimer) {
      clearTimeout(this.#saveTimer);
      this.#saveTimer = null;
    }
  };

  #hydrateFromAccount = async () => {
    try {
      const res = await fetch("/api/account/plans", {
        credentials: "same-origin",
      });
      if (!res.ok) return;
      const { data } = (await res.json()) as { data: unknown };
      const remote = parsePlanner(data ? JSON.stringify(data) : null);
      const merged = mergePlannerState(
        { plans: this.plans, activePlanIdByTerm: this.activePlanIdByTerm },
        remote,
      );
      this.plans = merged.plans;
      this.activePlanIdByTerm = merged.activePlanIdByTerm;
      // A merged account snapshot is not a user edit; start history fresh.
      this.resetHistory();
      // Writes local cache and pushes the merged union back to the account.
      this.persist();
    } catch {
      // Offline or request failed — keep the local plans as-is.
    }
  };

  #pushToAccount = () => {
    if (!this.#accountSync || typeof fetch === "undefined") return;
    if (this.#saveTimer) clearTimeout(this.#saveTimer);
    this.#saveTimer = setTimeout(() => {
      this.#saveTimer = null;
      const data = JSON.parse(
        serializePlanner({
          plans: this.plans,
          activePlanIdByTerm: this.activePlanIdByTerm,
        }),
      );
      void fetch("/api/account/plans", {
        method: "PUT",
        credentials: "same-origin",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ data }),
      }).catch(() => {
        // Best effort; localStorage already holds the change.
      });
    }, 1200);
  };
}
