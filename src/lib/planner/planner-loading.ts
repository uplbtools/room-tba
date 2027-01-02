/**
 * AMIS guidance shown under the planner loading bar. Mirrors the tip rotation
 * from the GradeSim extension (amis-planner.js / room-tba.js) so both products
 * show the same advice.
 */
export const AMIS_TIPS: readonly string[] = [
  "Log into AMIS using Google Chrome if you are on a Mac because Safari is not supported.",
  "Log into AMIS around 5 to 7 minutes before your enlistment schedule starts to secure an active session.",
  "Bookmark the direct Google authentication link so you can jump straight into your dashboard during heavy traffic.",
  "Keep only 1 to 3 AMIS tabs open at once to avoid overwhelming your browser during enlistment.",
  "Press Ctrl + Shift + R to hard refresh the page if you get stuck in a 504 Bad Gateway login loop.",
  "Switch to another sidebar tab and return to the Enlistment Module if your Enlist buttons appear inactive.",
  "Do not close a tab that is still loading after you click Enlist All because the system is processing your request.",
  "Open a second tab to check if your courses went through while your first tab is still loading.",
  "Increase the Number of items dropdown to 20 when searching for classes so you can view more sections at once.",
  "Remember that bookmarked classes are only saved on your list and do not guarantee a slot until enlisted.",
  "Be careful when clicking the Remove button on a bookmarked course because it deletes the class immediately without a prompt.",
  "Check the slot counts of your bookmarked courses after the previous batch finishes to spot open sections.",
  "Apply for Consent of Instructor or Departmental Consent at least a week before enlistment begins.",
  "Prepare at least two backup sections for courses that require consent in case your first choice fills up.",
  "Cancel a pending Consent of Instructor application if you decide to apply for a different section of the same course.",
  "Write a polite and concise appeal that includes your degree program and standing when requesting instructor consent.",
  "Check your department's official social media page to confirm if they require departmental consent even when you have the prerequisites.",
  "Use the Academic Catalog to check course prerequisites and semester offerings while planning your subjects.",
  "Verify your allowed maximum units in the Enlistment Module so you do not accidentally overload.",
  "Click the Finalize Schedule button once your classes are complete so your enlistment is processed properly.",
  "Double check every section before typing CONFIRM because finalized classes can only be removed through official dropping.",
  "Request prerogative enrollment during the Change of Matriculation period if you end up underloaded after general registration.",
  "Visit the actual classroom before class starts to politely ask the instructor if they accept face-to-face prerogatives.",
  "Submit an official prerogative request in AMIS after getting verbal approval from your instructor.",
  "Avoid submitting multiple prerogative requests for the same class or approaching an instructor while another class is ongoing.",
  "Use helper tags like Graduating or Underload when filing a prerogative appeal in AMIS to highlight your priority.",
  "Check the UPLB Digital Transformation Program page for official announcements regarding finalization and enlistment rules.",
  "Check RoomTBA to locate your assigned lecture halls and laboratory rooms across the campus map before classes start.",
  "Use RoomTBA to plan your walking routes between buildings so you can avoid being late for back-to-back classes.",
  "Check the Enlistment Warnings box at the top of the schedule grid to verify that your subjects have no time conflicts.",
];

export const AMIS_TIP_ROTATION_MS = 2000;

export function nextAmisTip(
  previousIndex = -1,
  random: () => number = Math.random,
): { index: number; tip: string } {
  if (AMIS_TIPS.length === 0) return { index: -1, tip: "" };
  if (AMIS_TIPS.length === 1) return { index: 0, tip: AMIS_TIPS[0] ?? "" };
  let index = Math.floor(random() * AMIS_TIPS.length) % AMIS_TIPS.length;
  // Greedy: avoid showing the same tip twice in a row.
  if (index === previousIndex) index = (index + 1) % AMIS_TIPS.length;
  return { index, tip: AMIS_TIPS[index] ?? AMIS_TIPS[0] ?? "" };
}

