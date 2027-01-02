import { findConflicts } from "./conflicts.js";
import { formatMinutesRange } from "./format.js";
import type { PlannedSection, PlannerPlan } from "./types.js";

export const AMIS_ORIGIN = "https://amis.uplb.edu.ph";
export const AMIS_LOGIN_REQUIRED_MESSAGE =
  "Please log in to AMIS first before applying your schedule.";
export const ROOM_TBA_APPLY_AMIS_TYPE = "ROOM_TBA_APPLY_AMIS";
export const ROOM_TBA_AMIS_AUTH_CHECK_TYPE = "ROOM_TBA_AMIS_AUTH_CHECK";
export const ROOM_TBA_AMIS_AUTH_RESULT_TYPE = "ROOM_TBA_AMIS_AUTH_RESULT";
export const ROOM_TBA_APPLY_RESULT_TYPE = "ROOM_TBA_APPLY_AMIS_RESULT";
export const ROOM_TBA_APPLY_STATUS_TYPE = "ROOM_TBA_APPLY_AMIS_STATUS";
export const AMIS_AUTH_TIMEOUT_MS = 5000;
export const AMIS_APPLY_STEP_TIMEOUT_MS = 120_000;
export const AMIS_APPLY_TOTAL_TIMEOUT_MS = 300_000;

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

export type ApplyFlowState =
  | "idle"
  | "checking_auth"
  | "confirming"
  | "applying"
  | "success"
  | "error"
  | "cancelled";

export type AmisAuthResult = {
  ok: boolean;
  loggedIn: boolean;
  status?: AmisAuthStatus;
  code?: string;
  runId?: string;
  error?: string;
  timedOut?: boolean;
  missingBridge?: boolean;
  cancelled?: boolean;
};

export type AmisApplyResult = {
  ok: boolean;
  status?: string;
  code?: string;
  runId?: string;
  message?: string;
  error?: string;
  loggedOut?: boolean;
  timedOut?: boolean;
  cancelled?: boolean;
  failedItems?: { courseCode: string; section?: string; reason?: string }[];
};

const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const normalize = (value: string | null | undefined) =>
  (value ?? "").trim().replace(/\s+/g, " ").toUpperCase();

// AMIS names that Room TBA's live overlay changes to make conjoined children
// group with their lecture. Apply sends the original AMIS section name.
const SECTION_ALIAS_OVERRIDES: Record<string, Record<string, string>> = {
  "ABE 52": { "B-1C": "B1C", "B-2C": "B2C" },
  "ABE 62": { "D-1C": "D1C", "D-2C": "D2C" },
  "ABE 77": { "AB-1C": "AB1C", "AB-2C": "AB2C" },
  "ABSE 162": { "V-1C": "V1C" },
  "BMS 302": { "TBA1L-1L": "TBA" },
  "CE 133": { "CD-1C": "CD1C", "CD-2C": "CD2C" },
  "CHEM 192": { "EF1-1L": "EF1L", "EF2-1L": "EF2L" },
  "DEVC 30": { "UV1-1R": "UV11R" },
  "FBS 240": { "TBA-1L": "TBA1" },
  "FBS 242": { "TBA-1L": "TBA1", "TBA-2L": "TBA2" },
  "FPPS 183": {
    "AB-1C": "AB1C",
    "CD1-1C": "CD11C",
    "CD2-1C": "CD21C",
    "GH-1C": "GH1C",
    "UV1-1C": "UV1C",
  },
  "ME 45": { "CD-1C": "CD1C", "CD-2C": "CD2C" },
  "VEPI 225": { "TBA-1L": "TBA1" },
  "VEPI 226": { "TB-1L": "TBA" },
  "VMCB 227": { "TBA-1L": "TBA1" },
  "VMED 311": { "TBA-1L": "TBAL" },
  "VMED 312": { "TBA-1L": "TBAL" },
  "VPH 224": { "TBA-1L": "TBA1" },
  "VPAR 236": { "TBA-1L": "TBA1" },
  "VPTH 223": { "TBA-1L": "TBA1" },
  "VPHY 243": { "TBA1-1L": "TBA" },
};

export type AmisAuthStatus =
  | "authenticated"
  | "not_logged_in"
  | "wrong_route"
  | "session_expired"
  | "bridge_unavailable";

