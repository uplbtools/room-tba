import { test, expect } from "@playwright/test";
import { campusSearchBox, waitForAppBoot } from "../helpers/app";
import {
  buildingPagePath,
  eventPagePath,
  roomPagePath,
} from "../helpers/search";
import { E2E_FIXTURES } from "../../scripts/e2e-reset-db";

test.describe("entity pages", () => {
  test("seeded building page 200", async ({ page }) => {
    const res = await page.goto(buildingPagePath());
    expect(res?.status()).toBeLessThan(400);
    // The SSR name is replaced when the client app takes over; assert the
    // rendered name after boot (panel + data load), not the transient SSR HTML.
    await waitForAppBoot(page);
    await expect(page.locator("body")).toContainText(
      E2E_FIXTURES.buildingName,
      {
        timeout: 30_000,
      },
    );
    await expect(page.locator("body")).toContainText("3D view", {
      timeout: 30_000,
    });
  });

  test("seeded room page 200", async ({ page }) => {
    const res = await page.goto(roomPagePath());
    expect(res?.status()).toBeLessThan(400);
    await waitForAppBoot(page);
    await expect(page.locator("body")).toContainText(E2E_FIXTURES.roomCode, {
      timeout: 30_000,
    });
    await expect(page.locator("body")).toContainText("Move in 3D", {
      timeout: 30_000,
    });
  });

  test("seeded event page 200", async ({ page }) => {
    const res = await page.goto(eventPagePath());
    expect(res?.status()).toBeLessThan(400);
    await expect(page.locator("body")).toContainText(E2E_FIXTURES.eventTitle);
  });

  test("sitemap returns 200", async ({ request }) => {
    const res = await request.get("/sitemap.xml");
    expect(res.status()).toBe(200);
  });
});

test.describe("landing", () => {
  test("Done dismisses the guide", async ({ page }) => {
    await page.goto("/");
    const done = page.getByRole("button", { name: "Done", exact: true });
    if (await done.isVisible({ timeout: 3000 }).catch(() => false)) {
      await done.click();
    }
    await expect(campusSearchBox(page)).toBeVisible();
  });

  test("first-run tips show over a usable map and stay gone after Got it", async ({
    page,
  }) => {
    // The blocking welcome modal became a dismissible tip card; dismissing it
    // writes hideLandingModal, once per browser.
    await page.goto("/");
    await page.evaluate(() => localStorage.removeItem("hideLandingModal"));
    await page.reload();
    const gotIt = page.getByRole("button", { name: "Got it" });
    await expect(gotIt).toBeVisible({ timeout: 30_000 });
    await expect(page.getByRole("dialog", { name: /room tba/i })).toHaveCount(
      0,
    );
    await expect(campusSearchBox(page)).toBeVisible();
    await gotIt.click();
    await expect
      .poll(() => page.evaluate(() => localStorage.getItem("hideLandingModal")))
      .toBe("true");
    await page.reload();
    await waitForAppBoot(page);
    await expect(gotIt).not.toBeVisible({ timeout: 3000 });
  });
});

test.describe("bootstrap", () => {
  test("The Crib stays closed after dismissal and reload", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() =>
      localStorage.removeItem("rtba-crib-overlay-seen-v1"),
    );
    await page.reload();
    const dialog = page.getByRole("dialog", {
      name: "Play Minecraft on The Crib",
    });
    await dialog.getByRole("button", { name: "Close overlay" }).click();
    await expect(dialog).toBeHidden();
    await page.reload();
    await waitForAppBoot(page);
    await expect(dialog).toBeHidden();
  });

  test("map canvas loads after boot", async ({ page }) => {
    await page.goto("/");
    await waitForAppBoot(page);
    await expect(page.locator(".maplibregl-canvas")).toBeVisible({
      timeout: 20_000,
    });
  });
});
