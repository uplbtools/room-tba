/**
 * Catch server data changes in a tab that stays open.
 *
 * Boot and the `online` event were the only sync-key checks, so a phone tab
 * or installed PWA that was resumed instead of reloaded kept old campus data
 * with no sign of it. This re-checks when the page becomes visible again and
 * on a slow interval while it stays visible.
 */

/** Tables `refreshFromNetwork()` in AppRoot syncs and stores a key for. */
export const CAMPUS_REFRESH_TABLES = [
  "buildings",
  "colleges",
  "divisions",
  "dorms",
  "events",
  "classes",
  "organizations",
  "places",
] as const;

/**
 * Tables whose remote key differs from the stored one. Only tables with a
 * stored key count. Classes keep an empty key until someone downloads class
 * schedules, and comparing those would refresh on every check.
 */
export function staleCampusTables(
  remote: Record<string, string | null>,
  local: Record<string, string> | null,
): string[] {
  return CAMPUS_REFRESH_TABLES.filter((table) => {
    const remoteKey = remote[table];
    const localKey = local?.[table];
    if (!remoteKey || !localKey) return false;
    return localKey !== remoteKey;
  });
}

export const STALE_CHECK_INTERVAL_MS = 10 * 60_000;
/** Quick tab switches don't each cost an /api/check. */
export const STALE_CHECK_MIN_GAP_MS = 60_000;

type WatchOptions = {
  check: () => Promise<void>;
  intervalMs?: number;
  minGapMs?: number;
  now?: () => number;
  doc?: Pick<
    Document,
    "visibilityState" | "addEventListener" | "removeEventListener"
  >;
};

/**
 * Run `check` when the page becomes visible and every `intervalMs` while it
 * stays visible. At most one check runs at a time, and checks closer than
 * `minGapMs` apart are skipped. The first check counts from the start, since
 * boot has just checked. Returns a stop function.
 */
export function watchForStaleData({
  check,
  intervalMs = STALE_CHECK_INTERVAL_MS,
  minGapMs = STALE_CHECK_MIN_GAP_MS,
  now = () => Date.now(),
  doc = document,
}: WatchOptions): () => void {
  let lastRunAt = now();
  let running = false;
  let timer: ReturnType<typeof setInterval> | null = null;

  const run = async () => {
    if (running || doc.visibilityState !== "visible") return;
    if (now() - lastRunAt < minGapMs) return;
    running = true;
    lastRunAt = now();
    try {
      await check();
    } catch (error) {
      console.error("Stale data check failed", error);
    } finally {
      running = false;
    }
  };

  const startTimer = () => {
    if (timer === null) timer = setInterval(() => void run(), intervalMs);
  };
  const stopTimer = () => {
    if (timer !== null) clearInterval(timer);
    timer = null;
  };

  const onVisibility = () => {
    if (doc.visibilityState === "visible") {
      startTimer();
      void run();
    } else {
      stopTimer();
    }
  };

  doc.addEventListener("visibilitychange", onVisibility);
  if (doc.visibilityState === "visible") startTimer();

  return () => {
    doc.removeEventListener("visibilitychange", onVisibility);
    stopTimer();
  };
}

export const CAMPUS_SYNCED_AT_KEY = "campus-data-synced-at";

export function readCampusSyncedAt(): number | null {
  try {
    const value = Number(localStorage.getItem(CAMPUS_SYNCED_AT_KEY));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

export function writeCampusSyncedAt(at: number): void {
  try {
    localStorage.setItem(CAMPUS_SYNCED_AT_KEY, String(at));
  } catch {
    // Storage full or blocked. The in-memory time still shows.
  }
}

/** "Synced 5 min ago", for the menu and Data & storage. */
export function campusSyncedLabel(at: number | null, now: number): string {
  if (at === null) return "Not synced yet";
  const minutes = Math.max(0, Math.floor((now - at) / 60_000));
  if (minutes < 1) return "Synced just now";
  if (minutes < 60) return `Synced ${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24)
    return `Synced ${hours} ${hours === 1 ? "hour" : "hours"} ago`;
  const days = Math.floor(hours / 24);
  return `Synced ${days} ${days === 1 ? "day" : "days"} ago`;
}