const COMPONENT_TYPES = new Set(["CPT", "IND", "RCT", "REC", "RECIT"]);

/**
 * Inverse of GradeSim's Room TBA section alias map. `B-1C` goes back to
 * `B1C`, synthetic labs such as `TBA-1L` and `EF1-1L` go back to `TBA1` and
 * `EF1L`, and real hyphenated labs like `EF-5L` plus standalone numeric labs
 * like `1L`/`9L`/`10L`/`13L`/`16L` stay untouched.
 */
export function translateApplySection(
  courseCode: string,
  section: string,
  type: string | null | undefined,
): string {
  const code = normalize(courseCode);
  const raw = normalize(section);
  const kind = normalize(type);
  if (!raw) return raw;
  const override = SECTION_ALIAS_OVERRIDES[code]?.[raw];
  if (override) return override;
  // ECON 11 uses the hyphen in AMIS itself, including in the Section
  // filter. Stripping it can hide the entire lecture/recitation pair.
  if (code === "ECON 11" && /^[A-Z0-9]+-\d+R$/.test(raw)) return raw;
  // Numeric-only lab sections (CHEM 18.1 1L, 9L, 10L, 13L, 16L) are never
  // conjoined parent aliases and always pass through unchanged.
  if (/^\d/.test(raw)) return raw;
  if (!kind) {
    if (/^[A-Z0-9]+-\d+[A-Z]+$/.test(raw) && !/\dL$/.test(raw)) {
      return raw.replace("-", "");
    }
    return raw;
  }
  if (kind === "LEC") return raw;
  if (kind === "LAB") {
    // Real hyphenated labs (CMSC 173 EF-5L, CMSC 128 AB-1L) are already valid
    // AMIS names; only synthetic `...-1L` forms produced by Room TBA map back.
    if (/^[A-Z0-9]+-\d+[A-Z]+$/.test(raw) && /\dL$/.test(raw)) return raw;
    const synthetic = /^([A-Z0-9]+)-1L$/.exec(raw);
    if (!synthetic) return raw;
    const base = synthetic[1] ?? "";
    // EF1L under EF1 -> EF1-1L. Letters-only bases (TBA-1L, TB-1L,
    // TBA1L-1L) are ambiguous without row metadata and use known originals.
    return /\d$/.test(base) ? `${base}L` : raw;
  }
  if (COMPONENT_TYPES.has(kind)) {
    const conjoined = /^([A-Z0-9]+)-(\d+[A-Z]+)$/.exec(raw);
    if (conjoined) return `${conjoined[1]}${conjoined[2]}`;
  }
  return raw;
}

const validCourseCode = (value: string) =>
  /^[A-Z0-9][A-Z0-9 .-]{0,31}$/.test(value);
const validSectionName = (value: string) => /^[A-Z0-9.-]{1,24}$/.test(value);

/**
 * Group planned sections by course the way AMIS applies them: one enrollment
 * unit per course with its lecture section, child lab/recit and full section
 * list. Stale sections from a previous term import are never applied.
 */
