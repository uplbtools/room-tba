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
import {
  BUILD_ID,
  fetchDeployedBuildId,
  freshenAppShell,
  isNewerBuild,
} from "@lib/local/app-update";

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
const UPDATE_CHECK_GAP_MS = 60_000;

function signalNeedRefresh() {
  // The island usually mounts after this fires, so latch it on the document
  // as well. AppRoot reads the flag on mount and would otherwise miss the
  // event entirely.
  document.documentElement.dataset.pwaNeedRefresh = "true";
  window.dispatchEvent(new Event(NEED_REFRESH_EVENT));
}

// A new worker that fails to install never reaches onNeedRefresh, so ask the
// server which deploy it is running and compare it with this bundle.
async function checkForNewBuild() {
  if (isNewerBuild(await fetchDeployedBuildId(), BUILD_ID)) signalNeedRefresh();
}

function checkForUpdate() {
  void navigator.serviceWorker
    ?.getRegistration()
    .then((registration) => registration?.update())
    .catch(() => {});
  void checkForNewBuild();
}

function checkForUpdateOnResume() {
  let lastCheckAt = Date.now();
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState !== "visible") return;
    if (!navigator.onLine || Date.now() - lastCheckAt < UPDATE_CHECK_GAP_MS) {
      return;
    }
    lastCheckAt = Date.now();
    checkForUpdate();
  });
}

const updateSW = isAppPage
  ? registerSW({ immediate: true, onNeedRefresh: signalNeedRefresh })
  : null;

if (isAppPage) {
  checkForUpdate();
  checkForUpdateOnResume();
  void navigator.storage?.persist?.();
}

// The refresh button lives in the app UI, which cannot reach this module
// directly. A waiting worker takes over through updateSW. A worker still
// installing is given a moment to finish. With neither, the update never
// installed, so drop the old worker and precache and reload.
const INSTALL_WAIT_MS = 15_000;

function waitForInstall(worker: ServiceWorker) {
  return new Promise<void>((resolve) => {
    const done = () => resolve();
    worker.addEventListener("statechange", () => {
      if (worker.state === "installed" || worker.state === "redundant") done();
    });
    setTimeout(done, INSTALL_WAIT_MS);
  });
}

window.addEventListener(APPLY_UPDATE_EVENT, async () => {
  try {
    const registration = await navigator.serviceWorker?.getRegistration();
    if (registration?.installing) await waitForInstall(registration.installing);
    if (registration?.waiting) {
      void updateSW?.(true);
      return;
    }
  } catch {
    // No service worker support here, so there is nothing to wait for.
  }
  if (!navigator.onLine) return;
  await freshenAppShell();
  location.reload();
});