export const GENERATION_ESTIMATE_KEY = "rtba-planner-generation-durations";
export const DEFAULT_GENERATION_ESTIMATE_SECONDS = 2;
export const MIN_GENERATION_ESTIMATE_SECONDS = 1;
export const MAX_GENERATION_ESTIMATE_SECONDS = 20;
const MAX_STORED_GENERATIONS = 5;
const MIN_STORED_DURATION_MS = 250;
const MAX_STORED_DURATION_MS = 60_000;

type StorageLike = Pick<Storage, "getItem" | "setItem">;

function safeStorage(): StorageLike | null {
  try {
    if (typeof localStorage === "undefined") return null;
    return localStorage;
  } catch {
    return null;
  }
}

export function clampGenerationEstimate(seconds: number): number {
  if (!Number.isFinite(seconds)) return DEFAULT_GENERATION_ESTIMATE_SECONDS;
  return Math.min(
    MAX_GENERATION_ESTIMATE_SECONDS,
    Math.max(MIN_GENERATION_ESTIMATE_SECONDS, seconds),
  );
}

export function parseGenerationDurations(raw: string | null): number[] {
  if (!raw) return [];
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (value): value is number =>
          typeof value === "number" &&
          Number.isFinite(value) &&
          value >= MIN_STORED_DURATION_MS &&
          value <= MAX_STORED_DURATION_MS,
      )
      .slice(-MAX_STORED_GENERATIONS);
  } catch {
    return [];
  }
}

/** Estimated seconds from recent successful runs; falls back to a sensible default. */
export function estimateGenerationSeconds(
  storage: StorageLike | null = safeStorage(),
): number {
  const durations = parseGenerationDurations(
    storage?.getItem(GENERATION_ESTIMATE_KEY) ?? null,
  );
  if (durations.length === 0) return DEFAULT_GENERATION_ESTIMATE_SECONDS;
  const averageMs =
    durations.reduce((total, value) => total + value, 0) / durations.length;
  return Math.round(clampGenerationEstimate(averageMs / 1000));
}

export function recordGenerationDuration(
  elapsedMs: number,
  storage: StorageLike | null = safeStorage(),
): void {
  if (
    !storage ||
    !Number.isFinite(elapsedMs) ||
    elapsedMs < MIN_STORED_DURATION_MS
  )
    return;
  const durations = parseGenerationDurations(
    storage.getItem(GENERATION_ESTIMATE_KEY),
  );
  const next = [
    ...durations,
    Math.min(MAX_STORED_DURATION_MS, elapsedMs),
  ].slice(-MAX_STORED_GENERATIONS);
  try {
    storage.setItem(GENERATION_ESTIMATE_KEY, JSON.stringify(next));
  } catch {
    // Storage may be full or unavailable; the estimate still works from defaults.
  }
}

/**
 * Time-based portion of progress: fill the bar continuously across the
 * estimated duration, then keep advancing smoothly (never frozen) if loading
 * takes longer than the estimate. Actual engine milestones can push ahead.
 */
export function generationProgress(
  elapsedMs: number,
  estimatedSeconds: number,
): number {
  const estimateMs = Math.max(1, estimatedSeconds) * 1000;
  const elapsed = Math.max(0, elapsedMs);
  if (elapsed <= estimateMs) return (elapsed / estimateMs) * 88;
  const overRatio = (elapsed - estimateMs) / (estimateMs * 2);
  return Math.min(99, 88 + 11 * (1 - 1 / (1 + overRatio * 2)));
}

export function generationRemainingSeconds(
  elapsedMs: number,
  estimatedSeconds: number,
): number {
  const remainingMs = Math.max(
    0,
    estimatedSeconds * 1000 - Math.max(0, elapsedMs),
  );
  return Math.ceil(remainingMs / 1000);
}