export function buildApplyCourses(
  sections: PlannedSection[],
  termId: number | null = null,
): ApplyCourse[] {
  const byCourse = new Map<string, ApplyCourse>();
  const seen = new Set<string>();
  for (const section of sections) {
    if (!section || section.stale) continue;
    const courseCode = normalize(section.courseCode);
    const sectionName = translateApplySection(
      courseCode,
      section.section,
      section.type || "LEC",
    );
    const type = normalize(section.type || "LEC");
    if (!courseCode || !sectionName) continue;
    const entryKey = `${termId ?? ""}|${courseCode}|${sectionName}|${type}`;
    if (seen.has(entryKey)) continue;
    seen.add(entryKey);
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
  termId: number | null = null,
): ApplyValidation {
  if (termId != null && (!Number.isFinite(termId) || termId <= 0)) {
    return {
      ok: false,
      title: "Choose a term first",
      message:
        "Choose a valid academic term before applying your planner schedule to AMIS.",
    };
  }
  const list = Array.isArray(sections) ? sections : [];
  if (list.length === 0) {
    return {
      ok: false,
      title: "Nothing to apply",
      message:
        "Add at least one scheduled course to your plan before applying it to AMIS.",
    };
  }
  const stale = list.find((section) => section?.stale);
  if (stale) {
    return {
      ok: false,
      title: "Stale plan",
      message: `${normalize(stale.courseCode)} ${normalize(stale.section)} is stale for the selected term. Refresh or rebuild the plan before applying it to AMIS.`,
    };
  }
  const malformed = list.find(
    (section) =>
      !section ||
      typeof section !== "object" ||
      !validCourseCode(normalize(section.courseCode)) ||
      !validSectionName(normalize(section.section)),
  );
  if (malformed) {
    return {
      ok: false,
      title: "Schedule needs attention",
      message: `${normalize(malformed?.courseCode)} ${normalize(malformed?.section)} is not a valid AMIS course code or section.`,
    };
  }
  const conflicts = findConflicts(list);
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
  const courses = buildApplyCourses(sections, plan.termId);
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
  requestId?: string,
): "parent" | "page" {
  const message = requestId
    ? {
        type: ROOM_TBA_APPLY_AMIS_TYPE,
        requestId,
        runId: requestId,
        payload,
      }
    : { type: ROOM_TBA_APPLY_AMIS_TYPE, payload };
  if (target.parent && target.parent !== target) {
    target.parent.postMessage(message, AMIS_ORIGIN);
    return "parent";
  }
  target.postMessage(message, target.location.origin);
  return "page";
}

export type BridgeOptions = {
  openLogin?: boolean;
  requestId?: string;
  timeoutMs?: number;
  stepTimeoutMs?: number;
  totalTimeoutMs?: number;
  signal?: AbortSignal;
  target?: Window;
  missingBridge?: boolean;
  onProgress?: (status: { status: string; message?: string }) => void;
};

/** True once GradeSim's Room TBA content script has rendered its bridge. */
export function hasGradeSimBridge(doc?: Document): boolean {
  try {
    const root =
      doc?.documentElement ??
      (typeof document !== "undefined" ? document.documentElement : null);
    if (!root) return false;
    return root.getAttribute("data-gradesim-connected") === "true";
  } catch {
    return false;
  }
}

function nextRequestId(): string {
  try {
    if (
      typeof crypto !== "undefined" &&
      typeof crypto.randomUUID === "function"
    ) {
      return crypto.randomUUID();
    }
  } catch {
    // Fall through to the timestamp id below.
  }
  return `rtba-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function originAllowed(origin: string, target: Window): boolean {
  const own = target.location?.origin;
  // Strict origin check: accept only the current Room TBA origin or AMIS.
  return Boolean(origin && own && (origin === own || origin === AMIS_ORIGIN));
}

/** Ask GradeSim's content script whether the AMIS session is still logged in. */
export function requestAmisAuthStatus(
  options: BridgeOptions = {},
): Promise<AmisAuthResult> {
  const target =
    options.target ?? (typeof window !== "undefined" ? window : null);
  if (!target) {
    return Promise.resolve({
      ok: false,
      loggedIn: false,
      status: "not_logged_in",
      code: "BRIDGE_MISSING",
      error: "The GradeSim bridge is unavailable.",
      missingBridge: true,
    });
  }
  const requestId = options.requestId ?? nextRequestId();
  const timeoutMs = Math.max(1, options.timeoutMs ?? AMIS_AUTH_TIMEOUT_MS);
  const missingBridge = options.missingBridge === true;
  const signal = options.signal;

  if (signal?.aborted) {
    return Promise.resolve({
      ok: false,
      loggedIn: false,
      status: "not_logged_in",
      code: "CANCELLED",
      runId: requestId,
      cancelled: true,
      error: "AMIS login check was cancelled.",
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const cleanup = () => {
      if (timer) clearTimeout(timer);
      timer = null;
      target.removeEventListener("message", onMessage);
      signal?.removeEventListener("abort", onAbort);
    };
    const finish = (result: AmisAuthResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ runId: requestId, ...result });
    };
    const onAbort = () => {
      finish({
        ok: false,
        loggedIn: false,
        status: "not_logged_in",
        code: "CANCELLED",
        cancelled: true,
        error: "AMIS login check was cancelled.",
      });
    };
    const onMessage = (event: MessageEvent) => {
      if (!originAllowed(event.origin, target)) return;
      const data = event.data as
        | {
            type?: unknown;
            requestId?: unknown;
            runId?: unknown;
            ok?: unknown;
            loggedIn?: unknown;
            status?: unknown;
            code?: unknown;
            error?: unknown;
          }
        | null
        | undefined;
      if (!data || data.type !== ROOM_TBA_AMIS_AUTH_RESULT_TYPE) return;
      const correlation = data.requestId ?? data.runId;
      // Strict correlation: ignore uncorrelated or stale bridge replies.
      if (!correlation || correlation !== requestId) return;
      const loggedIn = data.loggedIn === true;
      const status =
        data.status === "authenticated" ||
        data.status === "not_logged_in" ||
        data.status === "wrong_route" ||
        data.status === "session_expired" ||
        data.status === "bridge_unavailable"
          ? data.status
          : loggedIn
            ? "authenticated"
            : "not_logged_in";
      finish({
        ok:
          (status === "authenticated" && data.ok !== false) ||
          (status === "wrong_route" && loggedIn),
        loggedIn,
        status,
        code: typeof data.code === "string" ? data.code : status.toUpperCase(),
        error:
          typeof data.error === "string"
            ? data.error
            : loggedIn
              ? undefined
              : status === "wrong_route"
                ? "Open the AMIS student enrollment page to apply your schedule."
                : AMIS_LOGIN_REQUIRED_MESSAGE,
      });
    };

    target.addEventListener("message", onMessage);
    signal?.addEventListener("abort", onAbort, { once: true });
    timer = setTimeout(() => {
      finish({
        ok: false,
        loggedIn: false,
        timedOut: true,
        status: "not_logged_in",
        code: missingBridge ? "BRIDGE_MISSING" : "AUTH_TIMEOUT",
        missingBridge,
        error: missingBridge
          ? "The GradeSim extension bridge did not respond."
          : "Timed out checking your AMIS login. Open AMIS and try again.",
      });
    }, timeoutMs);

    try {
      target.postMessage(
        {
          type: ROOM_TBA_AMIS_AUTH_CHECK_TYPE,
          ...(options.openLogin ? { openLogin: true } : {}),
          requestId,
          runId: requestId,
        },
        target.location.origin,
      );
    } catch {
      finish({
        ok: false,
        loggedIn: false,
        status: "not_logged_in",
        code: "BRIDGE_MISSING",
        missingBridge,
        error: "Could not reach the GradeSim extension.",
      });
    }
  });
}

/** Send the apply request and wait for GradeSim's bounded result. */
export function requestAmisApply(
  payload: ApplyPayload,
  options: BridgeOptions = {},
): Promise<AmisApplyResult> {
  const target =
    options.target ?? (typeof window !== "undefined" ? window : null);
  if (!target) {
    return Promise.resolve({
      ok: false,
      status: "failed",
      code: "BRIDGE_MISSING",
      runId: options.requestId,
      error: "The GradeSim bridge is unavailable.",
    });
  }
  const requestId = options.requestId ?? nextRequestId();
  const stepTimeoutMs = Math.max(
    1,
    options.stepTimeoutMs ?? AMIS_APPLY_STEP_TIMEOUT_MS,
  );
  const totalTimeoutMs = Math.max(
    stepTimeoutMs,
    options.totalTimeoutMs ?? AMIS_APPLY_TOTAL_TIMEOUT_MS,
  );
  const signal = options.signal;
  if (signal?.aborted) {
    return Promise.resolve({
      ok: false,
      status: "cancelled",
      code: "CANCELLED",
      runId: requestId,
      cancelled: true,
      error: "Schedule application was cancelled.",
    });
  }

  return new Promise((resolve) => {
    let settled = false;
    let stepTimer: ReturnType<typeof setTimeout> | null = null;
    let totalTimer: ReturnType<typeof setTimeout> | null = null;
    const deadline = Date.now() + totalTimeoutMs;

    const cleanup = () => {
      if (stepTimer) clearTimeout(stepTimer);
      if (totalTimer) clearTimeout(totalTimer);
      stepTimer = null;
      totalTimer = null;
      target.removeEventListener("message", onMessage);
      signal?.removeEventListener("abort", onAbort);
    };
    const finish = (result: AmisApplyResult) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve({ runId: requestId, ...result });
    };
    const onAbort = () => {
      finish({
        ok: false,
        status: "cancelled",
        code: "CANCELLED",
        cancelled: true,
        error: "Schedule application was cancelled.",
      });
    };
    const timeoutResult = (): AmisApplyResult => ({
      ok: false,
      status: "timeout",
      code: "APPLY_TIMEOUT",
      runId: requestId,
      timedOut: true,
      error:
        "Timed out waiting for GradeSim to apply your schedule. Check AMIS, then try again.",
    });
    const armStepTimer = () => {
      const remaining = deadline - Date.now();
      if (remaining <= 0) {
        finish(timeoutResult());
        return;
      }
      if (stepTimer) clearTimeout(stepTimer);
      stepTimer = setTimeout(
        () => finish(timeoutResult()),
        Math.min(stepTimeoutMs, remaining),
      );
    };
    const onMessage = (event: MessageEvent) => {
      if (!originAllowed(event.origin, target)) return;
      const data = event.data as
        | {
            type?: unknown;
            requestId?: unknown;
            runId?: unknown;
            ok?: unknown;
            status?: unknown;
            code?: unknown;
            message?: unknown;
            error?: unknown;
            loggedOut?: unknown;
            active?: unknown;
            failedItems?: unknown;
          }
        | null
        | undefined;
      const correlation = data?.requestId ?? data?.runId;
      // Strict runId/requestId correlation: ignore stale or spoofed messages.
      if (!data || !correlation || correlation !== requestId) return;
      const failedItems = Array.isArray(data.failedItems)
        ? data.failedItems
            .filter(
              (
                item,
              ): item is {
                courseCode: string;
                section?: unknown;
                reason?: unknown;
              } =>
                item != null &&
                typeof item === "object" &&
                typeof item.courseCode === "string" &&
                item.courseCode.trim().length > 0,
            )
            .map(({ courseCode, section, reason }) => ({
              courseCode,
              section: typeof section === "string" ? section : undefined,
              reason: typeof reason === "string" ? reason : undefined,
            }))
        : undefined;
      if (data.type === ROOM_TBA_APPLY_STATUS_TYPE) {
        if (data.active === false && data.ok === false) {
          finish({
            ok: false,
            status: typeof data.status === "string" ? data.status : "failed",
            code:
              typeof data.code === "string"
                ? data.code
                : String(data.status ?? "failed").toUpperCase(),
            runId: requestId,
            error:
              typeof data.error === "string"
                ? data.error
                : typeof data.message === "string"
                  ? data.message
                  : "Schedule application failed.",
            loggedOut: data.loggedOut === true,
            failedItems,
          });
          return;
        }
        options.onProgress?.({
          status: typeof data.status === "string" ? data.status : "applying",
          message: typeof data.message === "string" ? data.message : undefined,
        });
        armStepTimer();
        return;
      }
      if (data.type !== ROOM_TBA_APPLY_RESULT_TYPE) return;
      const error =
        typeof data.error === "string" && data.error
          ? data.error
          : typeof data.message === "string" && data.ok !== true
            ? data.message
            : undefined;
      // A content script injected before a GradeSim update cannot use
      // chrome.runtime anymore. Older builds returned only this literal.
      const legacyDisconnect =
        data.ok !== true && error === "Reload the planner and check GradeSim.";
      finish({
        ok: data.ok === true,
        status: typeof data.status === "string" ? data.status : undefined,
        code:
          typeof data.code === "string"
            ? data.code
            : legacyDisconnect
              ? "BRIDGE_UNREACHABLE"
              : data.ok === true
                ? "SUCCESS"
                : "APPLY_FAILED",
        timedOut: data.code === "APPLY_TIMEOUT",
        message: typeof data.message === "string" ? data.message : undefined,
        error:
          data.ok === true
            ? undefined
            : error || "Schedule application failed.",
        loggedOut:
          data.loggedOut === true || error === AMIS_LOGIN_REQUIRED_MESSAGE,
        failedItems,
      });
    };

    target.addEventListener("message", onMessage);
    signal?.addEventListener("abort", onAbort, { once: true });
    armStepTimer();
    totalTimer = setTimeout(() => finish(timeoutResult()), totalTimeoutMs);

    try {
      requestApplyToAmis(payload, target, requestId);
    } catch {
      finish({
        ok: false,
        status: "failed",
        code: "BRIDGE_MISSING",
        runId: requestId,
        error: "Could not reach the GradeSim extension.",
      });
    }
  });
}
