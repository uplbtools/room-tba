/**
 * Tells an installed app that a newer deploy exists even when its service
 * worker never finishes installing the update. The worker is the only other
 * signal, and a failed install is silent.
 */

declare const __BUILD_ID__: string | undefined;

export const UNSTAMPED_BUILD_ID = "__ROOM_TBA_CLIENT_BUILD_HASH__";

export const BUILD_ID: string =
  typeof __BUILD_ID__ === "string" ? __BUILD_ID__ : "dev";

/**
 * Resolve the build id served by `/api/version`.
 * Only falls back to Vercel deploy env vars if `__BUILD_ID__` was never
 * stamped, so the API can never emit the literal placeholder token in prod.
 */
export function resolveServerBuildId(
  buildId: string = BUILD_ID,
  env: Record<string, string | undefined> = typeof process !== "undefined"
    ? process.env
    : {},
): string {
  if (buildId !== UNSTAMPED_BUILD_ID) return buildId;
  const fallback =
    env.VERCEL_GIT_COMMIT_SHA?.trim() || env.VERCEL_DEPLOYMENT_ID?.trim();
  return fallback || "dev";
}

function isRealBuildId(id: string | null): id is string {
  return id !== null && id !== "dev" && id !== UNSTAMPED_BUILD_ID;
}

export async function fetchDeployedBuildId(
  fetchImpl: typeof fetch = fetch,
): Promise<string | null> {
  try {
    const response = await fetchImpl("/api/version", { cache: "no-store" });
    if (!response.ok) return null;
    const body = (await response.json()) as { id?: unknown };
    return typeof body.id === "string" ? body.id : null;
  } catch {
    return null;
  }
}

export function isNewerBuild(deployed: string | null, running: string) {
  return (
    isRealBuildId(deployed) && isRealBuildId(running) && deployed !== running
  );
}

/**
 * Drop the service worker and its precache so the next load fetches the new
 * app. Map tiles, the PGlite wasm cache, the campus snapshot, the local
 * database and planner plans are left alone.
 */
export async function freshenAppShell(): Promise<void> {
  if (navigator.serviceWorker) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(
      registrations.map((registration) => registration.unregister()),
    );
  }
  if ("caches" in globalThis) {
    const names = await caches.keys();
    await Promise.all(
      names
        .filter((name) => name.startsWith("workbox-precache"))
        .map((name) => caches.delete(name)),
    );
  }
}
