import { test, expect } from "@playwright/test";
import { suppressLandingModal, waitForAppBoot } from "../helpers/app";

// /planner is a deep link that must open the Class Planner overlay directly.
// Without a blocking e2e this route silently breaks (cf. app-menu regressions).
// The planner is a full-screen dialog that covers the map chrome, so we wait on
// the loading shell detaching rather than waitForAppBoot (which needs the map).
async function waitForPlannerBoot(page: import("@playwright/test").Page) {
  const shell = page.locator("#app-loading-shell");
  if ((await shell.count()) > 0) {
    await shell.waitFor({ state: "detached", timeout: 120_000 });
  }
}

test.describe("planner route", () => {
  test("/planner opens the Class Planner with the change-of-matriculation disclaimer", async ({
    page,
  }) => {
    await suppressLandingModal(page);
    await page.goto("/planner");
    await waitForPlannerBoot(page);

    const planner = page.getByRole("dialog", { name: "Class Planner" });
    await expect(planner).toBeVisible();
    await expect(planner.getByText(/change of matriculation/i)).toBeVisible();
    // The URL must stay /planner (regression: the prod island dropped the
    // openPlanner prop, so the planner never opened and the path fell back to /).
    await expect(page).toHaveURL(/\/planner(\/|\?|$)/);
  });

  test("planner actions fit one row on phones and tablets", async ({
    page,
  }) => {
    await suppressLandingModal(page);
    await page.route("**/api/terms*", (route) =>
      route.fulfill({
        json: [
          {
            id: 1252,
            label: "AY 2025-2026 2nd Semester",
            schoolYear: "2025-2026",
            semester: "2",
            isDefault: true,
            isActive: true,
          },
        ],
      }),
    );
    await page.goto("/planner");
    await waitForPlannerBoot(page);
    const actions = page.locator(".planner-actions .planner-action");
    await expect(actions).toHaveCount(5, { timeout: 30_000 });
    await page.evaluate(() => document.fonts.ready.then(() => undefined));

    for (const width of [320, 641, 669, 768]) {
      await page.setViewportSize({ width, height: 800 });
      const fits = await actions.evaluateAll((buttons) =>
        buttons.every(
          (button) =>
            button.getBoundingClientRect().top ===
              buttons[0].getBoundingClientRect().top &&
            button.scrollWidth <= button.clientWidth,
        ),
      );
      expect(fits, `planner actions at ${width}px`).toBe(true);
    }
  });

  test("/planner?term still opens the planner", async ({ page }) => {
    await suppressLandingModal(page);
    await page.goto("/planner?term=1252");
    await waitForPlannerBoot(page);

    await expect(
      page.getByRole("dialog", { name: "Class Planner" }),
    ).toBeVisible();
  });

  test("opening the planner from the map updates the URL to /planner", async ({
    page,
  }) => {
    await suppressLandingModal(page);
    await page.goto("/");
    await waitForAppBoot(page);

    // Planner is a primary tab on both layouts, so the App menu no longer
    // repeats it.
    await page
      .getByRole("navigation", { name: "Primary" })
      .getByRole("button", { name: "Planner" })
      .click();
    await expect(
      page.getByRole("dialog", { name: "Class Planner" }),
    ).toBeVisible();
    await expect(page).toHaveURL(/\/planner(\?|$)/);
  });
});
