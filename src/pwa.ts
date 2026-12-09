// Service worker registration, deliberately outside the client:only AppRoot
// island.
//
// This used to live in StatusBar.svelte, which only runs once the island
// hydrates. That created a deadlock: a stale worker serving an index.html
// whose asset hashes no longer exist stops the island from hydrating, so the
// registration that would have updated that worker never runs, and every
// reload lands on the same blank page. Registering here means the update path
// survives a broken app bundle.
import { registerSW } from "virtual:pwa-register";

const NEED_REFRESH_EVENT = "pwa:need-refresh";
const APPLY_UPDATE_EVENT = "pwa:apply-update";

// Only the map app gets a service worker. Registering one precaches the whole
// app, so a reader who landed on a single wiki article from search used to
// pull ~10 MB across 87 files in the background to read a 15 KB page. Layout
// sets data-app-page on <html>; content pages leave it off. An already
// registered worker is left alone, since those visitors have used the app.
const isAppPage = document.documentElement.dataset.appPage === "true";

// The browser looks for a new worker on navigation, and a resumed tab or
// installed app doesn't navigate. Look again when it comes back into view.
const UPDATE_CHECK_GAP_MS = 10 * 60_000;

function checkForUpdateOnResume(registration: ServiceWorkerRegistration) {
  let lastCheckAt = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (!navigator.onLine || Date.now() - lastCheckAt < UPDATE_CHECK_GAP_MS) {
      return;
    }
    lastCheckAt = Date.now();
    registration.update().catch(() => {});
  });
}

const updateSW = isAppPage
  ? registerSW({
      immediate: true,
      onRegisteredSW(_swUrl, registration) {
        if (registration) checkForUpdateOnResume(registration);
      },
      onNeedRefresh() {
        // The island usually mounts after this fires, so latch it on the
        // document as well. AppRoot reads the flag on mount and would
        // otherwise miss the event entirely.
        document.documentElement.dataset.pwaNeedRefresh = "true";
        window.dispatchEvent(new Event(NEED_REFRESH_EVENT));
      },
    })
  : null;

if (isAppPage) void navigator.storage?.persist?.();

// The refresh button lives in the app UI, which cannot reach this module
// directly.
window.addEventListener(APPLY_UPDATE_EVENT, () => {
  void updateSW?.(true);
});
