import type { Locator, Page } from "@playwright/test";
// (Locator used by clickIfAppears below.)

export function campusSearchBox(page: Page): Locator {
  return page.getByRole("searchbox", { name: /search campus/i });
}

/** On phones an open place takes the search bar's spot; closing it gives the
 * search bar and the editor tools back. */
export async function closePlaceSheet(page: Page) {
  const close = page
    .getByRole("button", { name: /^close .+ details$/i })
    .first();
  if (await close.isVisible().catch(() => false)) {
    await close.click();
    await close.waitFor({ state: "hidden", timeout: 10_000 });
  }
}

/** Skip landing modal auto-open for this browser context (call before first goto). */
export async function suppressLandingModal(page: Page) {
  await page.addInitScript(() => {
    try {
      localStorage.setItem("hideLandingModal", "true");
    } catch {
      // ignore private mode / blocked storage
    }
  });
}

export async function dismissLandingIfPresent(page: Page) {
  await page.evaluate(() => {
    try {
      localStorage.setItem("hideLandingModal", "true");
    } catch {
      // ignore
    }
  });

  // First run shows a tip card over the map; the full welcome modal only
  // opens from the menu now, but older flows may still surface it.
  const gotIt = page.getByRole("button", { name: "Got it" });
  if (await gotIt.isVisible({ timeout: 2000 }).catch(() => false)) {
    await gotIt.click();
  }

  const done = page
    .getByRole("dialog", { name: "How Room TBA works" })
    .getByRole("button", { name: "Done", exact: true });
  if (await done.isVisible({ timeout: 2000 }).catch(() => false)) {
    await done.click();
  }

  const closeDialog = page.getByRole("button", { name: "Close dialog" });
  if (await closeDialog.isVisible({ timeout: 2000 }).catch(() => false)) {
    await closeDialog.click();
  }

  const modal = page.locator(".modal-set");
  await modal.waitFor({ state: "hidden", timeout: 15_000 }).catch(() => {});
}

/** Wait until map chrome is interactive (loading shell gone, search ready). */
export async function waitForAppBoot(page: Page, timeout = 120_000) {
  await dismissLandingIfPresent(page);

  const shell = page.locator("#app-loading-shell");
  if ((await shell.count()) > 0) {
    await shell.waitFor({ state: "detached", timeout });
  }

  // The shell now leaves as soon as the app mounts; campus data streams in
  // behind the live map. Specs that boot and then search or browse need the
  // rows, so also wait for the bootstrap phase AppRoot mirrors onto <html>.
  await page
    .locator('html[data-campus-data="ready"], html[data-campus-data="error"]')
    .waitFor({ state: "attached", timeout });

  await dismissLandingIfPresent(page);

  // Search is present in every map mode. The retired term chip was removed
  // from the chrome, so it must not gate the entire E2E suite.
  // Do not focus it: since the Aug 2026 chrome redesign a focused search
  // hides the map filter chips, which broke every browse test that opened
  // a directory right after boot.
  // Attached, not visible: on phones an open place or list takes its room.
  await page.locator("#search").waitFor({ state: "attached", timeout: 30_000 });
}

/** Wait briefly for a locator, then click it. False if it never showed.
 * isVisible() ignores its timeout and reports instantly, which silently
 * skipped steps mid-render; always gate optional clicks on waitFor. */
export async function clickIfAppears(
  locator: Locator,
  timeout = 3000,
): Promise<boolean> {
  const appeared = await locator
    .waitFor({ state: "visible", timeout })
    .then(() => true)
    .catch(() => false);
  if (appeared) await locator.click();
  return appeared;
}

/** Mobile details live in a bottom sheet, and a place opens full screen;
 * expand it so panel content is reachable. Panel-identity changes snap the sheet back to peek right after
 * a toggle lands, so retry until the expanded label sticks. */
export async function expandDetailsSheet(page: Page) {
  const expand = page.getByRole("button", {
    name: "Expand details",
    exact: true,
  });
  const collapse = page.getByRole("button", {
    name: /^(Collapse details|Back to map)$/,
  });
  for (let attempt = 0; attempt < 4; attempt += 1) {
    if (!(await clickIfAppears(expand, attempt === 0 ? 2000 : 500))) return;
    const expanded = await collapse
      .waitFor({ state: "visible", timeout: 1500 })
      .then(() => true)
      .catch(() => false);
    if (expanded) {
      // Give any pending peek-reset effect a beat, then confirm it held.
      await page.waitForTimeout(400);
      if (await collapse.isVisible().catch(() => false)) return;
    }
  }
}

export async function gotoHome(page: Page) {
  await suppressLandingModal(page);
  await page.goto("/");
}
